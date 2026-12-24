import { useState } from 'react';
import { X, Bookmark } from 'lucide-react';

interface Props {
  defaultName: string;
  onSave: (name: string, notes: string) => Promise<void>;
  onClose: () => void;
}

export function SaveScenarioModal({ defaultName, onSave, onClose }: Props) {
  const [name, setName] = useState(defaultName || 'My Cloud Scenario');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Please enter a scenario name of at least 2 characters.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(name.trim(), notes.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save scenario.');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-modal-title"
    >
      <div className="card w-full max-w-md p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-color)] pb-3">
          <h2 id="save-modal-title" className="flex items-center gap-2 text-base font-bold">
            <Bookmark className="h-4 w-4 text-[var(--color-brand)]" aria-hidden="true" />
            Save Scenario to Cloud DB
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-raised)]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="sc-name" className="mb-1 block text-sm font-medium">
              Scenario Name <span aria-hidden="true" className="text-rose-400">*</span>
            </label>
            <input
              id="sc-name"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field-input"
              placeholder="e.g., College ERP — Peak Exam Season"
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="sc-notes" className="mb-1 block text-sm font-medium">
              Notes (optional)
            </label>
            <textarea
              id="sc-notes"
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="field-input"
              placeholder="Assumptions or context for your team…"
            />
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-sm text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving…' : 'Save Scenario'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
