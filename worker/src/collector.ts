import type { CollectResult, Env, PriceOffer, WatchItem } from './types';
import { getWatchItem, listWatchItems } from './db';
import { searchFlights } from './providers/provider';
import { listDates, pickLowest, safeStringify } from './utils';
import { sendAlert } from './notify';

interface CollectOptions {
  watchId?: number;
  source?: 'manual' | 'cron';
}

export async function collectPrices(env: Env, options: CollectOptions = {}): Promise<CollectResult[]> {
  const watches = options.watchId
    ? [await getWatchItem(env, options.watchId)].filter((item): item is WatchItem => Boolean(item))
    : (await listWatchItems(env)).filter((item) => item.enabled === 1);

  if (options.watchId && watches.length === 0) {
    throw new Error(`Watch item ${options.watchId} not found.`);
  }

  const results: CollectResult[] = [];

  for (const watch of watches) {
    results.push(await collectOneWatch(env, watch));
  }

  return results;
}

async function collectOneWatch(env: Env, watch: WatchItem): Promise<CollectResult> {
  const logId = await createCollectLog(env, watch.id, 'running', `Collecting ${watch.name}`);
  let inserted = 0;
  let alerted = 0;

  try {
    const dates = listDates(watch.start_date, watch.end_date);
    if (dates.length === 0) {
      throw new Error('Invalid date range.');
    }

    for (const date of dates) {
      const offers = await searchFlights(env, watch, date);
      const filtered = offers.filter((offer) => offer.airlineCode.toUpperCase() === watch.airline_code.toUpperCase());
      const best = pickLowest(filtered.length ? filtered : offers);

      if (!best) {
        await insertCollectMessage(env, watch.id, 'warning', `No offer found for ${watch.origin}-${watch.destination} ${date}`);
        continue;
      }

      await insertPrice(env, watch, best);
      inserted += 1;

      const reason = getAlertReason(watch, best);
      if (reason && (await shouldSendAlert(env, watch, best, reason))) {
        const channels = await sendAlert(env, watch, best, reason);
        for (const channel of channels.length ? channels : ['none']) {
          await insertAlert(env, watch, best, reason, channel);
        }
        alerted += 1;
      }
    }

    const message = `Inserted ${inserted} price snapshots. Sent ${alerted} alerts.`;
    await finishCollectLog(env, logId, 'success', message);
    return { watchId: watch.id, watchName: watch.name, status: 'success', message, inserted, alerted };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await finishCollectLog(env, logId, 'error', message);
    return { watchId: watch.id, watchName: watch.name, status: 'error', message, inserted, alerted };
  }
}

function getAlertReason(watch: WatchItem, offer: PriceOffer): string | null {
  if (offer.price <= watch.target_price) {
    return `Price ${offer.currency} ${offer.price} is below target ${watch.currency} ${watch.target_price}`;
  }
  return null;
}

async function shouldSendAlert(env: Env, watch: WatchItem, offer: PriceOffer, reason: string): Promise<boolean> {
  const previous = await env.DB.prepare(`
    SELECT id FROM alert_log
    WHERE watch_id = ?
      AND departure_date = ?
      AND price = ?
      AND reason = ?
      AND sent_at >= datetime('now', '-24 hours')
    LIMIT 1
  `)
    .bind(watch.id, offer.departureDate, offer.price, reason)
    .first();

  return !previous;
}

async function insertPrice(env: Env, watch: WatchItem, offer: PriceOffer): Promise<void> {
  await env.DB.prepare(`
    INSERT INTO price_history (
      watch_id, departure_date, price, currency, airline_code, airline_name,
      flight_number, provider, booking_url, raw_payload
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
    .bind(
      watch.id,
      offer.departureDate,
      offer.price,
      offer.currency,
      offer.airlineCode,
      offer.airlineName || null,
      offer.flightNumber || null,
      offer.provider,
      offer.bookingUrl || null,
      safeStringify(offer.raw || {}),
    )
    .run();
}

async function insertAlert(env: Env, watch: WatchItem, offer: PriceOffer, reason: string, channel: string): Promise<void> {
  await env.DB.prepare(`
    INSERT INTO alert_log (watch_id, departure_date, price, currency, reason, channel)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
    .bind(watch.id, offer.departureDate, offer.price, offer.currency, reason, channel)
    .run();
}

async function createCollectLog(env: Env, watchId: number | null, status: string, message: string): Promise<number> {
  const result = await env.DB.prepare(`
    INSERT INTO collect_log (watch_id, status, message)
    VALUES (?, ?, ?)
  `).bind(watchId, status, message).run();
  return Number(result.meta.last_row_id);
}

async function insertCollectMessage(env: Env, watchId: number | null, status: string, message: string): Promise<void> {
  await env.DB.prepare(`
    INSERT INTO collect_log (watch_id, status, message, finished_at)
    VALUES (?, ?, ?, CURRENT_TIMESTAMP)
  `).bind(watchId, status, message).run();
}

async function finishCollectLog(env: Env, id: number, status: string, message: string): Promise<void> {
  await env.DB.prepare(`
    UPDATE collect_log
    SET status = ?, message = ?, finished_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(status, message, id).run();
}
