import type { Env, PriceOffer, WatchItem } from '../types';
import { searchMockFlights } from './mock';
import { searchAmadeusFlights } from './amadeus';
import { searchSerpApiFlights } from './serpapi';

export async function searchFlights(env: Env, watch: WatchItem, departureDate: string): Promise<PriceOffer[]> {
  const provider = (env.FLIGHT_PROVIDER || 'mock').toLowerCase();

  if (provider === 'serpapi' || provider === 'google_flights') {
    return searchSerpApiFlights(env, watch, departureDate);
  }

  if (provider === 'amadeus') {
    return searchAmadeusFlights(env, watch, departureDate);
  }

  return searchMockFlights(env, watch, departureDate);
}
