-- Feature 16: one-time password reset links for employee and admin accounts.
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id TEXT PRIMARY KEY,
  account_type TEXT NOT NULL CHECK (account_type IN ('employee', 'admin')),
  account_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_password_reset_account
  ON password_reset_tokens (account_type, account_id);

CREATE INDEX IF NOT EXISTS idx_password_reset_expiry
  ON password_reset_tokens (expires_at);
