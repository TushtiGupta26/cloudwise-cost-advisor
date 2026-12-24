import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, UserPlus, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextPath = params.get('next') || '/scenarios';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fillEvaluator = () => {
    setMode('login');
    setEmail('evaluator@abes.ac.in');
    setPassword('CloudWise@2026');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      navigate(nextPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-5 py-4">
      <div className="card p-6">
        <div className="flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-canvas)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 rounded-md py-2 text-sm font-medium transition ${
              mode === 'login'
                ? 'bg-[var(--bg-surface-raised)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex-1 rounded-md py-2 text-sm font-medium transition ${
              mode === 'register'
                ? 'bg-[var(--bg-surface-raised)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            Create Account
          </button>
        </div>

        <h1 className="mt-5 text-xl font-bold">
          {mode === 'login' ? 'Sign in to CloudWise' : 'Create your account'}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Save workloads to cloud PostgreSQL and share scenario links.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="mb-1 block text-sm font-medium">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="field-input"
                placeholder="Your name"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1 block text-sm font-medium">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field-input"
              placeholder="you@abes.ac.in"
            />
          </div>

          <div>
            <label htmlFor="auth-pass" className="mb-1 block text-sm font-medium">
              Password
            </label>
            <input
              id="auth-pass"
              type="password"
              required
              minLength={8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field-input"
              placeholder="Minimum 8 characters"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300"
            >
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {mode === 'login' ? (
              <>
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {loading ? 'Signing in…' : 'Sign In'}
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {loading ? 'Creating account…' : 'Create Account'}
              </>
            )}
          </button>
        </form>
      </div>

      {/* Seeded Evaluator Credentials Box */}
      <div className="card space-y-2.5 border-[var(--color-brand)]/40 bg-[var(--color-brand-soft)]/50 p-4">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--color-brand)]">
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          Seeded Evaluator Account
        </p>
        <p className="font-mono text-xs text-[var(--text-primary)]">
          Email: <strong>evaluator@abes.ac.in</strong>
          <br />
          Password: <strong>CloudWise@2026</strong>
        </p>
        <button
          type="button"
          onClick={fillEvaluator}
          className="btn-secondary !min-h-[36px] w-full text-xs"
        >
          Fill Evaluator Credentials
        </button>
      </div>
    </div>
  );
}
