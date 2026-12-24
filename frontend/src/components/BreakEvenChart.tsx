import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { formatINR, formatINRShort } from '../utils/format';

interface Props {
  series: Array<Record<string, number>>;
}

export function BreakEvenChart({ series }: Props) {
  return (
    <div className="h-[320px] w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={280}>
        <LineChart data={series} margin={{ top: 12, right: 18, left: 8, bottom: 12 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
          <XAxis
            dataKey="month"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            tickFormatter={(m) => `M${m}`}
            interval={5}
            tickMargin={6}
          />
          <YAxis tickFormatter={formatINRShort} tick={{ fill: '#94a3b8', fontSize: 11 }} width={64} />
          <Tooltip
            formatter={(val: number) => formatINR(val)}
            labelFormatter={(m) => `Month ${m} (${(Number(m) / 12).toFixed(1)} yrs)`}
            contentStyle={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-color)',
              borderRadius: '0.5rem',
              color: 'var(--text-primary)',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
          <Line
            type="monotone"
            dataKey="onPremise"
            name="On-Premise (Upfront + Upkeep)"
            stroke="#f59e0b"
            strokeWidth={2.5}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="bestOnDemand"
            name="Best On-Demand IaaS"
            stroke="#38bdf8"
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="mixed"
            name="Optimal Mixed Plan"
            stroke="#34d399"
            strokeWidth={2}
            strokeDasharray="6 3"
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="paas"
            name="PaaS"
            stroke="#a78bfa"
            strokeWidth={1.75}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
