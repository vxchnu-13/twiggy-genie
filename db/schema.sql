CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  address TEXT, city TEXT, lat DOUBLE PRECISION, lng DOUBLE PRECISION,
  diet TEXT NOT NULL CHECK (diet IN ('veg','nonveg','jain','eggetarian')),
  allergens JSONB NOT NULL DEFAULT '[]',
  budget INT NOT NULL DEFAULT 500 CHECK (budget > 0)
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '45 days'
);
CREATE TABLE IF NOT EXISTS restaurants (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL, cuisine TEXT,
  description TEXT, lat DOUBLE PRECISION, lng DOUBLE PRECISION, rating REAL,
  open_hours JSONB, is_open BOOLEAN NOT NULL, price_band TEXT
);
CREATE TABLE IF NOT EXISTS dishes (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
  name TEXT NOT NULL, veg_type TEXT NOT NULL, jain_friendly BOOLEAN NOT NULL,
  spice_level INT, allergens JSONB NOT NULL DEFAULT '[]',
  price REAL NOT NULL, prep_minutes INT NOT NULL, rating REAL
);
