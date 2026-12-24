import { useEffect, useState } from 'react';
import { BookOpen, Layers, Globe, Cpu } from 'lucide-react';
import { api } from '../api/client';
import { AppConfig } from '../types';
import { formatINR } from '../utils/format';

export function HowWeDecidePage() {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getConfig()
      .then(setConfig)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load rules.'));
  }, []);

  if (error) {
    return (
      <div className="card border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-300">{error}</div>
    );
  }
  if (!config) {
    return <div className="card p-8 text-center text-sm text-[var(--text-muted)]">Loading rules…</div>;
  }

  const { systemParams, rateCard, decisionRules } = config;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <BookOpen className="h-6 w-6 text-[var(--color-brand)]" aria-hidden="true" />
          How We Decide
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--text-muted)]">
          Every rule, system parameter, and ABES Cloud price below is served live from one central
          config file (<code>backend/config/systemParams.js</code>) so logic and UI never drift apart.
        </p>
      </div>

      {/* System Parameters */}
      <section className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Cpu className="h-5 w-5 text-[var(--color-brand)]" aria-hidden="true" />
          System Parameters
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)] p-4">
            <p className="text-xs text-[var(--text-muted)]">Target Utilisation</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {Math.round(systemParams.targetUtilisation * 100)}%
            </p>
            <p className="text-xs text-[var(--text-muted)]">Per instance</p>
          </div>
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)] p-4">
            <p className="text-xs text-[var(--text-muted)]">Minimum Instances</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{systemParams.minInstances}</p>
            <p className="text-xs text-[var(--text-muted)]">At every hour</p>
          </div>
          <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)] p-4">
            <p className="text-xs text-[var(--text-muted)]">Scale-Up Delay</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {systemParams.scaleUpDelayHours} hour
            </p>
            <p className="text-xs text-[var(--text-muted)]">Serves traffic from next hour</p>
          </div>
        </div>
        <p className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-canvas)] px-3.5 py-2.5 font-mono text-xs text-[var(--color-brand)]">
          instances_needed = max(minInstances, ceil(req_per_sec ÷ (instance_capacity × target_utilisation)))
        </p>
      </section>

      {/* Service Model Rules */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Layers className="h-5 w-5 text-[var(--color-brand)]" aria-hidden="true" />
          Service Model Rules (evaluated top to bottom)
        </h2>
        <div tabIndex={0} role="region" aria-label="Service model decision rules" className="table-wrapper">
          <table className="cw-table">
            <thead>
              <tr>
                <th scope="col">Rule</th>
                <th scope="col">Recommends</th>
                <th scope="col">Condition</th>
                <th scope="col">Cloud Characteristic</th>
              </tr>
            </thead>
            <tbody>
              {decisionRules.serviceModel.map((r) => (
                <tr key={r.id}>
                  <th scope="row" className="font-mono">{r.id}</th>
                  <td>
                    <span className="rounded-md bg-[var(--color-brand-soft)] px-2 py-0.5 text-xs font-bold text-[var(--color-brand)]">
                      {r.model}
                    </span>
                  </td>
                  <td>{r.condition}</td>
                  <td className="text-[var(--text-muted)]">{r.characteristic}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Deployment Model Rules */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Globe className="h-5 w-5 text-emerald-400" aria-hidden="true" />
          Deployment Model Rules (evaluated top to bottom)
        </h2>
        <div tabIndex={0} role="region" aria-label="Deployment model decision rules" className="table-wrapper">
          <table className="cw-table">
            <thead>
              <tr>
                <th scope="col">Rule</th>
                <th scope="col">Recommends</th>
                <th scope="col">Condition</th>
                <th scope="col">Cloud Characteristic</th>
              </tr>
            </thead>
            <tbody>
              {decisionRules.deploymentModel.map((r) => (
                <tr key={r.id}>
                  <th scope="row" className="font-mono">{r.id}</th>
                  <td>
                    <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-400">
                      {r.model}
                    </span>
                  </td>
                  <td>{r.condition}</td>
                  <td className="text-[var(--text-muted)]">{r.characteristic}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ABES Cloud Rate Card */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">ABES Cloud Rate Card (Fictional)</h2>
        <div tabIndex={0} role="region" aria-label="ABES Cloud rate card" className="table-wrapper">
          <table className="cw-table">
            <thead>
              <tr>
                <th scope="col">Option</th>
                <th scope="col">Price</th>
                <th scope="col" className="text-right">Raw Capacity</th>
                <th scope="col" className="text-right">Effective (70%)</th>
              </tr>
            </thead>
            <tbody>
              {rateCard.iaas.map((vm) => (
                <tr key={vm.id}>
                  <th scope="row">
                    {vm.name} ({vm.specs})
                  </th>
                  <td>{formatINR(vm.hourlyRate)} / hour</td>
                  <td className="text-right tabular-nums">{vm.capacityRps} req/s</td>
                  <td className="text-right tabular-nums">
                    {Math.round(vm.capacityRps * systemParams.targetUtilisation)} req/s
                  </td>
                </tr>
              ))}
              <tr>
                <th scope="row">Reserved IaaS (any size)</th>
                <td>{Math.round(rateCard.reservedDiscount * 100)}% off, billed for all 720 hrs/mo</td>
                <td className="text-right">Same as OD</td>
                <td className="text-right">Same as OD</td>
              </tr>
              <tr>
                <th scope="row">{rateCard.paas.name}</th>
                <td>{formatINR(rateCard.paas.hourlyRate)} / hour (1 inst at a time)</td>
                <td className="text-right tabular-nums">{rateCard.paas.capacityRps} req/s</td>
                <td className="text-right tabular-nums">
                  {Math.round(rateCard.paas.capacityRps * systemParams.targetUtilisation)} req/s
                </td>
              </tr>
              <tr>
                <th scope="row">{rateCard.saas.name}</th>
                <td>{formatINR(rateCard.saas.monthlyPerUser)} / user / month</td>
                <td className="text-right">Unlimited</td>
                <td className="text-right">Unlimited</td>
              </tr>
              <tr>
                <th scope="row">{rateCard.onPremise.name} (= VM Large)</th>
                <td>
                  {formatINR(rateCard.onPremise.oneTimeCost)} / {rateCard.onPremise.amortizationMonths} mo +{' '}
                  {formatINR(rateCard.onPremise.monthlyPowerAndUpkeep)}/mo upkeep
                </td>
                <td className="text-right tabular-nums">{rateCard.onPremise.capacityRps} req/s</td>
                <td className="text-right tabular-nums">
                  {Math.round(rateCard.onPremise.capacityRps * systemParams.targetUtilisation)} req/s
                </td>
              </tr>
              <tr>
                <th scope="row">Storage</th>
                <td>{formatINR(rateCard.storagePerGbMonth)} / GB-month</td>
                <td className="text-right">—</td>
                <td className="text-right">—</td>
              </tr>
              <tr>
                <th scope="row">Data Transfer Out</th>
                <td>{formatINR(rateCard.dataTransferOutPerGb)} / GB</td>
                <td className="text-right">—</td>
                <td className="text-right">—</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
