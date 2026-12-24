/**
 * CloudWise Calculation Engine
 * Pure, deterministic functions implementing every rule from Problem 2 (CloudWise).
 *
 * Formulas strictly use SYSTEM_PARAMS and RATE_CARD from ../config/systemParams.js.
 */

import { SYSTEM_PARAMS, RATE_CARD, INPUT_LIMITS, DECISION_RULES } from '../config/systemParams.js';

/** Round monetary amounts to 2 decimal places cleanly. */
export function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Round percentages/metrics to 2 decimal places cleanly. */
export function roundMetric(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Compute effective req/s capacity of an instance at target utilisation.
 * Uses rounding to 6 decimals to avoid IEEE-754 drift (e.g. 200 * 0.7 = 140.00000000000003).
 */
export function getEffectiveCapacity(capacityRps, targetUtilisation = SYSTEM_PARAMS.targetUtilisation) {
  return Number((capacityRps * targetUtilisation).toFixed(6));
}

/**
 * Instances needed in a single hour:
 *   ceiling(rps / (capacity * targetUtilisation)), never below minInstances.
 *
 * The tiny 1e-9 subtraction protects exact multiples from rounding up due to floating point noise
 * (e.g., 140 / 140 = 1.0000000000000002 -> 1, not 2).
 */
export function computeInstancesNeeded(
  rps,
  capacityRps,
  params = SYSTEM_PARAMS
) {
  if (rps <= 0) return params.minInstances;
  const effectiveCap = getEffectiveCapacity(capacityRps, params.targetUtilisation);
  const raw = rps / effectiveCap;
  return Math.max(params.minInstances, Math.ceil(raw - 1e-9));
}

/**
 * Validate and normalize a workload payload.
 * Returns { valid: true, workload } or { valid: false, errors: string[] }.
 */
export function validateWorkload(input) {
  const errors = [];

  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Request body must be a JSON object.'] };
  }

  const users = Number(input.users);
  if (!Number.isFinite(users) || !Number.isInteger(users) || users < INPUT_LIMITS.minUsers || users > INPUT_LIMITS.maxUsers) {
    errors.push(`users must be a whole number between ${INPUT_LIMITS.minUsers} and ${INPUT_LIMITS.maxUsers.toLocaleString('en-IN')}.`);
  }

  const storageGb = Number(input.storageGb);
  if (!Number.isFinite(storageGb) || storageGb < INPUT_LIMITS.minStorageGb || storageGb > INPUT_LIMITS.maxStorageGb) {
    errors.push(`storageGb must be a number between ${INPUT_LIMITS.minStorageGb} and ${INPUT_LIMITS.maxStorageGb.toLocaleString('en-IN')}.`);
  }

  const dataOutGb = Number(input.dataOutGb);
  if (!Number.isFinite(dataOutGb) || dataOutGb < INPUT_LIMITS.minDataOutGb || dataOutGb > INPUT_LIMITS.maxDataOutGb) {
    errors.push(`dataOutGb must be a number between ${INPUT_LIMITS.minDataOutGb} and ${INPUT_LIMITS.maxDataOutGb.toLocaleString('en-IN')}.`);
  }

  if (!Array.isArray(input.hourlyRps) || input.hourlyRps.length !== INPUT_LIMITS.hoursCount) {
    errors.push(`hourlyRps must be an array of exactly ${INPUT_LIMITS.hoursCount} numbers (one for each hour 0–23).`);
  } else {
    input.hourlyRps.forEach((val, idx) => {
      const n = Number(val);
      if (!Number.isFinite(n) || n < INPUT_LIMITS.minRps || n > INPUT_LIMITS.maxRps) {
        errors.push(`hourlyRps[${idx}] (hour ${String(idx).padStart(2, '0')}:00) must be between ${INPUT_LIMITS.minRps} and ${INPUT_LIMITS.maxRps.toLocaleString('en-IN')} req/s.`);
      }
    });
  }

  const spikePercent = input.spikePercent === undefined ? 0 : Number(input.spikePercent);
  if (!Number.isFinite(spikePercent) || spikePercent < INPUT_LIMITS.minSpikePercent || spikePercent > INPUT_LIMITS.maxSpikePercent) {
    errors.push(`spikePercent must be between ${INPUT_LIMITS.minSpikePercent} and ${INPUT_LIMITS.maxSpikePercent}.`);
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const multiplier = 1 + spikePercent / 100;
  const baseHourlyRps = input.hourlyRps.map((v) => Number(v));
  const adjustedHourlyRps = baseHourlyRps.map((v) => roundMetric(v * multiplier));

  return {
    valid: true,
    workload: {
      name: typeof input.name === 'string' ? input.name.trim().slice(0, 100) : '',
      users,
      storageGb,
      dataOutGb,
      osControlNeeded: Boolean(input.osControlNeeded),
      dataOnCampus: Boolean(input.dataOnCampus),
      sharedInstitution: Boolean(input.sharedInstitution),
      spikePercent,
      baseHourlyRps,
      hourlyRps: adjustedHourlyRps,
    },
  };
}

/**
 * Simulate 24-hour elastic scaling with scale-up delay.
 *
 * Rules:
 *  - Hour 0 starts with `needed[0]` active instances (cold start not assumed before midnight).
 *  - For hour h >= 1:
 *      1. First, activate any scale-up requests scheduled to finish arriving at hour h.
 *      2. If `needed[h] > active`, we request the extra instances now; they arrive at `h + scaleUpDelayHours`.
 *         During hour h, active < needed[h], which causes an SLA breach!
 *      3. If `needed[h] <= active`, scale down immediately to `needed[h]` (scale-down has no delay)
 *         and clear any pending scale-up requests above `needed[h]`.
 */
export function simulateElasticity(hourlyRps, option, params = SYSTEM_PARAMS) {
  const { capacityRps, hourlyRate, id, name } = option;
  const effectiveCap = getEffectiveCapacity(capacityRps, params.targetUtilisation);
  const needed = hourlyRps.map((rps) => computeInstancesNeeded(rps, capacityRps, params));
  const peakInstances = Math.max(...needed);
  const delay = Math.max(0, Math.floor(params.scaleUpDelayHours));

  // Pending scale-up targets keyed by arrival hour.
  const pendingArrivals = new Map();
  const active = new Array(params.hoursPerDay);
  const hours = [];
  const breachHours = [];

  for (let h = 0; h < params.hoursPerDay; h++) {
    let currentActive;

    if (h === 0) {
      currentActive = needed[0];
    } else {
      const prevActive = active[h - 1];
      // Apply any instances that finished booting at hour h.
      const arrived = pendingArrivals.get(h) || 0;
      const availableNow = Math.max(prevActive, arrived);

      if (needed[h] <= availableNow) {
        // Enough capacity available now: scale down immediately if over-provisioned.
        currentActive = needed[h];
        // Cancel stale pending arrivals if demand already dropped.
        for (const [arrHour, target] of pendingArrivals.entries()) {
          if (arrHour > h && target > needed[h]) {
            pendingArrivals.set(arrHour, needed[h]);
          }
        }
      } else if (delay === 0) {
        currentActive = needed[h];
      } else {
        // Need more instances than currently active: trigger scale-up for h + delay.
        currentActive = availableNow;
        const arriveAt = h + delay;
        const existingTarget = pendingArrivals.get(arriveAt) || 0;
        pendingArrivals.set(arriveAt, Math.max(existingTarget, needed[h]));
      }
    }

    active[h] = currentActive;

    const rps = hourlyRps[h];
    const targetCapacity = roundMetric(currentActive * effectiveCap);
    const rawCapacity = roundMetric(currentActive * capacityRps);
    const actualUtilisationPct = rawCapacity > 0 ? roundMetric((rps / rawCapacity) * 100) : 0;
    const isSlaBreach = currentActive < needed[h];
    const deficitInstances = isSlaBreach ? needed[h] - currentActive : 0;
    const isHardOverload = rps > rawCapacity;

    const hourRecord = {
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      rps,
      neededInstances: needed[h],
      activeInstances: currentActive,
      fixedPeakInstances: peakInstances,
      targetCapacityRps: targetCapacity,
      rawCapacityRps: rawCapacity,
      actualUtilisationPct,
      isSlaBreach,
      isHardOverload,
      deficitInstances,
      hourlyCostElastic: roundMoney(needed[h] * hourlyRate),
      hourlyCostActive: roundMoney(currentActive * hourlyRate),
      hourlyCostFixed: roundMoney(peakInstances * hourlyRate),
    };

    hours.push(hourRecord);

    if (isSlaBreach) {
      breachHours.push({
        hour: h,
        label: hourRecord.label,
        rps,
        neededInstances: needed[h],
        activeInstances: currentActive,
        deficitInstances,
        actualUtilisationPct,
        isHardOverload,
        reason: isHardOverload
          ? `Demand (${rps} req/s) exceeded 100% raw capacity (${rawCapacity} req/s) during ${delay}h scale-up delay.`
          : `Demand (${rps} req/s) exceeded ${Math.round(params.targetUtilisation * 100)}% target (${targetCapacity} req/s) during ${delay}h scale-up delay.`,
      });
    }
  }

  const dailyNeededInstanceHours = needed.reduce((sum, n) => sum + n, 0);
  const dailyActiveInstanceHours = active.reduce((sum, n) => sum + n, 0);
  const dailyFixedInstanceHours = peakInstances * params.hoursPerDay;

  const monthlyNeededInstanceHours = dailyNeededInstanceHours * params.daysPerMonth;
  const monthlyActiveInstanceHours = dailyActiveInstanceHours * params.daysPerMonth;
  const monthlyFixedInstanceHours = dailyFixedInstanceHours * params.daysPerMonth;

  const monthlyComputeElastic = roundMoney(monthlyNeededInstanceHours * hourlyRate);
  const monthlyComputeActive = roundMoney(monthlyActiveInstanceHours * hourlyRate);
  const monthlyComputeFixed = roundMoney(monthlyFixedInstanceHours * hourlyRate);
  const monthlySavedByScaling = roundMoney(monthlyComputeFixed - monthlyComputeElastic);

  const overProvisioningWastePct =
    dailyFixedInstanceHours > 0
      ? roundMetric(((dailyFixedInstanceHours - dailyNeededInstanceHours) / dailyFixedInstanceHours) * 100)
      : 0;

  return {
    optionId: id,
    optionName: name,
    hourlyRate,
    capacityRps,
    effectiveCapacityRps: effectiveCap,
    peakInstances,
    minInstancesUsed: Math.min(...needed),
    dailyNeededInstanceHours,
    dailyActiveInstanceHours,
    dailyFixedInstanceHours,
    monthlyNeededInstanceHours,
    monthlyActiveInstanceHours,
    monthlyFixedInstanceHours,
    monthlyComputeElastic,
    monthlyComputeActive,
    monthlyComputeFixed,
    monthlySavedByScaling,
    overProvisioningWastePct,
    breachCount: breachHours.length,
    breachHours,
    hours,
  };
}

/**
 * Bonus Feature: Mixed Plan Optimizer.
 * Finds the cheapest combination of `reservedCount` Reserved instances (40% off for all 720 hrs)
 * plus On-Demand instances for hours where traffic exceeds `reservedCount`.
 */
export function findBestMixedPlan(simulations, storageCost, transferCost, params = SYSTEM_PARAMS) {
  const iaasIds = new Set(RATE_CARD.iaas.map((i) => i.id));
  const candidates = [];

  for (const sim of simulations) {
    if (!iaasIds.has(sim.optionId)) continue;

    const reservedRate = sim.hourlyRate * (1 - RATE_CARD.reservedDiscount);
    let bestForSize = null;

    for (let reservedCount = 0; reservedCount <= sim.peakInstances; reservedCount++) {
      const reservedCompute = reservedCount * params.hoursPerMonth * reservedRate;
      const dailyOnDemandHours = sim.hours.reduce(
        (sum, h) => sum + Math.max(0, h.neededInstances - reservedCount),
        0
      );
      const onDemandCompute = dailyOnDemandHours * params.daysPerMonth * sim.hourlyRate;
      const computeCost = reservedCompute + onDemandCompute;

      if (!bestForSize || computeCost < bestForSize.computeCost) {
        bestForSize = {
          vmId: sim.optionId,
          vmName: sim.optionName,
          reservedInstances: reservedCount,
          maxOnDemandInstances: Math.max(0, sim.peakInstances - reservedCount),
          reservedHoursMonth: reservedCount * params.hoursPerMonth,
          onDemandHoursMonth: dailyOnDemandHours * params.daysPerMonth,
          reservedComputeCost: roundMoney(reservedCompute),
          onDemandComputeCost: roundMoney(onDemandCompute),
          computeCost: roundMoney(computeCost),
          storageCost: roundMoney(storageCost),
          transferCost: roundMoney(transferCost),
          totalCost: roundMoney(computeCost + storageCost + transferCost),
          savingsVsPureOnDemand: roundMoney(sim.monthlyComputeElastic - computeCost),
          savingsVsPureReserved: roundMoney(
            sim.peakInstances * params.hoursPerMonth * reservedRate - computeCost
          ),
        };
      }
    }

    if (bestForSize) {
      candidates.push(bestForSize);
    }
  }

  candidates.sort((a, b) => a.totalCost - b.totalCost);
  return {
    best: candidates[0],
    byVmSize: candidates,
  };
}

/**
 * Bonus Feature: Break-even analysis comparing cumulative On-Premise spend
 * (upfront ₹2,40,000 * servers + ₹3,000/mo * servers + storage + transfer)
 * against each cloud option over 48 months.
 */
export function calculateBreakEven(onPremData, cloudOptions, maxMonths = 48) {
  const servers = onPremData.serversNeeded;
  const upfront = servers * RATE_CARD.onPremise.oneTimeCost;
  const onPremMonthlyRecurring =
    servers * RATE_CARD.onPremise.monthlyPowerAndUpkeep +
    onPremData.storageCost +
    onPremData.transferCost;

  // Build break-even month for each cloud option (scan up to 120 months analytically).
  const summaries = cloudOptions.map((opt) => {
    const cloudMonthly = opt.totalCost;
    const monthlySavingsOnceBought = cloudMonthly - onPremMonthlyRecurring;
    let breakEvenMonth = null;

    if (monthlySavingsOnceBought > 0) {
      breakEvenMonth = Math.ceil(upfront / monthlySavingsOnceBought);
    }

    return {
      optionId: opt.id,
      optionName: opt.name,
      cloudMonthlyCost: roundMoney(cloudMonthly),
      onPremUpfrontCost: roundMoney(upfront),
      onPremRecurringMonthly: roundMoney(onPremMonthlyRecurring),
      breakEvenMonth,
      breaksEvenWithin48: breakEvenMonth !== null && breakEvenMonth <= maxMonths,
      statusText:
        breakEvenMonth === null
          ? 'Never (Cloud monthly cost ≤ On-prem upkeep)'
          : `Month ${breakEvenMonth} (${(breakEvenMonth / 12).toFixed(1)} yrs)`,
    };
  });

  // Build chart series from month 0 to maxMonths.
  const series = [];
  for (let m = 0; m <= maxMonths; m++) {
    const point = {
      month: m,
      onPremise: roundMoney(upfront + m * onPremMonthlyRecurring),
    };
    for (const opt of cloudOptions) {
      point[opt.id] = roundMoney(m * opt.totalCost);
    }
    series.push(point);
  }

  return {
    maxMonths,
    serversNeeded: servers,
    upfrontCost: roundMoney(upfront),
    onPremMonthlyRecurring: roundMoney(onPremMonthlyRecurring),
    summaries,
    series,
  };
}

/**
 * Recommendation Engine — picks ONE service model and ONE deployment model,
 * strictly applying DECISION_RULES from config/systemParams.js.
 */
export function recommendModels(workload, costSummary) {
  const { users, storageGb, osControlNeeded, dataOnCampus, sharedInstitution, hourlyRps } = workload;
  const peakRps = Math.max(...hourlyRps);
  const avgRps = roundMetric(hourlyRps.reduce((s, v) => s + v, 0) / hourlyRps.length);
  const burstRatio = avgRps > 0 ? roundMetric(peakRps / avgRps) : 1;

  // --- Service Model ---
  let serviceRuleId;
  let serviceModel;
  let serviceReason;

  if (osControlNeeded) {
    serviceRuleId = 'S1';
    serviceModel = 'IaaS';
    serviceReason =
      'You requested OS-level control (root access, custom runtime/kernel). Only IaaS gives full VM ownership over the operating system and stack.';
  } else if (
    !dataOnCampus &&
    costSummary.saas.totalCost <= Math.min(costSummary.paas.totalCost, costSummary.bestOnDemandIaas.totalCost)
  ) {
    serviceRuleId = 'S2';
    serviceModel = 'SaaS';
    serviceReason = `No OS-level control or on-campus lock-in is needed, and SaaS (₹${costSummary.saas.totalCost.toLocaleString('en-IN')}/mo) is cheaper than both PaaS (₹${costSummary.paas.totalCost.toLocaleString('en-IN')}/mo) and On-Demand IaaS (₹${costSummary.bestOnDemandIaas.totalCost.toLocaleString('en-IN')}/mo) with zero ops overhead.`;
  } else if (!dataOnCampus && users <= 50 && peakRps <= 100 && storageGb <= 100) {
    serviceRuleId = 'S3';
    serviceModel = 'SaaS';
    serviceReason = `For a small team (${users} users, peak ${peakRps} req/s, ${storageGb} GB storage) with no OS-level control or residency mandate, turnkey SaaS avoids building and maintaining servers.`;
  } else {
    serviceRuleId = 'S4';
    serviceModel = 'PaaS';
    serviceReason = dataOnCampus
      ? 'No OS-level control is needed, so a managed PaaS layer lets developers ship quickly without patching VMs while keeping sensitive data on campus.'
      : `No OS-level control is needed and custom scaling suits your workload (peak ${peakRps} req/s, ${users} users). PaaS auto-scales one instance at a time without VM administration.`;
  }

  // --- Deployment Model ---
  let deploymentRuleId;
  let deploymentModel;
  let deploymentReason;

  if (dataOnCampus && burstRatio >= 2.5) {
    deploymentRuleId = 'D1';
    deploymentModel = 'Hybrid';
    deploymentReason = `Data must stay on campus, AND your traffic is bursty (peak ${peakRps} ÷ avg ${avgRps} = ${burstRatio}× ≥ 2.5×). Keep sensitive data in a Private on-campus tier and burst stateless compute to the Public cloud.`;
  } else if (dataOnCampus) {
    deploymentRuleId = 'D2';
    deploymentModel = 'Private';
    deploymentReason = `Data must stay on campus and traffic is relatively steady (peak ${peakRps} ÷ avg ${avgRps} = ${burstRatio}× < 2.5×), making a dedicated Private deployment the cleanest fit for compliance.`;
  } else if (sharedInstitution) {
    deploymentRuleId = 'D3';
    deploymentModel = 'Community';
    deploymentReason =
      'No strict campus-only lock-in, and the platform is shared across partner colleges/organisations. A Community cloud pools costs, security policies, and governance across similar institutions.';
  } else {
    deploymentRuleId = 'D4';
    deploymentModel = 'Public';
    deploymentReason = `With no on-campus residency mandate or multi-institution sharing, Public cloud gives maximum elasticity, broad network access, and pay-as-you-go pricing (peak ${peakRps} req/s).`;
  }

  const serviceRule = DECISION_RULES.serviceModel.find((r) => r.id === serviceRuleId);
  const deploymentRule = DECISION_RULES.deploymentModel.find((r) => r.id === deploymentRuleId);

  return {
    serviceModel,
    serviceRuleId,
    serviceCharacteristic: serviceRule?.characteristic || '',
    serviceReason,
    deploymentModel,
    deploymentRuleId,
    deploymentCharacteristic: deploymentRule?.characteristic || '',
    deploymentReason,
    metrics: { peakRps, avgRps, burstRatio },
  };
}

/**
 * Main entry point: compute full CloudWise estimate from a raw workload object.
 */
export function calculateEstimate(rawWorkload, params = SYSTEM_PARAMS) {
  const validation = validateWorkload(rawWorkload);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const workload = validation.workload;
  const storageCost = roundMoney(workload.storageGb * RATE_CARD.storagePerGbMonth);
  const transferCost = roundMoney(workload.dataOutGb * RATE_CARD.dataTransferOutPerGb);

  // Run elasticity simulations for all IaaS VM sizes + PaaS.
  const iaasSimulations = RATE_CARD.iaas.map((vm) => simulateElasticity(workload.hourlyRps, vm, params));
  const paasSimulation = simulateElasticity(workload.hourlyRps, RATE_CARD.paas, params);

  // Build On-Demand IaaS cost rows (Small, Medium, Large).
  const onDemandIaasOptions = iaasSimulations.map((sim) => {
    const vm = RATE_CARD.iaas.find((item) => item.id === sim.optionId);
    return {
      id: vm.id,
      category: 'iaas-on-demand',
      name: `${vm.name} (On-Demand)`,
      specs: vm.specs,
      computeLabel: `₹${vm.hourlyRate}/hr × ${sim.monthlyNeededInstanceHours.toLocaleString('en-IN')} inst-hrs`,
      peakInstances: sim.peakInstances,
      computeCost: sim.monthlyComputeElastic,
      storageCost,
      transferCost,
      totalCost: roundMoney(sim.monthlyComputeElastic + storageCost + transferCost),
      overProvisioningWastePct: sim.overProvisioningWastePct,
      monthlySavedByScaling: sim.monthlySavedByScaling,
      breachCount: sim.breachCount,
    };
  });

  const bestOnDemandIaas = [...onDemandIaasOptions].sort((a, b) => a.totalCost - b.totalCost)[0];

  // Build Reserved IaaS cost rows (40% off, billed for all 720 hours).
  const reservedIaasOptions = iaasSimulations.map((sim) => {
    const vm = RATE_CARD.iaas.find((item) => item.id === sim.optionId);
    const discountedRate = roundMoney(vm.hourlyRate * (1 - RATE_CARD.reservedDiscount));
    const computeCost = roundMoney(
      sim.peakInstances * params.hoursPerMonth * vm.hourlyRate * (1 - RATE_CARD.reservedDiscount)
    );
    return {
      id: `${vm.id}-reserved`,
      category: 'iaas-reserved',
      name: `${vm.name} (Reserved)`,
      specs: `${vm.specs} · 40% off × 720 hrs`,
      computeLabel: `${sim.peakInstances} peak × 720 hrs × ₹${discountedRate}/hr`,
      peakInstances: sim.peakInstances,
      computeCost,
      storageCost,
      transferCost,
      totalCost: roundMoney(computeCost + storageCost + transferCost),
      overProvisioningWastePct: sim.overProvisioningWastePct,
      breachCount: 0, // Reserved covers peak capacity continuously.
    };
  });

  const bestReservedIaas = [...reservedIaasOptions].sort((a, b) => a.totalCost - b.totalCost)[0];

  // PaaS cost row.
  const paasOption = {
    id: 'paas',
    category: 'paas',
    name: 'PaaS App Instance',
    specs: RATE_CARD.paas.specs,
    computeLabel: `₹${RATE_CARD.paas.hourlyRate}/hr × ${paasSimulation.monthlyNeededInstanceHours.toLocaleString('en-IN')} inst-hrs`,
    peakInstances: paasSimulation.peakInstances,
    computeCost: paasSimulation.monthlyComputeElastic,
    storageCost,
    transferCost,
    totalCost: roundMoney(paasSimulation.monthlyComputeElastic + storageCost + transferCost),
    overProvisioningWastePct: paasSimulation.overProvisioningWastePct,
    monthlySavedByScaling: paasSimulation.monthlySavedByScaling,
    breachCount: paasSimulation.breachCount,
  };

  // SaaS cost row (unlimited capacity; storage and transfer bundled in subscription).
  const saasCompute = roundMoney(workload.users * RATE_CARD.saas.monthlyPerUser);
  const saasOption = {
    id: 'saas',
    category: 'saas',
    name: 'SaaS Subscription',
    specs: `${workload.users.toLocaleString('en-IN')} users × ₹${RATE_CARD.saas.monthlyPerUser}/mo (unlimited)`,
    computeLabel: `${workload.users.toLocaleString('en-IN')} users × ₹${RATE_CARD.saas.monthlyPerUser}/user`,
    peakInstances: null,
    computeCost: saasCompute,
    storageCost: 0,
    transferCost: 0,
    bundledStorageAndTransfer: true,
    totalCost: saasCompute,
    breachCount: 0,
  };

  // On-Premise server (= VM Large: 400 req/s, ₹2,40,000 / 36 mo + ₹3,000/mo upkeep).
  const largeSim = iaasSimulations.find((s) => s.optionId === 'iaas-large');
  const onPremServers = largeSim.peakInstances;
  const monthlyAmortizedHardware =
    (RATE_CARD.onPremise.oneTimeCost / RATE_CARD.onPremise.amortizationMonths) * onPremServers;
  const monthlyPowerUpkeep = RATE_CARD.onPremise.monthlyPowerAndUpkeep * onPremServers;
  const onPremCompute = roundMoney(monthlyAmortizedHardware + monthlyPowerUpkeep);
  const onPremOption = {
    id: 'on-premise',
    category: 'on-premise',
    name: 'On-Premise Server',
    specs: `${onPremServers} × server (= VM Large, 36-mo amortized)`,
    computeLabel: `${onPremServers} × (₹${roundMoney(RATE_CARD.onPremise.oneTimeCost / RATE_CARD.onPremise.amortizationMonths).toLocaleString('en-IN')} + ₹${RATE_CARD.onPremise.monthlyPowerAndUpkeep.toLocaleString('en-IN')})`,
    serversNeeded: onPremServers,
    peakInstances: onPremServers,
    monthlyHardwareAmortized: roundMoney(monthlyAmortizedHardware),
    monthlyPowerAndUpkeep: roundMoney(monthlyPowerUpkeep),
    computeCost: onPremCompute,
    storageCost,
    transferCost,
    totalCost: roundMoney(onPremCompute + storageCost + transferCost),
    breachCount: 0,
  };

  // Bonus: Mixed plan optimizer (reserved base + on-demand peaks).
  const mixedPlan = findBestMixedPlan(iaasSimulations, storageCost, transferCost, params);
  const mixedOption = {
    id: 'iaas-mixed',
    category: 'iaas-mixed',
    name: `Mixed Plan (${mixedPlan.best.vmName})`,
    specs: `${mixedPlan.best.reservedInstances} reserved + up to ${mixedPlan.best.maxOnDemandInstances} on-demand`,
    computeLabel: `₹${mixedPlan.best.reservedComputeCost.toLocaleString('en-IN')} res. + ₹${mixedPlan.best.onDemandComputeCost.toLocaleString('en-IN')} on-dem.`,
    peakInstances: mixedPlan.best.reservedInstances + mixedPlan.best.maxOnDemandInstances,
    computeCost: mixedPlan.best.computeCost,
    storageCost,
    transferCost,
    totalCost: mixedPlan.best.totalCost,
    breachCount:
      iaasSimulations.find((s) => s.optionId === mixedPlan.best.vmId)?.breachCount ?? 0,
  };

  // All rows for the primary side-by-side comparison table (5 core + mixed bonus + all VM sizes).
  const primaryComparison = [
    { ...bestOnDemandIaas, isBestIaasOnDemand: true },
    { ...bestReservedIaas, isBestIaasReserved: true },
    paasOption,
    saasOption,
    onPremOption,
    mixedOption,
  ];

  const cheapestOverall = [...primaryComparison].sort((a, b) => a.totalCost - b.totalCost)[0];

  // Recommendation engine.
  const recommendation = recommendModels(workload, {
    saas: saasOption,
    paas: paasOption,
    bestOnDemandIaas,
    bestReservedIaas,
    onPremise: onPremOption,
  });

  // Bonus: Break-even chart (On-Premise vs Cloud options over 48 months).
  const breakEven = calculateBreakEven(
    onPremOption,
    [
      { id: 'bestOnDemand', name: bestOnDemandIaas.name, totalCost: bestOnDemandIaas.totalCost },
      { id: 'bestReserved', name: bestReservedIaas.name, totalCost: bestReservedIaas.totalCost },
      { id: 'mixed', name: mixedOption.name, totalCost: mixedOption.totalCost },
      { id: 'paas', name: 'PaaS App Instance', totalCost: paasOption.totalCost },
      { id: 'saas', name: 'SaaS Subscription', totalCost: saasOption.totalCost },
    ],
    48
  );

  // Choose default elasticity simulation matching the best VM or PaaS.
  const allSimulations = {
    'iaas-small': iaasSimulations[0],
    'iaas-medium': iaasSimulations[1],
    'iaas-large': iaasSimulations[2],
    paas: paasSimulation,
  };

  const defaultSimulationId =
    recommendation.serviceModel === 'PaaS' ? 'paas' : bestOnDemandIaas.id;

  return {
    ok: true,
    calculatedAt: new Date().toISOString(),
    systemParams: params,
    workload,
    recommendation,
    costs: {
      storageCost,
      transferCost,
      primaryComparison,
      allOnDemandIaas: onDemandIaasOptions,
      allReservedIaas: reservedIaasOptions,
      bestOnDemandIaas,
      bestReservedIaas,
      paas: paasOption,
      saas: saasOption,
      onPremise: onPremOption,
      mixedPlan: mixedOption,
      cheapestOverall,
    },
    mixedPlanDetails: mixedPlan,
    elasticity: {
      defaultOptionId: defaultSimulationId,
      simulations: allSimulations,
    },
    breakEven,
  };
}
