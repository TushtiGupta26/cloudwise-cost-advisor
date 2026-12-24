import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  AlertTriangle,
  Download,
  Bookmark,
  Layers,
  Globe,
  TrendingDown,
  Clock,
  Award,
  Share2,
} from 'lucide-react';
import { EstimateResult } from '../types';
import { formatINR, formatPct } from '../utils/format';
import { exportScenarioPdf } from '../utils/pdfExport';
import { CostComparisonChart } from './CostComparisonChart';
import { ElasticityChart, enrichSimulationHours } from './ElasticityChart';
import { BreakEvenChart } from './BreakEvenChart';

interface Props {
  estimate: EstimateResult;
  title?: string;
  onSaveClick?: () => void;
  shareUrl?: string;
}

export function ResultsView({ estimate, title, onSaveClick, shareUrl }: Props) {
  const { recommendation, costs, elasticity, mixedPlanDetails, breakEven, systemParams } = estimate;
  const [selectedSimId, setSelectedSimId] = useState(elasticity.defaultOptionId);
  const [copied, setCopied] = useState(false);

  // Keep user's selected tier when valid; reset only if the new estimate doesn't include it.
  useEffect(() => {
    if (!elasticity.simulations[selectedSimId]) {
      setSelectedSimId(elasticity.defaultOptionId);
    }
  }, [elasticity, selectedSimId]);

  const activeSim =
    elasticity.simulations[selectedSimId] || elasticity.simulations[elasticity.defaultOptionId];

  const simSummary24h = useMemo(() => {
    const enriched = enrichSimulationHours(activeSim?.hours || []);
    if (enriched.length === 0) {
      return {
        peakHourLabel: '—',
        peakRps: 0,
        peakInstances: 0,
        scaleUpEvents: 0,
        scaleDownEvents: 0,
        totalScaleEvents: 0,
        total24hCostActive: 0,
        total24hCostFixed: 0,
        savings24h: 0,
      };
    }

    let peakHour = enriched[0];
    let scaleUpEvents = 0;
    let scaleDownEvents = 0;
    let total24hCostActive = 0;
    let total24hCostFixed = 0;

    for (const h of enriched) {
      if (h.rps > peakHour.rps) peakHour = h;
      if (h.scalingAction === 'up') scaleUpEvents++;
      if (h.scalingAction === 'down') scaleDownEvents++;
      total24hCostActive += h.hourlyCostActive;
      total24hCostFixed += h.hourlyCostFixed;
    }

    return {
      peakHourLabel: peakHour.label,
      peakRps: peakHour.rps,
      peakInstances: activeSim.peakInstances,
      scaleUpEvents,
      scaleDownEvents,
      totalScaleEvents: scaleUpEvents + scaleDownEvents,
      total24hCostActive: Math.round(total24hCostActive * 100) / 100,
      total24hCostFixed: Math.round(total24hCostFixed * 100) / 100,
      savings24h: Math.round((total24hCostFixed - total24hCostActive) * 100) / 100,
    };
  }, [activeSim]);

  const handleCopyShare = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const simOptions = [
    { id: 'iaas-small', label: 'IaaS Small (₹4/hr)' },
    { id: 'iaas-medium', label: 'IaaS Medium (₹8/hr)' },
    { id: 'iaas-large', label: 'IaaS Large (₹16/hr)' },
    { id: 'paas', label: 'PaaS (₹6/hr)' },
  ];

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            {title || 'Recommendation & Cost Analysis'}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Simulated using ABES Cloud rate card · Target util{' '}
            {Math.round(systemParams.targetUtilisation * 100)}% · Min {systemParams.minInstances} inst ·{' '}
            {systemParams.scaleUpDelayHours}h scale-up delay
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shareUrl && (
            <button type="button" onClick={handleCopyShare} className="btn-secondary !min-h-[40px] text-sm">
              <Share2 className="h-4 w-4" aria-hidden="true" />
              {copied ? 'Link Copied!' : 'Copy Share Link'}
            </button>
          )}
          <button
            type="button"
            onClick={() => exportScenarioPdf(estimate, title || estimate.workload.name || 'CloudWise Scenario')}
            className="btn-secondary !min-h-[40px] text-sm"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export PDF
          </button>
          {onSaveClick && (
            <button type="button" onClick={onSaveClick} className="btn-primary !min-h-[40px] text-sm">
              <Bookmark className="h-4 w-4" aria-hidden="true" />
              Save Scenario
            </button>
          )}
        </div>
      </div>

      {/* Recommendation Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Model recommendations">
        <article className="card relative overflow-hidden p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--color-brand)]">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Recommended Service Model
              </p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                {recommendation.serviceModel}
              </p>
            </div>
            <span className="rounded-md border border-[var(--border-color)] bg-[var(--bg-surface-raised)] px-2 py-1 font-mono text-xs text-[var(--text-muted)]">
              Rule {recommendation.serviceRuleId}
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
            {recommendation.serviceReason}
          </p>
          <p className="mt-3 text-xs font-medium text-[var(--color-brand)]">
            Characteristic: {recommendation.serviceCharacteristic}
          </p>
        </article>

        <article className="card relative overflow-hidden p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                Recommended Deployment Model
              </p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                {recommendation.deploymentModel}
              </p>
            </div>
            <span className="rounded-md border border-[var(--border-color)] bg-[var(--bg-surface-raised)] px-2 py-1 font-mono text-xs text-[var(--text-muted)]">
              Rule {recommendation.deploymentRuleId}
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
            {recommendation.deploymentReason}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-emerald-400">
              Peak/Avg ratio: {recommendation.metrics.burstRatio}× ({recommendation.metrics.peakRps} /{' '}
              {recommendation.metrics.avgRps} req/s)
            </span>
            <Link to="/how-we-decide" className="underline hover:text-[var(--color-brand)]">
              See all rules →
            </Link>
          </div>
        </article>
      </section>

      {/* Top KPI Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Key financial and elasticity metrics">
        <div className="card p-4">
          <p className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
            <Award className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            Cheapest Monthly Total
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-400 tabular-nums">
            {formatINR(costs.cheapestOverall.totalCost)}
          </p>
          <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">{costs.cheapestOverall.name}</p>
        </div>

        <div className="card p-4">
          <p className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
            <TrendingDown className="h-3.5 w-3.5 text-[var(--color-brand)]" aria-hidden="true" />
            Over-Provisioning Waste
          </p>
          <p className="mt-1 text-xl font-bold text-[var(--text-primary)] tabular-nums">
            {formatPct(activeSim.overProvisioningWastePct)}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Saves {formatINR(activeSim.monthlySavedByScaling)}/mo vs peak
          </p>
        </div>

        <div className="card p-4">
          <p className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
            <AlertTriangle
              className={`h-3.5 w-3.5 ${activeSim.breachCount > 0 ? 'text-rose-400' : 'text-emerald-400'}`}
              aria-hidden="true"
            />
            SLA Breach Hours
          </p>
          <p
            className={`mt-1 text-xl font-bold tabular-nums ${
              activeSim.breachCount > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {activeSim.breachCount} / 24 hrs
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Due to {systemParams.scaleUpDelayHours}h scale-up delay
          </p>
        </div>

        <div className="card p-4">
          <p className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
            <Clock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            On-Prem Break-Even
          </p>
          <p className="mt-1 text-xl font-bold text-amber-300 tabular-nums">
            {breakEven.summaries[0]?.breakEvenMonth
              ? `Month ${breakEven.summaries[0].breakEvenMonth}`
              : 'Never'}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">vs {breakEven.summaries[0]?.optionName.replace('IaaS ', '')}</p>
        </div>
      </section>

      {/* Monthly Cost Comparison Table + Stacked Chart */}
      <section className="card space-y-4 p-4 sm:p-6" aria-labelledby="cost-table-heading">
        <div>
          <h3 id="cost-table-heading" className="text-lg font-bold text-[var(--text-primary)]">
            Monthly Cost Comparison (30-Day Month)
          </h3>
          <p className="text-sm text-[var(--text-muted)]">
            Compute, storage (₹2/GB), and outbound transfer (₹5/GB) shown separately.
          </p>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="cost-table-heading"
          className="table-wrapper"
        >
          <table className="cw-table">
            <caption className="sr-only">
              Monthly cost breakdown comparing On-Demand IaaS, Reserved IaaS, PaaS, SaaS, On-Premise, and Mixed Plan
            </caption>
            <thead>
              <tr>
                <th scope="col">Option</th>
                <th scope="col" className="text-right">Compute</th>
                <th scope="col" className="text-right">Storage</th>
                <th scope="col" className="text-right">Transfer Out</th>
                <th scope="col" className="text-right">Total / Month</th>
              </tr>
            </thead>
            <tbody>
              {costs.primaryComparison.map((row) => {
                const isWinner = row.id === costs.cheapestOverall.id;
                return (
                  <tr key={row.id} className={isWinner ? 'bg-emerald-500/5' : ''}>
                    <th scope="row">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{row.name}</span>
                        {isWinner && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Cheapest
                          </span>
                        )}
                      </div>
                      <span className="mt-0.5 block text-xs font-normal text-[var(--text-muted)]">
                        {row.computeLabel}
                      </span>
                    </th>
                    <td className="text-right tabular-nums">{formatINR(row.computeCost)}</td>
                    <td className="text-right tabular-nums text-[var(--text-muted)]">
                      {row.bundledStorageAndTransfer ? 'Bundled (₹0)' : formatINR(row.storageCost)}
                    </td>
                    <td className="text-right tabular-nums text-[var(--text-muted)]">
                      {row.bundledStorageAndTransfer ? 'Bundled (₹0)' : formatINR(row.transferCost)}
                    </td>
                    <td className="text-right font-bold tabular-nums text-[var(--text-primary)]">
                      {formatINR(row.totalCost)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* All IaaS VM sizes breakdown */}
        <details className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)]/50 p-3 text-sm">
          <summary className="cursor-pointer font-medium text-[var(--text-primary)]">
            View all IaaS VM sizes (Small, Medium, Large — On-Demand & Reserved)
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="cw-table">
              <thead>
                <tr>
                  <th scope="col">VM Tier</th>
                  <th scope="col" className="text-right">Peak Inst.</th>
                  <th scope="col" className="text-right">Compute</th>
                  <th scope="col" className="text-right">Total / Mo</th>
                </tr>
              </thead>
              <tbody>
                {[...costs.allOnDemandIaas, ...costs.allReservedIaas].map((vm) => (
                  <tr key={vm.id}>
                    <th scope="row">
                      {vm.name}
                      <span className="block text-xs font-normal text-[var(--text-muted)]">{vm.specs}</span>
                    </th>
                    <td className="text-right tabular-nums">{vm.peakInstances}</td>
                    <td className="text-right tabular-nums">{formatINR(vm.computeCost)}</td>
                    <td className="text-right font-semibold tabular-nums">{formatINR(vm.totalCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        <CostComparisonChart rows={costs.primaryComparison} />
      </section>

      {/* 24-Hour Elasticity Simulator */}
      <section className="card space-y-5 p-5 sm:p-6" aria-labelledby="elasticity-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 id="elasticity-heading" className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
              24-Hour Elasticity Simulator
            </h3>
            <p className="mt-0.5 text-sm text-[var(--text-muted)]">
              Hover any hour (00:00–23:00) for traffic, active instances, scaling action & hourly
              cost. Compares elastic scaling ({systemParams.scaleUpDelayHours}h delay) vs fixed peak
              ({activeSim.peakInstances} inst).
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <span>Simulate tier:</span>
            <select
              value={selectedSimId}
              onChange={(e) => setSelectedSimId(e.target.value)}
              className="field-input !min-h-[38px] !w-auto !py-1 text-xs"
            >
              {simOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* 24-Hour Live Summary Metrics */}
        <div
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
          aria-label="24-hour auto-scaling summary metrics"
        >
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)]/70 p-3.5">
            <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
              Peak Hour
            </span>
            <p className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {simSummary24h.peakHourLabel}
            </p>
            <span className="text-xs text-indigo-300 tabular-nums">{simSummary24h.peakRps} req/s</span>
          </div>

          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)]/70 p-3.5">
            <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
              Peak Instances
            </span>
            <p className="mt-1 text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {simSummary24h.peakInstances}
            </p>
            <span className="text-xs text-[var(--text-muted)]">
              {activeSim.effectiveCapacityRps} req/s eff./inst
            </span>
          </div>

          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)]/70 p-3.5">
            <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
              Scale Events
            </span>
            <p className="mt-1 text-lg font-bold text-[var(--color-brand)] tabular-nums">
              {simSummary24h.totalScaleEvents}
            </p>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              ↑ {simSummary24h.scaleUpEvents} up · ↓ {simSummary24h.scaleDownEvents} down
            </span>
          </div>

          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)]/70 p-3.5">
            <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
              24-Hr Total Cost
            </span>
            <p className="mt-1 text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {formatINR(simSummary24h.total24hCostActive)}
            </p>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              Fixed: {formatINR(simSummary24h.total24hCostFixed)}
            </span>
          </div>

          <div className="col-span-2 rounded-xl border border-emerald-500/35 bg-emerald-500/5 p-3.5 sm:col-span-1">
            <span className="text-[11px] font-medium uppercase tracking-wide text-emerald-400">
              24-Hr Est. Savings
            </span>
            <p className="mt-1 text-lg font-bold text-emerald-400 tabular-nums">
              {formatINR(simSummary24h.savings24h)}
            </p>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              {formatPct(activeSim.overProvisioningWastePct)} waste avoided
            </span>
          </div>
        </div>

        <ElasticityChart simulation={activeSim} />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)]/60 p-3.5 text-sm">
            <span className="text-xs text-[var(--text-muted)]">Fixed Peak Compute / Month</span>
            <p className="mt-0.5 font-bold tabular-nums">{formatINR(activeSim.monthlyComputeFixed)}</p>
            <span className="text-xs text-[var(--text-muted)]">
              {activeSim.monthlyFixedInstanceHours.toLocaleString('en-IN')} instance-hours
            </span>
          </div>
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)]/60 p-3.5 text-sm">
            <span className="text-xs text-[var(--text-muted)]">Elastic Compute / Month</span>
            <p className="mt-0.5 font-bold text-[var(--color-brand)] tabular-nums">
              {formatINR(activeSim.monthlyComputeElastic)}
            </p>
            <span className="text-xs text-[var(--text-muted)]">
              {activeSim.monthlyNeededInstanceHours.toLocaleString('en-IN')} instance-hours
            </span>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 text-sm">
            <span className="text-xs text-emerald-400">Money Saved by Scaling / Month</span>
            <p className="mt-0.5 font-bold text-emerald-400 tabular-nums">
              {formatINR(activeSim.monthlySavedByScaling)}
            </p>
            <span className="text-xs text-[var(--text-muted)]">
              {formatPct(activeSim.overProvisioningWastePct)} over-provisioning avoided
            </span>
          </div>
        </div>

        {/* SLA Breach Hours Table */}
        {activeSim.breachHours.length > 0 ? (
          <div className="space-y-2">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-rose-400">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              SLA Breach Hours ({activeSim.breachCount}) — Red dots on chart
            </h4>
            <div tabIndex={0} role="region" aria-label="SLA breach hours table" className="table-wrapper">
              <table className="cw-table">
                <thead>
                  <tr>
                    <th scope="col">Hour</th>
                    <th scope="col" className="text-right">Traffic</th>
                    <th scope="col" className="text-right">Needed</th>
                    <th scope="col" className="text-right">Active</th>
                    <th scope="col" className="text-right">Actual Util</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {activeSim.breachHours.map((b) => (
                    <tr key={b.hour}>
                      <th scope="row" className="font-mono">{b.label}</th>
                      <td className="text-right tabular-nums">{b.rps} req/s</td>
                      <td className="text-right tabular-nums">{b.neededInstances}</td>
                      <td className="text-right font-semibold text-rose-400 tabular-nums">
                        {b.activeInstances}
                      </td>
                      <td className="text-right tabular-nums">{b.actualUtilisationPct}%</td>
                      <td>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            b.isHardOverload
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {b.isHardOverload ? 'Hard Overload (>100%)' : 'Target SLA Breach (>70%)'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Zero SLA breach hours! Traffic never jumped faster than the {systemParams.scaleUpDelayHours}-hour scale-up delay.
          </div>
        )}
      </section>

      {/* Bonus Features Row: Mixed Plan Optimizer + Break-Even Chart */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2" aria-label="Bonus optimization analyses">
        {/* Mixed Plan Optimizer */}
        <article className="card space-y-4 p-4 sm:p-6">
          <div>
            <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
              Bonus · Mixed Plan Optimizer
            </span>
            <h3 className="mt-1.5 text-lg font-bold text-[var(--text-primary)]">
              Cheapest Reserved + On-Demand Mix
            </h3>
            <p className="text-sm text-[var(--text-muted)]">
              Automatically tests every base reserved count (0 to peak) across Small, Medium, and Large VMs.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/5 p-4">
            <p className="text-sm font-semibold text-emerald-400">{mixedPlanDetails.best.vmName}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {formatINR(mixedPlanDetails.best.totalCost)}
              <span className="text-sm font-normal text-[var(--text-muted)]"> / month</span>
            </p>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              <strong>{mixedPlanDetails.best.reservedInstances}</strong> reserved base instance(s) + up to{' '}
              <strong>{mixedPlanDetails.best.maxOnDemandInstances}</strong> on-demand spike instance(s).
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="rounded-md bg-[var(--bg-surface)] px-2 py-1 tabular-nums">
                Saves {formatINR(mixedPlanDetails.best.savingsVsPureOnDemand)} vs pure On-Demand
              </span>
              <span className="rounded-md bg-[var(--bg-surface)] px-2 py-1 tabular-nums">
                Saves {formatINR(mixedPlanDetails.best.savingsVsPureReserved)} vs pure Reserved
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="cw-table text-xs">
              <thead>
                <tr>
                  <th scope="col">VM Size</th>
                  <th scope="col" className="text-right">Res / OD</th>
                  <th scope="col" className="text-right">Total / Mo</th>
                </tr>
              </thead>
              <tbody>
                {mixedPlanDetails.byVmSize.map((m) => (
                  <tr key={m.vmId}>
                    <th scope="row">{m.vmName}</th>
                    <td className="text-right tabular-nums">
                      {m.reservedInstances} / {m.maxOnDemandInstances}
                    </td>
                    <td className="text-right font-semibold tabular-nums">{formatINR(m.totalCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        {/* Break-Even Chart */}
        <article className="card space-y-4 p-4 sm:p-6">
          <div>
            <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
              Bonus · Break-Even Analysis
            </span>
            <h3 className="mt-1.5 text-lg font-bold text-[var(--text-primary)]">
              On-Premise vs Cloud (48 Months)
            </h3>
            <p className="text-sm text-[var(--text-muted)]">
              Upfront {formatINR(breakEven.upfrontCost)} ({breakEven.serversNeeded} server
              {breakEven.serversNeeded === 1 ? '' : 's'}) + {formatINR(breakEven.onPremMonthlyRecurring)}/mo upkeep.
            </p>
          </div>

          <BreakEvenChart series={breakEven.series} />

          <ul className="space-y-1.5 text-xs text-[var(--text-muted)]">
            {breakEven.summaries.slice(0, 4).map((s) => (
              <li key={s.optionId} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-color)]/60 pb-1 last:border-0">
                <span>vs {s.optionName}</span>
                <span className="font-mono font-semibold text-[var(--text-primary)]">{s.statusText}</span>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </div>
  );
}
