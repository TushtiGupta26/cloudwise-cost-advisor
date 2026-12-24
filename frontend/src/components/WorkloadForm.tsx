import { useState } from 'react';
import { Sparkles, RotateCcw, Zap, ChevronDown, ChevronUp } from 'lucide-react';
import { WorkloadInput, WorkloadTemplate } from '../types';

interface Props {
  value: WorkloadInput;
  templates: WorkloadTemplate[];
  onChange: (next: WorkloadInput) => void;
  onSubmit: () => void;
  loading: boolean;
  error: string | null;
}

export function WorkloadForm({ value, templates, onChange, onSubmit, loading, error }: Props) {
  const [showHourlyGrid, setShowHourlyGrid] = useState(false);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const applyTemplate = (tpl: WorkloadTemplate) => {
    onChange({
      name: tpl.name,
      users: tpl.users,
      storageGb: tpl.storageGb,
      dataOutGb: tpl.dataOutGb,
      osControlNeeded: tpl.osControlNeeded,
      dataOnCampus: tpl.dataOnCampus,
      sharedInstitution: Boolean(tpl.sharedInstitution),
      spikePercent: 0,
      hourlyRps: [...tpl.hourlyRps],
    });
  };

  const updateHour = (idx: number, raw: string) => {
    const parsed = raw === '' ? 0 : Number(raw);
    const safeNum = Number.isFinite(parsed) ? Math.max(0, Math.min(100000, parsed)) : 0;
    const nextCurve = [...value.hourlyRps];
    nextCurve[idx] = safeNum;
    onChange({ ...value, hourlyRps: nextCurve });
  };

  const safeCurve =
    Array.isArray(value.hourlyRps) && value.hourlyRps.length === 24
      ? value.hourlyRps.map((v) => (Number.isFinite(v) && v >= 0 ? v : 0))
      : new Array(24).fill(0);
  const spike = Number.isFinite(value.spikePercent) ? value.spikePercent || 0 : 0;
  const multiplier = 1 + spike / 100;
  const effectiveCurve = safeCurve.map((v) => Math.round(v * multiplier * 100) / 100);
  const basePeak = Math.max(...safeCurve, 0);
  const effectivePeak = Math.max(...effectiveCurve, 1);
  const effectivePeakRaw = Math.max(...effectiveCurve, 0);
  const basePeakHour = safeCurve.indexOf(basePeak);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="card space-y-6 p-5 sm:p-6"
      aria-labelledby="workload-form-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-color)]/60 pb-4">
        <div>
          <h2 id="workload-form-heading" className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            Describe Your Workload
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Pick a preset template or customize any input — charts and metrics update live.
          </p>
        </div>
      </div>

      {/* Preset Templates */}
      <fieldset>
        <legend className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--color-brand)]" aria-hidden="true" />
          Quick Templates
        </legend>
        <div className="flex flex-wrap gap-2">
          {templates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--color-brand)] hover:text-[var(--color-brand)]"
              title={tpl.description}
            >
              {tpl.name}
            </button>
          ))}
        </div>
      </fieldset>

      {/* Core Numeric Inputs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="cw-users" className="mb-1 block text-sm font-medium">
            Active Users <span aria-hidden="true" className="text-rose-400">*</span>
          </label>
          <input
            id="cw-users"
            name="users"
            type="number"
            min={1}
            max={1000000}
            step={1}
            required
            value={value.users}
            onChange={(e) => onChange({ ...value, users: Number(e.target.value) })}
            className="field-input tabular-nums"
          />
          <p className="mt-1 text-xs text-[var(--text-muted)]">Used for SaaS (₹150/user/mo)</p>
        </div>

        <div>
          <label htmlFor="cw-storage" className="mb-1 block text-sm font-medium">
            Storage (GB) <span aria-hidden="true" className="text-rose-400">*</span>
          </label>
          <input
            id="cw-storage"
            name="storageGb"
            type="number"
            min={0}
            max={1000000}
            step={1}
            required
            value={value.storageGb}
            onChange={(e) => onChange({ ...value, storageGb: Number(e.target.value) })}
            className="field-input tabular-nums"
          />
          <p className="mt-1 text-xs text-[var(--text-muted)]">₹2 per GB-month</p>
        </div>

        <div>
          <label htmlFor="cw-dataout" className="mb-1 block text-sm font-medium">
            Data Transfer Out (GB) <span aria-hidden="true" className="text-rose-400">*</span>
          </label>
          <input
            id="cw-dataout"
            name="dataOutGb"
            type="number"
            min={0}
            max={1000000}
            step={1}
            required
            value={value.dataOutGb}
            onChange={(e) => onChange({ ...value, dataOutGb: Number(e.target.value) })}
            className="field-input tabular-nums"
          />
          <p className="mt-1 text-xs text-[var(--text-muted)]">₹5 per GB egress</p>
        </div>
      </div>

      {/* Requirement Flags */}
      <fieldset className="space-y-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)]/60 p-3.5">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Control & Compliance Requirements
        </legend>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg p-1.5 hover:bg-[var(--bg-surface-raised)]">
          <input
            type="checkbox"
            checked={value.osControlNeeded}
            onChange={(e) => onChange({ ...value, osControlNeeded: e.target.checked })}
            className="mt-0.5 h-5 w-5 rounded border-[var(--border-color)]"
          />
          <span className="text-sm">
            <span className="block font-medium text-[var(--text-primary)]">OS-level control needed</span>
            <span className="block text-xs text-[var(--text-muted)]">
              Root/SSH access, custom kernel or system packages (steers toward IaaS)
            </span>
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg p-1.5 hover:bg-[var(--bg-surface-raised)]">
          <input
            type="checkbox"
            checked={value.dataOnCampus}
            onChange={(e) => onChange({ ...value, dataOnCampus: e.target.checked })}
            className="mt-0.5 h-5 w-5 rounded border-[var(--border-color)]"
          />
          <span className="text-sm">
            <span className="block font-medium text-[var(--text-primary)]">Data must stay on campus</span>
            <span className="block text-xs text-[var(--text-muted)]">
              Residency/compliance mandate (steers toward Private or Hybrid deployment)
            </span>
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg p-1.5 hover:bg-[var(--bg-surface-raised)]">
          <input
            type="checkbox"
            checked={value.sharedInstitution}
            onChange={(e) => onChange({ ...value, sharedInstitution: e.target.checked })}
            className="mt-0.5 h-5 w-5 rounded border-[var(--border-color)]"
          />
          <span className="text-sm">
            <span className="block font-medium text-[var(--text-primary)]">
              Shared with partner colleges / orgs (optional)
            </span>
            <span className="block text-xs text-[var(--text-muted)]">
              Multi-institution consortium portal (steers toward Community deployment)
            </span>
          </span>
        </label>
      </fieldset>

      {/* Bonus: What-If Traffic Spike Slider */}
      <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)]/60 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="cw-spike" className="flex items-center gap-1.5 text-sm font-medium">
            <Zap className="h-4 w-4 text-amber-400" aria-hidden="true" />
            What-If Traffic Spike
          </label>
          <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300 tabular-nums">
            +{spike}% ({(1 + spike / 100).toFixed(2)}× load)
          </span>
        </div>
        <input
          id="cw-spike"
          type="range"
          min={0}
          max={200}
          step={10}
          value={spike}
          onChange={(e) => onChange({ ...value, spikePercent: Number(e.target.value) })}
          className="mt-2.5 w-full cursor-pointer"
        />
        <div className="mt-1 flex justify-between text-[11px] text-[var(--text-muted)]">
          <span>Baseline (+0%)</span>
          <span>Exam Week (+50%)</span>
          <span>Flash Sale (+100%)</span>
          <span>Viral (+200%)</span>
        </div>
      </div>

      {/* 24-Hour Traffic Curve Preview + Expandable Editor */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              24-Hour Traffic Curve (req/s)
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Base peak:{' '}
              <strong className="text-[var(--text-primary)] tabular-nums">{basePeak} req/s</strong>{' '}
              ({String(basePeakHour >= 0 ? basePeakHour : 0).padStart(2, '0')}:00)
              {spike > 0 && (
                <>
                  {' '}
                  · Spiked peak:{' '}
                  <strong className="text-amber-300 tabular-nums">{effectivePeakRaw} req/s</strong>
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...value, hourlyRps: new Array(24).fill(50) })}
              className="btn-secondary !min-h-[36px] !px-2.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Flatten (50)
            </button>
            <button
              type="button"
              onClick={() => setShowHourlyGrid((v) => !v)}
              aria-expanded={showHourlyGrid}
              className="btn-secondary !min-h-[36px] !px-3 text-xs"
            >
              {showHourlyGrid ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" /> Hide 24 Inputs
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" /> Edit 24 Hours
                </>
              )}
            </button>
          </div>
        </div>

        {/* Interactive mini spark-bar preview (reflects What-If Spike live) */}
        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)] p-3">
          <div className="mb-1.5 flex min-h-[18px] items-center justify-between text-[11px] text-[var(--text-muted)]">
            {hoveredHour !== null ? (
              <span className="font-mono text-[var(--text-primary)] tabular-nums">
                {String(hoveredHour).padStart(2, '0')}:00 — Base{' '}
                <strong>{safeCurve[hoveredHour]} req/s</strong>
                {spike > 0 && (
                  <>
                    {' '}
                    → Spiked{' '}
                    <strong className="text-amber-300">{effectiveCurve[hoveredHour]} req/s</strong>
                  </>
                )}
              </span>
            ) : (
              <span>Hover any bar (00:00–23:00) to inspect exact hourly load</span>
            )}
            <span className="font-mono tabular-nums">Max {effectivePeakRaw} req/s</span>
          </div>

          <div
            className="flex h-24 items-end gap-1"
            role="img"
            aria-label={`24-hour traffic preview chart peaking at ${effectivePeakRaw} requests per second`}
            onMouseLeave={() => setHoveredHour(null)}
          >
            {effectiveCurve.map((effRps, h) => {
              const basePct =
                effRps === 0 ? 3 : Math.max(4, Math.round((safeCurve[h] / effectivePeak) * 100));
              const effPct =
                effRps === 0 ? 3 : Math.max(4, Math.round((effRps / effectivePeak) * 100));
              const isHovered = hoveredHour === h;

              return (
                <button
                  key={h}
                  type="button"
                  onMouseEnter={() => setHoveredHour(h)}
                  onFocus={() => setHoveredHour(h)}
                  onBlur={() => setHoveredHour(null)}
                  onClick={() => setShowHourlyGrid(true)}
                  className="group relative flex h-full flex-1 items-end rounded-t focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]"
                  aria-label={`${String(h).padStart(2, '0')}:00, ${effRps} requests per second`}
                >
                  {spike > 0 && (
                    <div
                      className={`absolute inset-x-0 bottom-0 rounded-t transition-all ${
                        isHovered ? 'bg-amber-400/90' : 'bg-amber-400/45'
                      }`}
                      style={{ height: `${effPct}%` }}
                    />
                  )}
                  <div
                    className={`relative w-full rounded-t transition-all ${
                      isHovered
                        ? 'bg-[var(--color-brand)]'
                        : 'bg-[var(--color-brand)]/80 group-hover:bg-[var(--color-brand)]'
                    }`}
                    style={{ height: `${basePct}%` }}
                  />
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>23:00</span>
          </div>
        </div>

        {showHourlyGrid && (
          <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)]/70 p-3.5 sm:grid-cols-6">
            {safeCurve.map((rps, h) => (
              <div key={h}>
                <label
                  htmlFor={`hr-${h}`}
                  className="mb-0.5 block font-mono text-[11px] text-[var(--text-muted)]"
                >
                  {String(h).padStart(2, '0')}:00
                </label>
                <input
                  id={`hr-${h}`}
                  type="number"
                  min={0}
                  max={100000}
                  step="any"
                  value={rps}
                  onChange={(e) => updateHour(h, e.target.value)}
                  className="field-input !min-h-[36px] !px-2 !py-1 font-mono text-xs tabular-nums"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300"
        >
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
        <button type="submit" disabled={loading} className="btn-primary w-full sm:w-auto">
          {loading ? 'Calculating…' : 'Analyze Workload & Simulate Costs'}
        </button>
      </div>
    </form>
  );
}
