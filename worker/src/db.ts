import type { Env, WatchInput, WatchItem } from './types';
import { normalizeAirline, normalizeAirport, toNumber } from './utils';

export function validateWatchInput(input: Partial<WatchInput>): WatchInput {
  const name = String(input.name || '').trim();
  const origin = normalizeAirport(String(input.origin || ''));
  const destination = normalizeAirport(String(input.destination || ''));
  const startDate = String(input.start_date || '').slice(0, 10);
  const endDate = String(input.end_date || input.start_date || '').slice(0, 10);
  const airlineCode = normalizeAirline(String(input.airline_code || '3U'));
  const targetPrice = toNumber(input.target_price, NaN);
  const adults = Math.max(1, Math.floor(toNumber(input.adults, 1)));
  const currency = String(input.currency || 'CNY').trim().toUpperCase();
  const enabled = input.enabled === 0 ? 0 : 1;
  const notes = input.notes ? String(input.notes).slice(0, 1000) : null;

  if (!name) throw new Error('Name is required.');
  if (!/^[A-Z]{3}$/.test(origin)) throw new Error('Origin must be a 3-letter airport code, for example TFU.');
  if (!/^[A-Z]{3}$/.test(destination)) throw new Error('Destination must be a 3-letter airport code, for example KUL.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) throw new Error('Start date must be YYYY-MM-DD.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate)) throw new Error('End date must be YYYY-MM-DD.');
  if (new Date(`${startDate}T00:00:00Z`) > new Date(`${endDate}T00:00:00Z`)) {
    throw new Error('Start date cannot be after end date.');
  }
  if (!/^[A-Z0-9]{2,3}$/.test(airlineCode)) throw new Error('Airline code must be 2-3 letters/numbers, for example 3U.');
  if (!Number.isFinite(targetPrice) || targetPrice <= 0) throw new Error('Target price must be greater than 0.');
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Currency must be 3 letters, for example CNY.');

  return {
    name,
    origin,
    destination,
    start_date: startDate,
    end_date: endDate,
    airline_code: airlineCode,
    target_price: targetPrice,
    currency,
    adults,
    enabled,
    notes,
  };
}

export async function listWatchItems(env: Env): Promise<WatchItem[]> {
  const result = await env.DB.prepare('SELECT * FROM watchlist ORDER BY enabled DESC, created_at DESC').all<WatchItem>();
  return result.results || [];
}

export async function getWatchItem(env: Env, id: number): Promise<WatchItem | null> {
  return await env.DB.prepare('SELECT * FROM watchlist WHERE id = ?').bind(id).first<WatchItem>();
}

export async function createWatchItem(env: Env, input: WatchInput): Promise<WatchItem> {
  const info = await env.DB.prepare(`
    INSERT INTO watchlist (
      name, origin, destination, start_date, end_date, airline_code,
      target_price, currency, adults, enabled, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
    .bind(
      input.name,
      input.origin,
      input.destination,
      input.start_date,
      input.end_date,
      input.airline_code,
      input.target_price,
      input.currency,
      input.adults,
      input.enabled,
      input.notes || null,
    )
    .run();

  const id = Number(info.meta.last_row_id);
  const watch = await getWatchItem(env, id);
  if (!watch) throw new Error('Failed to create watch item.');
  return watch;
}

export async function updateWatchItem(env: Env, id: number, input: WatchInput): Promise<WatchItem> {
  await env.DB.prepare(`
    UPDATE watchlist
    SET name = ?, origin = ?, destination = ?, start_date = ?, end_date = ?, airline_code = ?,
        target_price = ?, currency = ?, adults = ?, enabled = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `)
    .bind(
      input.name,
      input.origin,
      input.destination,
      input.start_date,
      input.end_date,
      input.airline_code,
      input.target_price,
      input.currency,
      input.adults,
      input.enabled,
      input.notes || null,
      id,
    )
    .run();

  const watch = await getWatchItem(env, id);
  if (!watch) throw new Error('Watch item not found.');
  return watch;
}

export async function deleteWatchItem(env: Env, id: number): Promise<void> {
  await env.DB.prepare('DELETE FROM watchlist WHERE id = ?').bind(id).run();
}

export async function getHistory(env: Env, watchId?: number, limit = 300): Promise<Record<string, unknown>[]> {
  if (watchId) {
    const result = await env.DB.prepare(`
      SELECT * FROM price_history
      WHERE watch_id = ?
      ORDER BY collected_at DESC
      LIMIT ?
    `).bind(watchId, limit).all<Record<string, unknown>>();
    return result.results || [];
  }

  const result = await env.DB.prepare(`
    SELECT * FROM price_history
    ORDER BY collected_at DESC
    LIMIT ?
  `).bind(limit).all<Record<string, unknown>>();
  return result.results || [];
}

export async function getLogs(env: Env, limit = 100): Promise<Record<string, unknown>[]> {
  const result = await env.DB.prepare(`
    SELECT * FROM collect_log
    ORDER BY started_at DESC
    LIMIT ?
  `).bind(limit).all<Record<string, unknown>>();
  return result.results || [];
}

export async function getAlerts(env: Env, limit = 100): Promise<Record<string, unknown>[]> {
  const result = await env.DB.prepare(`
    SELECT a.*, w.name, w.origin, w.destination
    FROM alert_log a
    LEFT JOIN watchlist w ON w.id = a.watch_id
    ORDER BY a.sent_at DESC
    LIMIT ?
  `).bind(limit).all<Record<string, unknown>>();
  return result.results || [];
}

export async function getDashboard(env: Env): Promise<Record<string, unknown>> {
  const counts = await env.DB.prepare(`
    SELECT
      COUNT(*) AS total_watches,
      SUM(CASE WHEN enabled = 1 THEN 1 ELSE 0 END) AS enabled_watches
    FROM watchlist
  `).first<Record<string, number>>();

  const latest = await env.DB.prepare(`
    SELECT ph.*, w.name, w.origin, w.destination, w.target_price
    FROM price_history ph
    LEFT JOIN watchlist w ON w.id = ph.watch_id
    ORDER BY ph.collected_at DESC
    LIMIT 10
  `).all<Record<string, unknown>>();

  const cheapest = await env.DB.prepare(`
    SELECT ph.*, w.name, w.origin, w.destination, w.target_price
    FROM price_history ph
    LEFT JOIN watchlist w ON w.id = ph.watch_id
    ORDER BY ph.price ASC
    LIMIT 5
  `).all<Record<string, unknown>>();

  const alerts = await env.DB.prepare('SELECT COUNT(*) AS count FROM alert_log').first<Record<string, number>>();

  return {
    counts: counts || { total_watches: 0, enabled_watches: 0 },
    latest: latest.results || [],
    cheapest: cheapest.results || [],
    alert_count: alerts?.count || 0,
  };
}
