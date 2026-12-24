import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeInstancesNeeded,
  simulateElasticity,
  calculateEstimate,
  validateWorkload,
} from '../services/calculator.js';
import { SYSTEM_PARAMS, RATE_CARD } from '../config/systemParams.js';

test('computeInstancesNeeded enforces target utilisation, exact multiples, and minimum 1', () => {
  // VM Small: 100 req/s * 0.70 = 70 req/s effective
  assert.equal(computeInstancesNeeded(0, 100), 1);
  assert.equal(computeInstancesNeeded(1, 100), 1);
  assert.equal(computeInstancesNeeded(70, 100), 1); // exact boundary, no float bump!
  assert.equal(computeInstancesNeeded(70.1, 100), 2);
  assert.equal(computeInstancesNeeded(210, 100), 3); // exact multiple!

  // VM Medium: 200 req/s * 0.70 = 140 req/s effective
  assert.equal(computeInstancesNeeded(140, 200), 1);
  assert.equal(computeInstancesNeeded(141, 200), 2);

  // PaaS: 150 req/s * 0.70 = 105 req/s effective
  assert.equal(computeInstancesNeeded(105, 150), 1);
  assert.equal(computeInstancesNeeded(210, 150), 2);

  // VM Large: 400 req/s * 0.70 = 280 req/s effective
  assert.equal(computeInstancesNeeded(280, 400), 1);
  assert.equal(computeInstancesNeeded(281, 400), 2);
});

test('simulateElasticity detects SLA breaches from 1-hour scale-up delay', () => {
  // Sudden jump from 50 to 250 req/s at hour 2 on VM Small (70 eff/inst):
  // needed: 1, 1, 4, 4, 1, ...
  const curve = new Array(24).fill(50);
  curve[2] = 250; // needs 4
  curve[3] = 250; // needs 4 (should now be ready!)
  const sim = simulateElasticity(curve, RATE_CARD.iaas[0], SYSTEM_PARAMS);

  assert.equal(sim.peakInstances, 4);
  assert.equal(sim.breachCount, 1);
  assert.equal(sim.breachHours[0].hour, 2);
  assert.equal(sim.breachHours[0].activeInstances, 1);
  assert.equal(sim.breachHours[0].neededInstances, 4);
  assert.equal(sim.hours[3].activeInstances, 4);
  assert.equal(sim.hours[3].isSlaBreach, false);
  // Hour 4 scales down immediately from 4 to 1
  assert.equal(sim.hours[4].activeInstances, 1);

  // Over-provisioning waste check: fixed = 96 inst-hrs, needed = 22*1 + 2*4 = 30
  assert.equal(sim.dailyFixedInstanceHours, 96);
  assert.equal(sim.dailyNeededInstanceHours, 30);
  assert.equal(sim.overProvisioningWastePct, 68.75);
});

test('simulateElasticity handles stair-step ramp-up cleanly', () => {
  const curve = new Array(24).fill(10);
  curve[1] = 140; // needs 2 -> breach (active 1)
  curve[2] = 280; // needs 4 -> breach (active 2)
  curve[3] = 280; // needs 4 -> ok (active 4)
  const sim = simulateElasticity(curve, RATE_CARD.iaas[0], SYSTEM_PARAMS);

  assert.equal(sim.breachCount, 2);
  assert.deepEqual(
    sim.breachHours.map((b) => b.hour),
    [1, 2]
  );
  assert.equal(sim.hours[3].activeInstances, 4);
});

test('validateWorkload rejects invalid inputs cleanly', () => {
  assert.equal(validateWorkload(null).valid, false);
  assert.equal(validateWorkload({ users: 0, storageGb: 10, dataOutGb: 10, hourlyRps: new Array(24).fill(5) }).valid, false);
  assert.equal(validateWorkload({ users: 10, storageGb: -5, dataOutGb: 10, hourlyRps: new Array(24).fill(5) }).valid, false);
  assert.equal(validateWorkload({ users: 10, storageGb: 10, dataOutGb: 10, hourlyRps: [1, 2, 3] }).valid, false);
  assert.equal(
    validateWorkload({
      users: 10,
      storageGb: 10,
      dataOutGb: 10,
      hourlyRps: new Array(24).fill(-1),
    }).valid,
    false
  );
});

test('calculateEstimate handles zero traffic, flat load, and matches exact ABES rate card', () => {
  const res = calculateEstimate({
    users: 100,
    storageGb: 50,
    dataOutGb: 20,
    osControlNeeded: false,
    dataOnCampus: false,
    hourlyRps: new Array(24).fill(0),
  });

  assert.equal(res.ok, true);
  assert.equal(res.costs.storageCost, 100); // 50 * 2
  assert.equal(res.costs.transferCost, 100); // 20 * 5

  // Zero traffic still runs min 1 instance * 720 hours
  const small = res.costs.allOnDemandIaas.find((x) => x.id === 'iaas-small');
  assert.equal(small.computeCost, 2880); // 1 * 720 * 4
  assert.equal(small.totalCost, 3080); // 2880 + 100 + 100

  // Reserved small: 40% off = 2.40/hr * 720 = 1728
  const resSmall = res.costs.allReservedIaas.find((x) => x.id === 'iaas-small-reserved');
  assert.equal(resSmall.computeCost, 1728);
  assert.equal(resSmall.totalCost, 1928);

  // Mixed plan on flat load should pick 100% reserved (cheaper than on-demand)
  assert.equal(res.mixedPlanDetails.best.reservedInstances, 1);
  assert.equal(res.mixedPlanDetails.best.onDemandHoursMonth, 0);
  assert.equal(res.mixedPlanDetails.best.totalCost, 1928);

  // PaaS: 1 * 720 * 6 = 4320
  assert.equal(res.costs.paas.computeCost, 4320);

  // SaaS: 100 * 150 = 15000
  assert.equal(res.costs.saas.totalCost, 15000);

  // On-prem: 1 * (240000/36 + 3000) = 9666.67 + 200 = 9866.67
  assert.equal(res.costs.onPremise.computeCost, 9666.67);
  assert.equal(res.costs.onPremise.totalCost, 9866.67);
});

test('recommendation engine reaches all service & deployment models', () => {
  // IaaS + Hybrid (OS control + on campus + bursty)
  const r1 = calculateEstimate({
    users: 500,
    storageGb: 200,
    dataOutGb: 200,
    osControlNeeded: true,
    dataOnCampus: true,
    hourlyRps: [10, 10, 10, 10, 10, 10, 10, 10, 200, 300, 250, 200, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10],
  });
  assert.equal(r1.recommendation.serviceModel, 'IaaS');
  assert.equal(r1.recommendation.deploymentModel, 'Hybrid');

  // PaaS + Private (no OS control + on campus + steady)
  const r2 = calculateEstimate({
    users: 500,
    storageGb: 200,
    dataOutGb: 200,
    osControlNeeded: false,
    dataOnCampus: true,
    hourlyRps: new Array(24).fill(100),
  });
  assert.equal(r2.recommendation.serviceModel, 'PaaS');
  assert.equal(r2.recommendation.deploymentModel, 'Private');

  // SaaS + Public (small team, no OS control, not on campus)
  const r3 = calculateEstimate({
    users: 10,
    storageGb: 10,
    dataOutGb: 5,
    osControlNeeded: false,
    dataOnCampus: false,
    hourlyRps: new Array(24).fill(20),
  });
  assert.equal(r3.recommendation.serviceModel, 'SaaS');
  assert.equal(r3.recommendation.deploymentModel, 'Public');

  // Community (shared institution, not on campus)
  const r4 = calculateEstimate({
    users: 300,
    storageGb: 100,
    dataOutGb: 100,
    osControlNeeded: true,
    dataOnCampus: false,
    sharedInstitution: true,
    hourlyRps: new Array(24).fill(100),
  });
  assert.equal(r4.recommendation.deploymentModel, 'Community');
});
