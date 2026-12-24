import { AppConfig, EstimateResult, SavedScenario, User, WorkloadInput } from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'cloudwise_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const details = Array.isArray(data.details) ? ` ${data.details.join(' ')}` : '';
    throw new Error((data.error || `Request failed (${res.status})`) + details);
  }
  return data as T;
}

export const api = {
  getConfig: () => request<AppConfig>('/api/config'),
  getHealth: () =>
    request<{
      status: string;
      service: string;
      timestamp: string;
      roll_no: string;
      problem: number;
      commit: string;
      database: string;
      mockMode?: boolean;
    }>('/health'),
  estimate: (workload: WorkloadInput) =>
    request<EstimateResult>('/api/estimate', {
      method: 'POST',
      body: JSON.stringify(workload),
    }),
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (name: string, email: string, password: string) =>
    request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  me: () => request<{ user: User }>('/api/auth/me'),
  listScenarios: () => request<{ scenarios: SavedScenario[] }>('/api/scenarios'),
  getScenario: (id: string) => request<{ scenario: SavedScenario }>(`/api/scenarios/${encodeURIComponent(id)}`),
  saveScenario: (payload: { name: string; notes: string; workload: WorkloadInput }) =>
    request<{ scenario: SavedScenario }>('/api/scenarios', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteScenario: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/scenarios/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
