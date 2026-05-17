CREATE TABLE IF NOT EXISTS watchlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  airline_code TEXT NOT NULL DEFAULT '3U',
  target_price REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CNY',
  adults INTEGER NOT NULL DEFAULT 1,
  enabled INTEGER NOT NULL DEFAULT 1,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS price_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  watch_id INTEGER NOT NULL,
  departure_date TEXT NOT NULL,
  price REAL NOT NULL,
  currency TEXT NOT NULL,
  airline_code TEXT,
  airline_name TEXT,
  flight_number TEXT,
  provider TEXT NOT NULL,
  booking_url TEXT,
  raw_payload TEXT,
  collected_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (watch_id) REFERENCES watchlist(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS alert_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  watch_id INTEGER NOT NULL,
  departure_date TEXT NOT NULL,
  price REAL NOT NULL,
  currency TEXT NOT NULL,
  reason TEXT NOT NULL,
  channel TEXT NOT NULL,
  sent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (watch_id) REFERENCES watchlist(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS collect_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  watch_id INTEGER,
  status TEXT NOT NULL,
  message TEXT NOT NULL,
  started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TEXT,
  FOREIGN KEY (watch_id) REFERENCES watchlist(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_watchlist_enabled ON watchlist(enabled);
CREATE INDEX IF NOT EXISTS idx_price_history_watch_date ON price_history(watch_id, departure_date, collected_at);
CREATE INDEX IF NOT EXISTS idx_alert_log_watch_date ON alert_log(watch_id, departure_date, sent_at);
CREATE INDEX IF NOT EXISTS idx_collect_log_started ON collect_log(started_at);
