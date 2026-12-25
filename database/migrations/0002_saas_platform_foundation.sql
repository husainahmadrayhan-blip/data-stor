-- Additive SaaS foundation. Does not alter BRN records, search, or the existing wallet.
CREATE TABLE IF NOT EXISTS saas_services (
  id SERIAL PRIMARY KEY,
  service_key VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS saas_packages (
  id SERIAL PRIMARY KEY,
  service_id INTEGER NOT NULL REFERENCES saas_services(id) ON DELETE RESTRICT,
  name VARCHAR(100) NOT NULL,
  price INTEGER NOT NULL CHECK (price > 0),
  duration_days INTEGER NOT NULL CHECK (duration_days > 0),
  quota_limit INTEGER NOT NULL CHECK (quota_limit > 0),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT saas_packages_service_name_unique UNIQUE (service_id, name)
);

CREATE TABLE IF NOT EXISTS saas_subscriptions (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  service_id INTEGER NOT NULL REFERENCES saas_services(id) ON DELETE RESTRICT,
  package_id INTEGER NOT NULL REFERENCES saas_packages(id) ON DELETE RESTRICT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'expired', 'rejected', 'cancelled')),
  quota_limit INTEGER NOT NULL CHECK (quota_limit > 0),
  usage_count INTEGER NOT NULL DEFAULT 0 CHECK (usage_count >= 0 AND usage_count <= quota_limit),
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  approved_by_admin_id INTEGER REFERENCES app_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS saas_subscriptions_user_service_idx
  ON saas_subscriptions(user_id, service_id, created_at DESC);

CREATE TABLE IF NOT EXISTS saas_payment_requests (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  service_id INTEGER NOT NULL REFERENCES saas_services(id) ON DELETE RESTRICT,
  package_id INTEGER NOT NULL REFERENCES saas_packages(id) ON DELETE RESTRICT,
  subscription_id BIGINT NOT NULL REFERENCES saas_subscriptions(id) ON DELETE RESTRICT,
  sender_number VARCHAR(20) NOT NULL,
  trx_id VARCHAR(100) NOT NULL UNIQUE,
  amount INTEGER NOT NULL CHECK (amount > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'verified', 'rejected')),
  admin_note VARCHAR(300),
  reviewed_by_admin_id INTEGER REFERENCES app_users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS saas_payment_requests_user_created_idx
  ON saas_payment_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS saas_payment_requests_status_created_idx
  ON saas_payment_requests(status, created_at DESC);

CREATE TABLE IF NOT EXISTS saas_usage_events (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  service_id INTEGER NOT NULL REFERENCES saas_services(id) ON DELETE RESTRICT,
  subscription_id BIGINT NOT NULL REFERENCES saas_subscriptions(id) ON DELETE RESTRICT,
  units INTEGER NOT NULL DEFAULT 1 CHECK (units > 0),
  request_key VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS saas_usage_events_user_service_created_idx
  ON saas_usage_events(user_id, service_id, created_at DESC);

INSERT INTO saas_services (service_key, name, description) VALUES
  ('v59', 'V59 React Parser', 'V59 React Parser service access'),
  ('make', 'Make Server', 'Make Server service access'),
  ('whatsapp_bot', 'WhatsApp Bot', 'WhatsApp Bot service access')
ON CONFLICT (service_key) DO NOTHING;
