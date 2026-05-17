import type { Env, PriceOffer, WatchItem } from '../types';
import { makeSichuanSearchUrl } from '../utils';

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export async function searchMockFlights(env: Env, watch: WatchItem, departureDate: string): Promise<PriceOffer[]> {
  const key = `${watch.origin}-${watch.destination}-${departureDate}-${watch.airline_code}-${new Date().toISOString().slice(0, 13)}`;
  const n = hash(key);

  const base = 820 + (n % 880);
  const seasonal = departureDate.endsWith('-01') || departureDate.endsWith('-15') ? 140 : 0;
  const price = Math.max(399, Math.round((base + seasonal) / 10) * 10);
  const secondPrice = price + 120 + (n % 180);

  return [
    {
      departureDate,
      price,
      currency: watch.currency || env.DEFAULT_CURRENCY || 'CNY',
      airlineCode: watch.airline_code || '3U',
      airlineName: watch.airline_code === '3U' ? 'Sichuan Airlines' : `Airline ${watch.airline_code}`,
      flightNumber: `${watch.airline_code || '3U'}${1000 + (n % 8000)}`,
      provider: 'mock',
      bookingUrl: makeSichuanSearchUrl(watch.origin, watch.destination, departureDate),
      raw: { demo: true, generatedFrom: key },
    },
    {
      departureDate,
      price: secondPrice,
      currency: watch.currency || env.DEFAULT_CURRENCY || 'CNY',
      airlineCode: watch.airline_code || '3U',
      airlineName: watch.airline_code === '3U' ? 'Sichuan Airlines' : `Airline ${watch.airline_code}`,
      flightNumber: `${watch.airline_code || '3U'}${1000 + ((n + 331) % 8000)}`,
      provider: 'mock',
      bookingUrl: makeSichuanSearchUrl(watch.origin, watch.destination, departureDate),
      raw: { demo: true, generatedFrom: key, alternative: true },
    },
  ];
}
