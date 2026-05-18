export interface Env {
  DB: D1Database;
  ADMIN_TOKEN: string;
  NTFY_TOPIC?: string;

  FLIGHT_PROVIDER?: string;
  DEFAULT_CURRENCY?: string;
  ALLOWED_ORIGIN?: string;
  NOTIFY_CHANNEL?: string;

  // Amadeus provider, kept as a fallback option.
  AMADEUS_ENV?: string;
  AMADEUS_CLIENT_ID?: string;
  AMADEUS_CLIENT_SECRET?: string;

  // SerpApi Google Flights provider.
  SERPAPI_KEY?: string;
  SERPAPI_ENDPOINT?: string;
  SERPAPI_GL?: string;
  SERPAPI_HL?: string;
  SERPAPI_DEEP_SEARCH?: string;
}

export interface WatchItem {
  id: number;
  name: string;
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  airline_code: string;
  target_price: number;
  currency: string;
  adults: number;
  enabled: number;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface WatchInput {
  name: string;
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  airline_code: string;
  target_price: number;
  currency: string;
  adults: number;
  enabled: number;
  notes?: string | null;
}

export interface PriceOffer {
  departureDate: string;
  price: number;
  currency: string;
  airlineCode: string;
  airlineName?: string;
  flightNumber?: string;
  bookingUrl?: string;
  provider: string;
  raw?: unknown;
}

export interface CollectResult {
  watchId: number;
  watchName: string;
  status: 'success' | 'warning' | 'error';
  message: string;
  inserted: number;
  alerted: number;
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}
