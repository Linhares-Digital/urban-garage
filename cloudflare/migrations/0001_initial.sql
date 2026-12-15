CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  vehicle TEXT NOT NULL,
  service TEXT NOT NULL,
  booking_date TEXT NOT NULL,
  time TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS bookings_one_active_slot
ON bookings (booking_date, time)
WHERE status IN ('pending', 'confirmed');

CREATE INDEX IF NOT EXISTS bookings_date_status
ON bookings (booking_date, status);
