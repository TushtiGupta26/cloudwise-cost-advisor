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
import { CostOptionRow } from '../types';
import { formatINR, formatINRShort } from '../utils/format';

interface Props {
  rows: CostOptionRow[];
}

export function CostComparisonChart({ rows }: Props) {
  const data = rows.map((r) => ({
    name: r.name
      .replace('IaaS VM ', 'VM ')
      .replace(' (On-Demand)', ' (OD)')
      .replace(' (Reserved)', ' (Res)')
      .replace('App Instance', '')
      .replace('Subscription', '')
      .replace('Server', '')
      .trim(),
    Compute: r.computeCost,
    Storage: r.storageCost,
    'Transfer Out': r.transferCost,
  }));

  return (
    <div className="h-[320px] w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={280}>
        <BarChart data={data} margin={{ top: 12, right: 16, left: 6, bottom: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
          <XAxis
            dataKey="name"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            interval={0}
            angle={-15}
            textAnchor="end"
            height={54}
          />
          <YAxis tickFormatter={formatINRShort} tick={{ fill: '#94a3b8', fontSize: 11 }} width={60} />
          <Tooltip
            formatter={(val: number) => formatINR(val)}
            contentStyle={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-color)',
              borderRadius: '0.5rem',
              color: 'var(--text-primary)',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
          <Bar dataKey="Compute" stackId="a" fill="#38bdf8" radius={[0, 0, 0, 0]} />
          <Bar dataKey="Storage" stackId="a" fill="#a78bfa" radius={[0, 0, 0, 0]} />
          <Bar dataKey="Transfer Out" stackId="a" fill="#34d399" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
