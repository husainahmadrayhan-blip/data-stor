ALTER TABLE app_users
  ADD COLUMN IF NOT EXISTS account_status VARCHAR(20) NOT NULL DEFAULT 'pending';

UPDATE app_users
SET account_status = CASE WHEN approved THEN 'approved' ELSE 'pending' END
WHERE account_status = 'pending';

CREATE TABLE IF NOT EXISTS wallets (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES app_users(id) ON DELETE CASCADE,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id BIGSERIAL PRIMARY KEY,
  wallet_id INTEGER NOT NULL REFERENCES wallets(id),
  type VARCHAR(10) NOT NULL CHECK (type IN ('CREDIT', 'DEBIT')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  balance_before INTEGER NOT NULL CHECK (balance_before >= 0),
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  reason VARCHAR(300) NOT NULL,
  reference_id VARCHAR(100),
  idempotency_key VARCHAR(100) UNIQUE,
  created_by_admin_id INTEGER REFERENCES app_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS wallet_transactions_wallet_created_idx
  ON wallet_transactions(wallet_id, created_at DESC);

CREATE TABLE IF NOT EXISTS record_unlocks (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  record_id BIGINT NOT NULL REFERENCES birth_records(id) ON DELETE RESTRICT,
  transaction_id BIGINT NOT NULL UNIQUE REFERENCES wallet_transactions(id),
  price INTEGER NOT NULL CHECK (price > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT record_unlocks_user_record_unique UNIQUE (user_id, record_id)
);

CREATE INDEX IF NOT EXISTS record_unlocks_user_created_idx
  ON record_unlocks(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS wallet_action_limits (
  action VARCHAR(30) NOT NULL,
  user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  CONSTRAINT wallet_action_limits_action_user_unique UNIQUE (action, user_id)
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  admin_id INTEGER NOT NULL REFERENCES app_users(id),
  target_user_id INTEGER NOT NULL REFERENCES app_users(id),
  action VARCHAR(30) NOT NULL,
  old_status VARCHAR(20) NOT NULL,
  new_status VARCHAR(20) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_target_created_idx
  ON admin_audit_logs(target_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS payment_requests (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  payment_number VARCHAR(20) NOT NULL DEFAULT '01747697869',
  sender_number VARCHAR(20) NOT NULL,
  trx_id VARCHAR(100) NOT NULL UNIQUE,
  amount INTEGER NOT NULL CHECK (amount > 0 AND amount <= 100000),
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  admin_note VARCHAR(300),
  reviewed_by_admin_id INTEGER REFERENCES app_users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS payment_requests_user_created_idx
  ON payment_requests(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS payment_requests_status_created_idx
  ON payment_requests(status, created_at DESC);
