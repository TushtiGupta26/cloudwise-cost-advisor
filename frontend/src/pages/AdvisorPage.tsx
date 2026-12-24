import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cloud, CheckCircle2, Activity } from 'lucide-react';
import { api } from '../api/client';
import { AppConfig, EstimateResult, WorkloadInput } from '../types';
import { WorkloadForm } from '../components/WorkloadForm';
import { ResultsView } from '../components/ResultsView';
import { SaveScenarioModal } from '../components/SaveScenarioModal';
import { useAuth } from '../context/AuthContext';

const FALLBACK_WORKLOAD: WorkloadInput = {
  name: 'College ERP (ABES Portal)',
  users: 800,
  storageGb: 150,
  dataOutGb: 200,
  osControlNeeded: false,
  dataOnCampus: true,
  sharedInstitution: false,
  spikePercent: 0,
  hourlyRps: [
    12, 8, 6, 5, 6, 15, 35, 85, 190, 320, 290, 260,
    210, 275, 310, 280, 200, 130, 95, 80, 70, 55, 35, 20,
  ],
};

function isWorkloadComplete(input: WorkloadInput): boolean {
  return (
    Number.isInteger(input.users) &&
    input.users >= 1 &&
    Number.isFinite(input.storageGb) &&
    input.storageGb >= 0 &&
    Number.isFinite(input.dataOutGb) &&
    input.dataOutGb >= 0 &&
    Array.isArray(input.hourlyRps) &&
    input.hourlyRps.length === 24 &&
    input.hourlyRps.every((v) => Number.isFinite(v) && v >= 0)
  );
}

export function AdvisorPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [config, setConfig] = useState<AppConfig | null>(null);
  const [workload, setWorkload] = useState<WorkloadInput>(FALLBACK_WORKLOAD);
  const [estimate, setEstimate] = useState<EstimateResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveToast, setSaveToast] = useState<{ id: string; name: string } | null>(null);

  // Prevents older slower API responses from overwriting newer live edits.
  const requestSeqRef = useRef(0);
  const debounceRef = useRef<number | null>(null);

  const runEstimate = useCallback(async (input: WorkloadInput) => {
    const reqId = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await api.estimate(input);
      if (reqId === requestSeqRef.current) {
        setEstimate(res);
      }
    } catch (err) {
      if (reqId === requestSeqRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to calculate estimate.');
      }
    } finally {
      if (reqId === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getConfig()
      .then((cfg) => {
        if (!active) return;
        setConfig(cfg);
        if (cfg.templates.length > 0) {
          const t = cfg.templates[0];
          const initial: WorkloadInput = {
            name: t.name,
            users: t.users,
            storageGb: t.storageGb,
            dataOutGb: t.dataOutGb,
            osControlNeeded: t.osControlNeeded,
            dataOnCampus: t.dataOnCampus,
            sharedInstitution: Boolean(t.sharedInstitution),
            spikePercent: 0,
            hourlyRps: [...t.hourlyRps],
          };
          setWorkload(initial);
          setInitialized(true);
          return runEstimate(initial);
        }
        setInitialized(true);
        return runEstimate(FALLBACK_WORKLOAD);
      })
      .catch((err) => {
        if (!active) return;
        setInitialized(true);
        setError(
          err instanceof Error
            ? `Cannot reach CloudWise API: ${err.message}`
            : 'Cannot reach CloudWise API. Make sure the backend is running.'
        );
      });
    return () => {
      active = false;
    };
  }, [runEstimate]);

  // Live debounced recalculation when any workload input or spike slider changes.
  useEffect(() => {
    if (!initialized) return;
    if (!isWorkloadComplete(workload)) return;

    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      runEstimate(workload);
    }, 180);

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [workload, initialized, runEstimate]);

  const handleManualSubmit = () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    runEstimate(workload);
  };

  const handleSaveClick = () => {
    if (!user) {
      navigate('/login?next=/');
      return;
    }
    setShowSaveModal(true);
  };

  const handleSaveScenario = async (name: string, notes: string) => {
    const res = await api.saveScenario({ name, notes, workload });
    setShowSaveModal(false);
    setSaveToast({ id: res.scenario.id, name: res.scenario.name });
  };

  return (
    <div className="space-y-8">
      {/* Compact Hero */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--color-brand)]">
            <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
            ABES Cloud Hackathon 2026 · Problem 2
          </span>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight sm:text-3xl">
            Cloud Service-Model & Cost Advisor
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">
            Pick the right service & deployment model, compare 30-day costs on the ABES Cloud rate
            card, and simulate 24-hour auto-scaling elasticity with zero real charges.
          </p>
        </div>
        {loading && estimate && (
          <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--color-brand)] sm:self-end">
            <Activity className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
            Updating live…
          </span>
        )}
      </section>

      {saveToast && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Saved <strong>{saveToast.name}</strong> to the cloud database!
          </span>
          <button
            type="button"
            onClick={() => navigate(`/scenario/${saveToast.id}`)}
            className="font-semibold underline hover:text-emerald-200"
          >
            Open shareable link →
          </button>
        </div>
      )}

      <WorkloadForm
        value={workload}
        templates={config?.templates || []}
        onChange={setWorkload}
        onSubmit={handleManualSubmit}
        loading={loading}
        error={error}
      />

      {estimate ? (
        <div id="results-section">
          <ResultsView estimate={estimate} onSaveClick={handleSaveClick} />
        </div>
      ) : (
        <div
          className="card flex flex-col items-center justify-center gap-2 p-10 text-center"
          role="status"
        >
          <Activity className="h-6 w-6 text-[var(--color-brand)]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {loading ? 'Loading 24-hour curve & cost analysis…' : 'No analysis data loaded yet'}
          </p>
          <p className="max-w-md text-xs text-[var(--text-muted)]">
            {error
              ? 'Check that the CloudWise API backend is running and click "Analyze Workload & Simulate Costs" to retry.'
              : 'Your recommendation, cost comparison, and 24-hour auto-scaling simulation will appear here.'}
          </p>
        </div>
      )}

      {showSaveModal && (
        <SaveScenarioModal
          defaultName={workload.name || 'My Cloud Scenario'}
          onSave={handleSaveScenario}
          onClose={() => setShowSaveModal(false)}
        />
      )}
    </div>
  );
}
