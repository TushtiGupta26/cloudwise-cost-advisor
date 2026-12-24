import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api/client';
import { SavedScenario } from '../types';
import { ResultsView } from '../components/ResultsView';
import { formatDate } from '../utils/format';

export function SharedScenarioPage() {
  const { id } = useParams<{ id: string }>();
  const [scenario, setScenario] = useState<SavedScenario | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getScenario(id)
      .then((res) => setScenario(res.scenario))
      .catch((err) => setError(err instanceof Error ? err.message : 'Scenario not found.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="card p-8 text-center text-sm text-[var(--text-muted)]">Loading shared scenario…</div>;
  }

  if (error || !scenario) {
    return (
      <div className="card mx-auto max-w-lg space-y-4 p-8 text-center">
        <h1 className="text-xl font-bold text-rose-400">Scenario Unavailable</h1>
        <p className="text-sm text-[var(--text-muted)]">{error || 'This link may be invalid or deleted.'}</p>
        <Link to="/" className="btn-primary inline-flex">
          Back to Advisor
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <Link to="/scenarios" className="inline-flex items-center gap-1 hover:text-[var(--color-brand)]">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Saved Scenarios
        </Link>
        <span>
          Shared scenario ID: <code className="font-mono text-[var(--text-primary)]">{scenario.id}</code> · Saved{' '}
          {formatDate(scenario.created_at)}
        </span>
      </div>

      {scenario.notes && (
        <div className="card p-4 text-sm text-[var(--text-muted)]">
          <strong className="text-[var(--text-primary)]">Notes: </strong>
          {scenario.notes}
        </div>
      )}

      <ResultsView
        estimate={scenario.estimate}
        title={scenario.name}
        shareUrl={window.location.href}
      />
    </div>
  );
}
