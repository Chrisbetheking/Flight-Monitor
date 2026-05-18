import type { Env, PriceOffer, WatchItem } from '../types';
import { makeSichuanSearchUrl, safeStringify } from '../utils';

interface SerpApiAirport {
  name?: string;
  id?: string;
  time?: string;
}

interface SerpApiFlightLeg {
  departure_airport?: SerpApiAirport;
  arrival_airport?: SerpApiAirport;
  airline?: string;
  flight_number?: string;
  airplane?: string;
  duration?: number;
  travel_class?: string;
  legroom?: string;
  extensions?: string[];
}

interface SerpApiFlightGroup {
  flights?: SerpApiFlightLeg[];
  price?: number | string;
  total_duration?: number;
  type?: string;
  airline_logo?: string;
  booking_token?: string;
  departure_token?: string;
  extensions?: string[];
}

interface SerpApiErrorBlock {
  code?: string;
  message?: string;
}

interface SerpApiResponse {
  error?: string;
  search_metadata?: {
    status?: string;
    google_flights_url?: string;
  };
  search_parameters?: Record<string, unknown>;
  best_flights?: SerpApiFlightGroup[];
  other_flights?: SerpApiFlightGroup[];
  price_insights?: unknown;
  errors?: SerpApiErrorBlock[];
}

function normalizeCode(value: string | undefined | null): string {
  return (value || '').trim().toUpperCase();
}

function normalizePrice(value: number | string | undefined): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/[^0-9.]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function airlineCodeFromFlightNumber(flightNumber?: string): string | null {
  if (!flightNumber) return null;
  const compact = flightNumber.replace(/\s+/g, '').toUpperCase();
  const match = compact.match(/^([A-Z0-9]{2})\d+/);
  return match?.[1] || null;
}

function normalizeFlightNumber(value?: string): string | undefined {
  if (!value) return undefined;
  return value.replace(/\s+/g, '').toUpperCase();
}

function makeGoogleFlightsUrl(watch: WatchItem, departureDate: string): string {
  // SerpApi returns search_metadata.google_flights_url for some responses, but keeping
  // a deterministic fallback makes history rows useful even when Google omits it.
  const params = new URLSearchParams({
    q: `Google Flights ${watch.origin} to ${watch.destination} ${departureDate}`,
  });
  return `https://www.google.com/search?${params.toString()}`;
}

function firstMatchingLeg(group: SerpApiFlightGroup, requestedAirline: string): SerpApiFlightLeg | undefined {
  const legs = group.flights || [];
  if (!requestedAirline) return legs[0];

  return (
    legs.find((leg) => airlineCodeFromFlightNumber(leg.flight_number) === requestedAirline) ||
    legs.find((leg) => normalizeFlightNumber(leg.flight_number)?.startsWith(requestedAirline)) ||
    legs[0]
  );
}

function groupMatchesAirline(group: SerpApiFlightGroup, requestedAirline: string): boolean {
  if (!requestedAirline) return true;
  const legs = group.flights || [];
  return legs.some((leg) => {
    const code = airlineCodeFromFlightNumber(leg.flight_number);
    return code === requestedAirline || normalizeFlightNumber(leg.flight_number)?.startsWith(requestedAirline);
  });
}

function buildQuery(env: Env, watch: WatchItem, departureDate: string): URLSearchParams {
  if (!env.SERPAPI_KEY) {
    throw new Error('SERPAPI_KEY is required for serpapi provider. Add it as a Cloudflare Worker Secret.');
  }

  const requestedAirline = normalizeCode(watch.airline_code || '3U');
  const currency = normalizeCode(watch.currency || env.DEFAULT_CURRENCY || 'CNY') || 'CNY';

  const params = new URLSearchParams({
    engine: 'google_flights',
    api_key: env.SERPAPI_KEY,
    departure_id: normalizeCode(watch.origin),
    arrival_id: normalizeCode(watch.destination),
    outbound_date: departureDate,
    type: '2', // one-way
    travel_class: '1', // economy
    adults: String(watch.adults || 1),
    currency,
    hl: env.SERPAPI_HL || 'en',
    gl: env.SERPAPI_GL || 'us',
  });

  if (requestedAirline) {
    params.set('include_airlines', requestedAirline);
  }

  if ((env.SERPAPI_DEEP_SEARCH || '').toLowerCase() === 'true') {
    params.set('deep_search', 'true');
  }

  return params;
}

export async function searchSerpApiFlights(env: Env, watch: WatchItem, departureDate: string): Promise<PriceOffer[]> {
  const endpoint = env.SERPAPI_ENDPOINT || 'https://serpapi.com/search.json';
  const params = buildQuery(env, watch, departureDate);
  const requestedAirline = normalizeCode(watch.airline_code || '3U');
  const currency = normalizeCode(watch.currency || env.DEFAULT_CURRENCY || 'CNY') || 'CNY';

  const response = await fetch(`${endpoint}?${params.toString()}`, {
    headers: {
      accept: 'application/json',
    },
  });

  const text = await response.text();
  let payload: SerpApiResponse;
  try {
    payload = JSON.parse(text) as SerpApiResponse;
  } catch {
    throw new Error(`SerpApi returned non-JSON response: ${response.status} ${text.slice(0, 300)}`);
  }

  if (!response.ok) {
    throw new Error(`SerpApi request failed: ${response.status} ${safeStringify(payload).slice(0, 500)}`);
  }

  if (payload.error) {
    throw new Error(`SerpApi error: ${payload.error}`);
  }

  if (payload.errors?.length) {
    throw new Error(`SerpApi errors: ${payload.errors.map((e) => e.message || e.code).filter(Boolean).join('; ')}`);
  }

  const groups = [...(payload.best_flights || []), ...(payload.other_flights || [])];
  const bookingUrl = payload.search_metadata?.google_flights_url || makeGoogleFlightsUrl(watch, departureDate) || makeSichuanSearchUrl(watch.origin, watch.destination, departureDate);

  return groups
    .filter((group) => groupMatchesAirline(group, requestedAirline))
    .map((group): PriceOffer | null => {
      const price = normalizePrice(group.price);
      if (price === null) return null;

      const leg = firstMatchingLeg(group, requestedAirline);
      const legAirlineCode = airlineCodeFromFlightNumber(leg?.flight_number) || requestedAirline;
      const flightNumber = normalizeFlightNumber(leg?.flight_number);

      return {
        departureDate,
        price,
        currency,
        airlineCode: legAirlineCode || requestedAirline || '3U',
        airlineName: leg?.airline || (requestedAirline === '3U' ? 'Sichuan Airlines' : `Airline ${requestedAirline}`),
        flightNumber,
        provider: 'serpapi',
        bookingUrl,
        raw: JSON.parse(safeStringify({
          search_metadata: payload.search_metadata,
          search_parameters: payload.search_parameters,
          price_insights: payload.price_insights,
          offer: group,
        })),
      };
    })
    .filter((offer): offer is PriceOffer => Boolean(offer));
}
