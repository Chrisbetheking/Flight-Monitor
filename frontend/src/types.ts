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

export interface PriceHistory {
  id: number;
  watch_id: number;
  departure_date: string;
  price: number;
  currency: string;
  airline_code?: string;
  airline_name?: string;
  flight_number?: string;
  provider: string;
  booking_url?: string;
  collected_at: string;
}

export interface CollectLog {
  id: number;
  watch_id?: number | null;
  status: string;
  message: string;
  started_at: string;
  finished_at?: string | null;
}

export interface AlertLog {
  id: number;
  watch_id: number;
  departure_date: string;
  price: number;
  currency: string;
  reason: string;
  channel: string;
  sent_at: string;
  name?: string;
  origin?: string;
  destination?: string;
}

export interface DashboardData {
  counts: {
    total_watches: number;
    enabled_watches: number;
  };
  latest: Array<PriceHistory & { name?: string; origin?: string; destination?: string; target_price?: number }>;
  cheapest: Array<PriceHistory & { name?: string; origin?: string; destination?: string; target_price?: number }>;
  alert_count: number;
}

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}
