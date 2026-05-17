import type { AlertLog, ApiResponse, CollectLog, DashboardData, PriceHistory, WatchInput, WatchItem } from '../types';

const API_BASE_KEY = 'sfm_api_base_url';
const ADMIN_TOKEN_KEY = 'sfm_admin_token';

export function getDefaultApiBase(): string {
  const saved = localStorage.getItem(API_BASE_KEY);
  if (saved) return saved;
  const envBase = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (envBase && envBase.trim()) return envBase.trim().replace(/\/$/, '');
  return window.location.origin;
}

export function saveApiBase(value: string): void {
  localStorage.setItem(API_BASE_KEY, value.trim().replace(/\/$/, ''));
}

export function getAdminToken(): string {
  return localStorage.getItem(ADMIN_TOKEN_KEY) || '';
}

export function saveAdminToken(value: string): void {
  localStorage.setItem(ADMIN_TOKEN_KEY, value);
}

export function clearAdminToken(): void {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const base = getDefaultApiBase();
  const token = getAdminToken();
  const headers = new Headers(options.headers || {});
  headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);

  const response = await fetch(`${base}${path}`, {
    ...options,
    headers,
  });
  const payload = (await response.json()) as ApiResponse<T>;
  if (!response.ok || !payload.ok) {
    throw new Error(payload.error || `Request failed: ${response.status}`);
  }
  return payload.data as T;
}

export const api = {
  health: () => fetch(`${getDefaultApiBase()}/api/health`).then((r) => r.json()),
  dashboard: () => request<DashboardData>('/api/dashboard'),
  listWatchlist: () => request<WatchItem[]>('/api/watchlist'),
  createWatch: (input: WatchInput) => request<WatchItem>('/api/watchlist', { method: 'POST', body: JSON.stringify(input) }),
  updateWatch: (id: number, input: WatchInput) => request<WatchItem>(`/api/watchlist/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  deleteWatch: (id: number) => request<{ deleted: boolean }>(`/api/watchlist/${id}`, { method: 'DELETE' }),
  collectAll: () => request<unknown[]>('/api/collect', { method: 'POST' }),
  collectOne: (id: number) => request<unknown[]>(`/api/watchlist/${id}/collect`, { method: 'POST' }),
  history: (watchId?: number, limit = 500) => request<PriceHistory[]>(`/api/history?${new URLSearchParams({ ...(watchId ? { watchId: String(watchId) } : {}), limit: String(limit) })}`),
  logs: () => request<CollectLog[]>('/api/logs?limit=100'),
  alerts: () => request<AlertLog[]>('/api/alerts?limit=100'),
};
