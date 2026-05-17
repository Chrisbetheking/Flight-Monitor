INSERT INTO watchlist (
  name,
  origin,
  destination,
  start_date,
  end_date,
  airline_code,
  target_price,
  currency,
  adults,
  enabled,
  notes
) SELECT
  'TFU to KUL Sichuan Airlines',
  'TFU',
  'KUL',
  date('now', '+30 day'),
  date('now', '+35 day'),
  '3U',
  1200,
  'CNY',
  1,
  1,
  'Demo watch. Edit or delete it after deployment.'
WHERE NOT EXISTS (SELECT 1 FROM watchlist);
