-- Hashtag AI — PostgreSQL sxemi
-- PostGIS mövcud olduqda scripts/setup-db.ts əlavə olaraq geography sütunu və GIST indeksi yaradır.

CREATE TABLE IF NOT EXISTS system_info (key TEXT PRIMARY KEY, value TEXT);

CREATE TABLE regions (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  econ_region TEXT,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL
);

CREATE TABLE sectors (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT
);

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('entrepreneur','customer','admin')),
  account_type TEXT NOT NULL DEFAULT 'individual' CHECK (account_type IN ('individual','legal','customer','supplier','admin')),
  full_name TEXT NOT NULL,
  company_name TEXT,
  voen TEXT,
  legal_form TEXT,
  vat_payer BOOLEAN DEFAULT FALSE,
  legal_address TEXT,
  address TEXT,
  region_id INT REFERENCES regions(id),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  sector TEXT REFERENCES sectors(key),
  signatory TEXT,
  iban TEXT,
  whatsapp TEXT,
  equipment TEXT,
  capacity_daily INT DEFAULT 0,
  monthly_sales NUMERIC(12,2) DEFAULT 0,
  monthly_target NUMERIC(12,2) DEFAULT 0,
  is_self_employed BOOLEAN DEFAULT FALSE,
  beneficiary_no TEXT,
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified','pending','verified','rejected')),
  verification_note TEXT,
  rating_avg NUMERIC(3,2) DEFAULT 0,
  rating_count INT DEFAULT 0,
  on_time_rate NUMERIC(4,3) DEFAULT 0.9,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','premium')),
  plan_until DATE,
  notify_channels TEXT NOT NULL DEFAULT 'app,sms,whatsapp',
  is_blocked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX users_role_sector ON users(role, sector);

CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE otp_codes (
  id SERIAL PRIMARY KEY,
  target TEXT NOT NULL,
  purpose TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN DEFAULT FALSE
);

-- Sintetik VÖEN reyestri (demo inteqrasiya üçün)
CREATE TABLE voen_registry (
  voen TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  taxpayer_type TEXT NOT NULL,
  registered_at DATE,
  status TEXT NOT NULL DEFAULT 'active'
);

CREATE TABLE documents (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INT NOT NULL,
  data TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  owner_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  item_key TEXT,
  category TEXT REFERENCES sectors(key),
  description TEXT,
  unit TEXT NOT NULL DEFAULT 'ədəd',
  price NUMERIC(12,2) NOT NULL,
  wholesale_price NUMERIC(12,2),
  min_order INT DEFAULT 1,
  lead_days INT DEFAULT 3,
  monthly_capacity INT DEFAULT 0,
  delivery TEXT DEFAULT 'Özü aparır',
  image TEXT,
  certificates TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX products_key ON products(item_key);

CREATE TABLE inventory (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  item_key TEXT,
  qty NUMERIC(12,2) NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'kq',
  min_qty NUMERIC(12,2) NOT NULL DEFAULT 0,
  unit_cost NUMERIC(12,2) DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE transactions (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income','expense','debt_given','debt_taken')),
  category TEXT NOT NULL DEFAULT 'Digər',
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  qty NUMERIC(12,2),
  unit TEXT,
  item TEXT,
  item_key TEXT,
  counterparty TEXT,
  description TEXT,
  tx_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE,
  settled BOOLEAN DEFAULT FALSE,
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX tx_user_date ON transactions(user_id, tx_date);

CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  customer_id INT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  category TEXT REFERENCES sectors(key),
  description TEXT,
  budget NUMERIC(12,2),
  deadline DATE NOT NULL,
  delivery_region_id INT REFERENCES regions(id),
  delivery_address TEXT,
  type TEXT NOT NULL DEFAULT 'open' CHECK (type IN ('open','invited','collective','direct')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('draft','open','allocated','contracting','awaiting_payment','in_progress','delivered','completed','cancelled','disputed')),
  min_rating NUMERIC(3,2) DEFAULT 0,
  require_verified BOOLEAN DEFAULT TRUE,
  max_executors INT DEFAULT 5,
  advance_pct INT DEFAULT 0,
  quality_requirements TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE order_items (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT REFERENCES sectors(key),
  item_key TEXT,
  qty INT NOT NULL CHECK (qty > 0),
  unit TEXT NOT NULL DEFAULT 'ədəd',
  target_price NUMERIC(12,2)
);

CREATE TABLE bids (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  order_item_id INT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  entrepreneur_id INT NOT NULL REFERENCES users(id),
  qty INT NOT NULL,
  unit_price NUMERIC(12,2) NOT NULL,
  lead_days INT NOT NULL DEFAULT 5,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','withdrawn')),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (order_item_id, entrepreneur_id)
);

CREATE TABLE allocations (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  order_item_id INT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  entrepreneur_id INT NOT NULL REFERENCES users(id),
  qty INT NOT NULL,
  unit_price NUMERIC(12,2) NOT NULL,
  amount NUMERIC(12,2) NOT NULL,
  distance_km NUMERIC(8,1),
  logistics_cost NUMERIC(12,2) DEFAULT 0,
  score NUMERIC(5,3),
  risk TEXT DEFAULT 'low',
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited','accepted','declined','in_progress','delivered','rework','completed','cancelled')),
  progress INT NOT NULL DEFAULT 0,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX alloc_ent ON allocations(entrepreneur_id, status);

CREATE TABLE contracts (
  id SERIAL PRIMARY KEY,
  number TEXT UNIQUE NOT NULL,
  order_id INT REFERENCES orders(id) ON DELETE CASCADE,
  allocation_id INT REFERENCES allocations(id) ON DELETE CASCADE,
  template TEXT NOT NULL DEFAULT 'supply',
  party_a INT NOT NULL REFERENCES users(id),
  party_b INT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('draft','sent','signed_a','signed_b','signed','cancelled')),
  signed_a_at TIMESTAMPTZ,
  signed_b_at TIMESTAMPTZ,
  hash TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE payments (
  id SERIAL PRIMARY KEY,
  order_id INT REFERENCES orders(id) ON DELETE SET NULL,
  allocation_id INT REFERENCES allocations(id) ON DELETE SET NULL,
  payer_id INT REFERENCES users(id),
  payee_id INT REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('escrow','subscription','payout','refund')),
  amount NUMERIC(12,2) NOT NULL,
  commission NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('pending','held','released','refunded','paid','failed','frozen')),
  provider TEXT NOT NULL DEFAULT 'demo',
  provider_ref TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  released_at TIMESTAMPTZ
);

CREATE TABLE quality_checks (
  id SERIAL PRIMARY KEY,
  allocation_id INT NOT NULL REFERENCES allocations(id) ON DELETE CASCADE,
  inspector_id INT NOT NULL REFERENCES users(id),
  checklist JSONB NOT NULL,
  sample_size INT NOT NULL DEFAULT 0,
  defects INT NOT NULL DEFAULT 0,
  result TEXT NOT NULL CHECK (result IN ('pass','fail')),
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE reviews (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_user INT NOT NULL REFERENCES users(id),
  to_user INT NOT NULL REFERENCES users(id),
  direction TEXT NOT NULL CHECK (direction IN ('customer_to_executor','executor_to_customer')),
  scores JSONB NOT NULL,
  rating NUMERIC(3,2) NOT NULL,
  comment TEXT,
  reply TEXT,
  published BOOLEAN DEFAULT FALSE,
  hidden BOOLEAN DEFAULT FALSE,
  reported BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (order_id, from_user, to_user)
);

CREATE TABLE notifications (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  kind TEXT DEFAULT 'info',
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX notif_user ON notifications(user_id, read);

-- Xarici kanallara (SMS, WhatsApp, e-poçt) göndərilən mesajların jurnalı
CREATE TABLE message_log (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  target TEXT,
  body TEXT NOT NULL,
  provider TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE opportunities (
  id SERIAL PRIMARY KEY,
  region_id INT REFERENCES regions(id),
  sector TEXT REFERENCES sectors(key),
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  source TEXT,
  deadline DATE,
  value_estimate NUMERIC(12,2)
);

CREATE TABLE opportunity_actions (
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  opportunity_id INT REFERENCES opportunities(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  offer_text TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, opportunity_id)
);

CREATE TABLE resource_posts (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('offer','request')),
  sector TEXT REFERENCES sectors(key),
  title TEXT NOT NULL,
  qty INT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'ədəd',
  price NUMERIC(12,2),
  until_date DATE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','matched','closed')),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE resource_deals (
  id SERIAL PRIMARY KEY,
  post_id INT NOT NULL REFERENCES resource_posts(id) ON DELETE CASCADE,
  provider_id INT NOT NULL REFERENCES users(id),
  requester_id INT NOT NULL REFERENCES users(id),
  qty INT NOT NULL,
  price NUMERIC(12,2),
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','accepted','declined','completed')),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE b2b_connections (
  id SERIAL PRIMARY KEY,
  from_user INT NOT NULL REFERENCES users(id),
  to_user INT NOT NULL REFERENCES users(id),
  item_key TEXT,
  kind TEXT NOT NULL,
  saving_estimate NUMERIC(12,2),
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','accepted','declined')),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (from_user, to_user, item_key)
);

CREATE TABLE region_demand (
  region_id INT REFERENCES regions(id),
  sector TEXT REFERENCES sectors(key),
  demand_index INT NOT NULL,
  trend TEXT NOT NULL,
  PRIMARY KEY (region_id, sector)
);

CREATE TABLE twin_scenarios (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  inputs JSONB NOT NULL,
  result JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE ai_messages (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content TEXT NOT NULL,
  meta JSONB,
  feedback TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE contact_requests (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  kind TEXT NOT NULL,
  note TEXT,
  handled BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE audit_log (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id INT,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Məsafə funksiyası (PostGIS olmadıqda Haversine; PostGIS varsa setup skripti ST_Distance ilə əvəz edir)
CREATE OR REPLACE FUNCTION km_between(lat1 DOUBLE PRECISION, lng1 DOUBLE PRECISION, lat2 DOUBLE PRECISION, lng2 DOUBLE PRECISION)
RETURNS DOUBLE PRECISION LANGUAGE sql IMMUTABLE AS $$
  SELECT 6371 * 2 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;
