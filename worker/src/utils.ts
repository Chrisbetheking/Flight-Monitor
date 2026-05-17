import type { Env, ApiResponse } from './types';

export function json<T>(data: ApiResponse<T>, status = 200, env?: Env): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...corsHeaders(env),
    },
  });
}

export function corsHeaders(env?: Env): Record<string, string> {
  const origin = env?.ALLOWED_ORIGIN || '*';
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'access-control-allow-headers': 'content-type,authorization,x-admin-token',
    'access-control-max-age': '86400',
  };
}

export function requireAuth(request: Request, env: Env): Response | null {
  const configured = env.ADMIN_TOKEN;
  if (!configured) {
    return json({ ok: false, error: 'ADMIN_TOKEN is not configured on the Worker.' }, 500, env);
  }

  const auth = request.headers.get('authorization') || '';
  const tokenFromBearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  const token = tokenFromBearer || request.headers.get('x-admin-token') || '';

  if (token !== configured) {
    return json({ ok: false, error: 'Unauthorized. Please enter the correct admin token.' }, 401, env);
  }

  return null;
}

export async function parseJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new Error('Invalid JSON body');
  }
}

export function normalizeAirport(code: string): string {
  return code.trim().toUpperCase();
}

export function normalizeAirline(code: string): string {
  return code.trim().toUpperCase();
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function listDates(start: string, end: string): string[] {
  const startDate = new Date(`${start}T00:00:00Z`);
  const endDate = new Date(`${end}T00:00:00Z`);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return [];
  if (startDate > endDate) return [];

  const dates: string[] = [];
  const cursor = new Date(startDate);
  // Safety limit: do not allow giant ranges.
  for (let i = 0; i < 370 && cursor <= endDate; i += 1) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export function toNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function makeSichuanSearchUrl(origin: string, destination: string, date: string): string {
  const params = new URLSearchParams({
    orgCity: origin,
    dstCity: destination,
    date,
  });
  return `https://www.sichuanair.com/?${params.toString()}`;
}

export function pickLowest<T extends { price: number }>(items: T[]): T | null {
  if (!items.length) return null;
  return items.reduce((best, item) => (item.price < best.price ? item : best), items[0]);
}

export function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value).slice(0, 12000);
  } catch {
    return '{}';
  }
}
