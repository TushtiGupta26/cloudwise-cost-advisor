import { useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceDot,
} from 'recharts';
import { Activity, ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { ElasticityHour, ElasticitySimulation } from '../types';
import { formatINR } from '../utils/format';

interface Props {
  simulation?: ElasticitySimulation | null;
}

export type ScalingAction = 'up' | 'down' | 'steady';

export interface EnrichedElasticityHour extends ElasticityHour {
  scalingAction: ScalingAction;
  scalingDelta: number;
  scalingLabel: string;
}

/**
 * Enrich each simulated hour with its scaling action compared to the previous hour.
 * Keeps all backend cost/capacity calculations untouched.
 */
export function enrichSimulationHours(hours: ElasticityHour[]): EnrichedElasticityHour[] {
  return hours.map((h, idx) => {
    const prevActive = idx === 0 ? h.activeInstances : hours[idx - 1].activeInstances;
    const delta = h.activeInstances - prevActive;

    let scalingAction: ScalingAction = 'steady';
    let scalingLabel = 'Steady';
    if (delta > 0) {
      scalingAction = 'up';
      scalingLabel = `Scale Up (+${delta})`;
    } else if (delta < 0) {
      scalingAction = 'down';
      scalingLabel = `Scale Down (${delta})`;
    }

    return {
      ...h,
      scalingAction,
      scalingDelta: delta,
      scalingLabel,
    };
  });
}

interface TooltipPayloadItem {
  payload?: EnrichedElasticityHour;
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }

  const row = payload[0].payload;
  const ActionIcon =
    row.scalingAction === 'up'
      ? ArrowUpRight
      : row.scalingAction === 'down'
      ? ArrowDownRight
      : Minus;

  const actionClasses =
    row.scalingAction === 'up'
      ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/35'
      : row.scalingAction === 'down'
      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
      : 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/35';

  return (
    <div className="min-w-[235px] rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)]/95 p-3 text-xs text-[var(--text-primary)] shadow-xl backdrop-blur">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-2">
        <span className="font-mono text-sm font-bold">{row.label}</span>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${actionClasses}`}
        >
          <ActionIcon className="h-3 w-3" aria-hidden="true" />
          {row.scalingLabel}
        </span>
      </div>

      <dl className="mt-2.5 space-y-1.5 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-[var(--text-muted)]">Traffic / Load</dt>
          <dd className="font-semibold text-indigo-600 dark:text-indigo-300">{row.rps} req/s</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-[var(--text-muted)]">Active Instances</dt>
          <dd className={`font-semibold ${row.isSlaBreach ? 'text-rose-500 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
            {row.activeInstances}
            {row.isSlaBreach ? ` (need ${row.neededInstances})` : ''}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-[var(--text-muted)]">Fixed Peak</dt>
          <dd className="text-[var(--text-muted)]">{row.fixedPeakInstances} inst</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-[var(--text-muted)]">Utilisation</dt>
          <dd className={row.isHardOverload ? 'font-semibold text-rose-400' : ''}>
            {row.actualUtilisationPct}%
          </dd>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-4 border-t border-[var(--border-color)] pt-1.5">
          <dt className="text-[var(--text-muted)]">Hourly Cost (Active)</dt>
          <dd className="font-bold text-[var(--color-brand)]">{formatINR(row.hourlyCostActive)}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-[var(--text-muted)]">Fixed Peak Cost / hr</dt>
          <dd className="text-[var(--text-muted)]">{formatINR(row.hourlyCostFixed)}</dd>
        </div>
      </dl>

      {row.isSlaBreach && (
        <p className="mt-2 rounded-md border border-rose-500/35 bg-rose-500/15 px-2 py-1 text-[11px] font-medium text-rose-300">
          {row.isHardOverload
            ? 'Hard overload (>100% raw capacity)'
            : 'SLA breach (>70% target) during scale-up delay'}
        </p>
      )}
    </div>
  );
}

export function ElasticityChart({ simulation }: Props) {
  const enrichedHours = useMemo(() => {
    if (!simulation || !Array.isArray(simulation.hours) || simulation.hours.length === 0) {
      return [];
    }
    return enrichSimulationHours(simulation.hours);
  }, [simulation]);

  const breaches = useMemo(
    () => enrichedHours.filter((h) => h.isSlaBreach),
    [enrichedHours]
  );

  if (enrichedHours.length === 0) {
    return (
      <div
        className="flex h-[340px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-color)] bg-[var(--bg-canvas)]/60 p-6 text-center"
        role="status"
      >
        <Activity className="h-7 w-7 text-[var(--text-muted)]" aria-hidden="true" />
        <p className="text-sm font-medium text-[var(--text-primary)]">
          No 24-hour curve data loaded yet
        </p>
        <p className="max-w-sm text-xs text-[var(--text-muted)]">
          Select a workload template or enter hourly requests per second (00:00–23:00) to simulate
          elastic auto-scaling.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[380px] w-full min-w-0 sm:h-[400px]">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={340}>
        <ComposedChart
          data={enrichedHours}
          margin={{ top: 16, right: 20, left: 6, bottom: 18 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
          <XAxis
            dataKey="label"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            interval={2}
            tickMargin={8}
            axisLine={{ stroke: 'rgba(148,163,184,0.28)' }}
          />
          <YAxis
            yAxisId="instances"
            allowDecimals={false}
            width={50}
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(148,163,184,0.28)' }}
            label={{
              value: 'Instances',
              angle: -90,
              position: 'insideLeft',
              offset: 6,
              fill: '#94a3b8',
              fontSize: 11,
              style: { textAnchor: 'middle' },
            }}
          />
          <YAxis
            yAxisId="rps"
            orientation="right"
            width={58}
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(148,163,184,0.28)' }}
            label={{
              value: 'Traffic (req/s)',
              angle: 90,
              position: 'insideRight',
              offset: 6,
              fill: '#94a3b8',
              fontSize: 11,
              style: { textAnchor: 'middle' },
            }}
          />
          <Tooltip
            content={<CustomTooltip />}
            cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
          />
          <Legend
            verticalAlign="bottom"
            align="center"
            iconSize={10}
            wrapperStyle={{
              fontSize: '12px',
              paddingTop: '14px',
              lineHeight: '20px',
            }}
          />

          <Bar
            yAxisId="rps"
            dataKey="rps"
            name="Traffic (req/s)"
            fill="#6366f1"
            fillOpacity={0.28}
            radius={[3, 3, 0, 0]}
            maxBarSize={24}
          />
          <Area
            yAxisId="instances"
            type="stepAfter"
            dataKey="fixedPeakInstances"
            name="Fixed Peak"
            stroke="#64748b"
            strokeDasharray="5 4"
            fill="#64748b"
            fillOpacity={0.12}
            isAnimationActive={false}
          />
          <Line
            yAxisId="instances"
            type="stepAfter"
            dataKey="neededInstances"
            name="Needed Instances"
            stroke="#38bdf8"
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 4, fill: '#38bdf8' }}
            isAnimationActive={false}
          />
          <Line
            yAxisId="instances"
            type="stepAfter"
            dataKey="activeInstances"
            name="Active (1h Delay)"
            stroke="#34d399"
            strokeWidth={2.25}
            dot={false}
            activeDot={{ r: 4, fill: '#34d399' }}
            isAnimationActive={false}
          />
          {breaches.map((b) => (
            <ReferenceDot
              key={b.hour}
              yAxisId="instances"
              x={b.label}
              y={b.activeInstances}
              r={5}
              fill="#f43f5e"
              stroke="#ffffff"
              strokeWidth={1.5}
              ifOverflow="extendDomain"
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
