import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, ExternalLink, GitCompare, LogIn, Plus, Share2 } from 'lucide-react';
import { api } from '../api/client';
import { SavedScenario } from '../types';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatINR } from '../utils/format';

export function ScenariosPage() {
  const { user, loading: authLoading } = useAuth();
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    api
      .listScenarios()
      .then((res) => setScenarios(res.scenarios))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load scenarios.'))
      .finally(() => setLoading(false));
  }, [user, authLoading]);

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete scenario "${name}"? This cannot be undone.`)) return;
    try {
      await api.deleteScenario(id);
      setScenarios((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleCopy = async (id: string) => {
    const url = `${window.location.origin}/scenario/${id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  if (authLoading || loading) {
    return <div className="card p-8 text-center text-sm text-[var(--text-muted)]">Loading saved scenarios…</div>;
  }

  if (!user) {
    return (
      <div className="card mx-auto max-w-lg space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold">Saved Scenarios</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Sign in to save workloads in PostgreSQL, generate shareable <code>/scenario/:id</code> links,
          and compare scenarios side-by-side.
        </p>
        <Link to="/login?next=/scenarios" className="btn-primary inline-flex">
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Sign in to Continue
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Saved Scenarios</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Stored persistently in cloud PostgreSQL for <strong>{user.email}</strong>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {scenarios.length >= 2 && (
            <Link to="/compare" className="btn-secondary !min-h-[40px] text-sm">
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              Compare Two
            </Link>
          )}
          <Link to="/" className="btn-primary !min-h-[40px] text-sm">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Scenario
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {scenarios.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-sm text-[var(--text-muted)]">You haven’t saved any scenarios yet.</p>
          <Link to="/" className="btn-primary mt-4 inline-flex">
            Run Your First Analysis
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {scenarios.map((sc) => {
            const rec = sc.estimate.recommendation;
            const cheapest = sc.estimate.costs.cheapestOverall;
            return (
              <article key={sc.id} className="card flex flex-col justify-between gap-4 p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-bold text-[var(--text-primary)]">{sc.name}</h2>
                    <span className="shrink-0 text-xs text-[var(--text-muted)]">
                      {formatDate(sc.created_at)}
                    </span>
                  </div>
                  {sc.notes && <p className="mt-1 text-xs text-[var(--text-muted)]">{sc.notes}</p>}

                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-md bg-[var(--color-brand-soft)] px-2 py-0.5 font-semibold text-[var(--color-brand)]">
                      {rec.serviceModel}
                    </span>
                    <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-400">
                      {rec.deploymentModel}
                    </span>
                    <span className="rounded-md bg-[var(--bg-surface-raised)] px-2 py-0.5 text-[var(--text-muted)] tabular-nums">
                      {sc.workload.users} users · peak {rec.metrics.peakRps} req/s
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-[var(--text-muted)]">
                    Lowest total:{' '}
                    <strong className="text-[var(--text-primary)] tabular-nums">
                      {formatINR(cheapest.totalCost)}/mo
                    </strong>{' '}
                    <span className="text-xs">({cheapest.name})</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)] pt-3">
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/scenario/${sc.id}`}
                      className="btn-secondary !min-h-[36px] !px-3 text-xs"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      Open
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleCopy(sc.id)}
                      className="btn-secondary !min-h-[36px] !px-3 text-xs"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {copiedId === sc.id ? 'Copied!' : 'Share URL'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(sc.id, sc.name)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-rose-400 hover:bg-rose-500/10"
                    aria-label={`Delete ${sc.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
