import type { Env, PriceOffer, WatchItem } from '../types';
import { makeSichuanSearchUrl, safeStringify } from '../utils';

interface AmadeusTokenResponse {
  access_token: string;
  expires_in: number;
}

interface AmadeusOffer {
  id?: string;
  price?: { total?: string; currency?: string };
  validatingAirlineCodes?: string[];
  itineraries?: Array<{
    segments?: Array<{
      carrierCode?: string;
      number?: string;
    }>;
  }>;
}

let cachedToken: { token: string; expiresAt: number } | null = null;

function baseUrl(env: Env): string {
  return env.AMADEUS_ENV === 'production'
    ? 'https://api.amadeus.com'
    : 'https://test.api.amadeus.com';
}

async function getToken(env: Env): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }

  if (!env.AMADEUS_CLIENT_ID || !env.AMADEUS_CLIENT_SECRET) {
    throw new Error('AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET are required for amadeus provider.');
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: env.AMADEUS_CLIENT_ID,
    client_secret: env.AMADEUS_CLIENT_SECRET,
  });

  const response = await fetch(`${baseUrl(env)}/v1/security/oauth2/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Amadeus token request failed: ${response.status} ${text.slice(0, 300)}`);
  }

  const data = (await response.json()) as AmadeusTokenResponse;
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + Math.max(60, data.expires_in - 60) * 1000,
  };
  return cachedToken.token;
}

export async function searchAmadeusFlights(env: Env, watch: WatchItem, departureDate: string): Promise<PriceOffer[]> {
  const token = await getToken(env);
  const params = new URLSearchParams({
    originLocationCode: watch.origin,
    destinationLocationCode: watch.destination,
    departureDate,
    adults: String(watch.adults || 1),
    currencyCode: watch.currency || env.DEFAULT_CURRENCY || 'CNY',
    includedAirlineCodes: watch.airline_code || '3U',
    max: '20',
  });

  const response = await fetch(`${baseUrl(env)}/v2/shopping/flight-offers?${params.toString()}`, {
    headers: { authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Amadeus flight search failed: ${response.status} ${text.slice(0, 500)}`);
  }

  const payload = (await response.json()) as { data?: AmadeusOffer[] };
  const airline = watch.airline_code.toUpperCase();
  const offers = payload.data || [];

  return offers
    .map((offer): PriceOffer | null => {
      const validating = offer.validatingAirlineCodes || [];
      const firstSegment = offer.itineraries?.[0]?.segments?.[0];
      const segmentCarrier = firstSegment?.carrierCode;
      const matchesAirline = validating.includes(airline) || segmentCarrier === airline;
      if (!matchesAirline) return null;

      const price = Number(offer.price?.total);
      if (!Number.isFinite(price)) return null;

      return {
        departureDate,
        price,
        currency: offer.price?.currency || watch.currency || 'CNY',
        airlineCode: segmentCarrier || validating[0] || airline,
        airlineName: airline === '3U' ? 'Sichuan Airlines' : `Airline ${airline}`,
        flightNumber: firstSegment?.number ? `${segmentCarrier || airline}${firstSegment.number}` : undefined,
        provider: 'amadeus',
        bookingUrl: makeSichuanSearchUrl(watch.origin, watch.destination, departureDate),
        raw: JSON.parse(safeStringify(offer)),
      };
    })
    .filter((offer): offer is PriceOffer => Boolean(offer));
}
