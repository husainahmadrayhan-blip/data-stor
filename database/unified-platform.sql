ALTER TABLE app_users ADD COLUMN IF NOT EXISTS platform_user_id integer;
CREATE UNIQUE INDEX IF NOT EXISTS app_users_platform_user_id_unique ON app_users(platform_user_id) WHERE platform_user_id IS NOT NULL;
ALTER TABLE record_unlocks ALTER COLUMN transaction_id DROP NOT NULL;
ALTER TABLE record_unlocks ADD COLUMN IF NOT EXISTS platform_transaction_id varchar(100);
