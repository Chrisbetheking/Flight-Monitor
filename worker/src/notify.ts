import type { Env, PriceOffer, WatchItem } from './types';

export async function sendAlert(env: Env, watch: WatchItem, offer: PriceOffer, reason: string): Promise<string[]> {
  const channel = (env.NOTIFY_CHANNEL || 'ntfy').toLowerCase();
  if (channel === 'none') return [];

  const sent: string[] = [];
  if (channel.includes('ntfy')) {
    await sendNtfy(env, watch, offer, reason);
    sent.push('ntfy');
  }
  return sent;
}

async function sendNtfy(env: Env, watch: WatchItem, offer: PriceOffer, reason: string): Promise<void> {
  if (!env.NTFY_TOPIC) {
    console.log('NTFY_TOPIC is not configured. Skip notification.');
    return;
  }

  const title = `Flight Alert: ${watch.origin} → ${watch.destination}`;
  const lines = [
    `Reason: ${reason}`,
    `Route: ${watch.origin} → ${watch.destination}`,
    `Date: ${offer.departureDate}`,
    `Airline: ${offer.airlineName || offer.airlineCode}${offer.flightNumber ? ` (${offer.flightNumber})` : ''}`,
    `Current price: ${offer.currency} ${offer.price}`,
    `Target price: ${watch.currency} ${watch.target_price}`,
    `Provider: ${offer.provider}`,
    offer.bookingUrl ? `Link: ${offer.bookingUrl}` : '',
  ].filter(Boolean);

  const response = await fetch(`https://ntfy.sh/${encodeURIComponent(env.NTFY_TOPIC)}`, {
    method: 'POST',
    headers: {
      Title: title,
      Priority: 'high',
      Tags: 'airplane,moneybag',
    },
    body: lines.join('\n'),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`ntfy failed: ${response.status} ${text.slice(0, 200)}`);
  }
}
