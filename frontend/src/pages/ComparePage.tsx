import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogIn, GitCompare } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { api } from '../api/client';
import { SavedScenario } from '../types';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatINRShort } from '../utils/format';

export function ComparePage() {
  const { user, loading: authLoading } = useAuth();
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [idA, setIdA] = useState('');
  const [idB, setIdB] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    api
      .listScenarios()
      .then((res) => {
        setScenarios(res.scenarios);
        if (res.scenarios[0]) setIdA(res.scenarios[0].id);
        if (res.scenarios[1]) setIdB(res.scenarios[1].id);
        else if (res.scenarios[0]) setIdB(res.scenarios[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load scenarios.'))
      .finally(() => setLoading(false));
  }, [user, authLoading]);

  if (authLoading || loading) {
    return <div className="card p-8 text-center text-sm text-[var(--text-muted)]">Loading scenarios…</div>;
  }

  if (!user) {
    return (
      <div className="card mx-auto max-w-lg space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">Compare Two Saved Scenarios</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Sign in to pick any two saved scenarios and inspect cost, model, and elasticity differences side-by-side.
        </p>
        <Link to="/login?next=/compare" className="btn-primary inline-flex">
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Sign in to Compare
        </Link>
      </div>
    );
  }

  if (scenarios.length < 2) {
    return (
      <div className="card mx-auto max-w-lg space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">Need at Least 2 Scenarios</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Save two different workloads from the Advisor first, then return here to compare them.
        </p>
        <Link to="/" className="btn-primary inline-flex">
          Go to Advisor
        </Link>
      </div>
    );
  }

  const a = scenarios.find((s) => s.id === idA) || scenarios[0];
  const b = scenarios.find((s) => s.id === idB) || scenarios[1];

  const chartData = [
    {
      label: 'On-Demand IaaS',
      [a.name]: a.estimate.costs.bestOnDemandIaas.totalCost,
      [b.name]: b.estimate.costs.bestOnDemandIaas.totalCost,
    },
    {
      label: 'Reserved IaaS',
      [a.name]: a.estimate.costs.bestReservedIaas.totalCost,
      [b.name]: b.estimate.costs.bestReservedIaas.totalCost,
    },
    {
      label: 'Mixed Plan',
      [a.name]: a.estimate.costs.mixedPlan.totalCost,
      [b.name]: b.estimate.costs.mixedPlan.totalCost,
    },
    {
      label: 'PaaS',
      [a.name]: a.estimate.costs.paas.totalCost,
      [b.name]: b.estimate.costs.paas.totalCost,
    },
    {
      label: 'SaaS',
      [a.name]: a.estimate.costs.saas.totalCost,
      [b.name]: b.estimate.costs.saas.totalCost,
    },
    {
      label: 'On-Premise',
      [a.name]: a.estimate.costs.onPremise.totalCost,
      [b.name]: b.estimate.costs.onPremise.totalCost,
    },
  ];

  const diffRows = [
    {
      label: 'Service Model',
      valA: `${a.estimate.recommendation.serviceModel} (${a.estimate.recommendation.serviceRuleId})`,
      valB: `${b.estimate.recommendation.serviceModel} (${b.estimate.recommendation.serviceRuleId})`,
      diff: '—',
    },
    {
      label: 'Deployment Model',
      valA: `${a.estimate.recommendation.deploymentModel} (${a.estimate.recommendation.deploymentRuleId})`,
      valB: `${b.estimate.recommendation.deploymentModel} (${b.estimate.recommendation.deploymentRuleId})`,
      diff: '—',
    },
    {
      label: 'Users / Peak Traffic',
      valA: `${a.workload.users} / ${a.estimate.recommendation.metrics.peakRps} req/s`,
      valB: `${b.workload.users} / ${b.estimate.recommendation.metrics.peakRps} req/s`,
      diff: `${b.estimate.recommendation.metrics.peakRps - a.estimate.recommendation.metrics.peakRps >= 0 ? '+' : ''}${b.estimate.recommendation.metrics.peakRps - a.estimate.recommendation.metrics.peakRps} req/s`,
    },
    {
      label: 'Cheapest Monthly Total',
      valA: formatINR(a.estimate.costs.cheapestOverall.totalCost),
      valB: formatINR(b.estimate.costs.cheapestOverall.totalCost),
      diff: formatINR(b.estimate.costs.cheapestOverall.totalCost - a.estimate.costs.cheapestOverall.totalCost),
    },
    {
      label: 'Best On-Demand IaaS',
      valA: formatINR(a.estimate.costs.bestOnDemandIaas.totalCost),
      valB: formatINR(b.estimate.costs.bestOnDemandIaas.totalCost),
      diff: formatINR(b.estimate.costs.bestOnDemandIaas.totalCost - a.estimate.costs.bestOnDemandIaas.totalCost),
    },
    {
      label: 'Optimal Mixed Plan',
      valA: formatINR(a.estimate.costs.mixedPlan.totalCost),
      valB: formatINR(b.estimate.costs.mixedPlan.totalCost),
      diff: formatINR(b.estimate.costs.mixedPlan.totalCost - a.estimate.costs.mixedPlan.totalCost),
    },
    {
      label: 'PaaS Monthly Cost',
      valA: formatINR(a.estimate.costs.paas.totalCost),
      valB: formatINR(b.estimate.costs.paas.totalCost),
      diff: formatINR(b.estimate.costs.paas.totalCost - a.estimate.costs.paas.totalCost),
    },
    {
      label: 'SaaS Monthly Cost',
      valA: formatINR(a.estimate.costs.saas.totalCost),
      valB: formatINR(b.estimate.costs.saas.totalCost),
      diff: formatINR(b.estimate.costs.saas.totalCost - a.estimate.costs.saas.totalCost),
    },
    {
      label: 'On-Premise Monthly Cost',
      valA: formatINR(a.estimate.costs.onPremise.totalCost),
      valB: formatINR(b.estimate.costs.onPremise.totalCost),
      diff: formatINR(b.estimate.costs.onPremise.totalCost - a.estimate.costs.onPremise.totalCost),
    },
    {
      label: 'SLA Breach Hours',
      valA: `${a.estimate.elasticity.simulations[a.estimate.elasticity.defaultOptionId].breachCount} hrs`,
      valB: `${b.estimate.elasticity.simulations[b.estimate.elasticity.defaultOptionId].breachCount} hrs`,
      diff: `${b.estimate.elasticity.simulations[b.estimate.elasticity.defaultOptionId].breachCount - a.estimate.elasticity.simulations[a.estimate.elasticity.defaultOptionId].breachCount} hrs`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <GitCompare className="h-6 w-6 text-[var(--color-brand)]" aria-hidden="true" />
          Side-by-Side Scenario Comparison
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Select any two saved scenarios to compare costs, recommendations, and elasticity behavior.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="card grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
        <div>
          <label htmlFor="sel-a" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-sky-400">
            Scenario A
          </label>
          <select
            id="sel-a"
            value={idA}
            onChange={(e) => setIdA(e.target.value)}
            className="field-input"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="sel-b" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Scenario B
          </label>
          <select
            id="sel-b"
            value={idB}
            onChange={(e) => setIdB(e.target.value)}
            className="field-input"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card p-4 sm:p-6">
        <h2 className="mb-3 text-base font-bold">Monthly Cost Chart (A vs B)</h2>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 12, left: 4, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
              <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis tickFormatter={formatINRShort} tick={{ fill: '#94a3b8', fontSize: 11 }} width={60} />
              <Tooltip
                formatter={(val: number) => formatINR(val)}
                contentStyle={{
                  backgroundColor: '#0d1526',
                  borderColor: '#243352',
                  borderRadius: '0.5rem',
                  color: '#f1f5f9',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey={a.name} fill="#38bdf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey={b.name} fill="#34d399" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div tabIndex={0} role="region" aria-label="Side-by-side comparison table" className="table-wrapper">
        <table className="cw-table">
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col" className="text-right text-sky-400">{a.name}</th>
              <th scope="col" className="text-right text-emerald-400">{b.name}</th>
              <th scope="col" className="text-right">Delta (B − A)</th>
            </tr>
          </thead>
          <tbody>
            {diffRows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td className="text-right tabular-nums">{row.valA}</td>
                <td className="text-right tabular-nums">{row.valB}</td>
                <td className="text-right font-mono text-xs text-[var(--text-muted)] tabular-nums">
                  {row.diff}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
