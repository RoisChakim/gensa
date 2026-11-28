-- Penyimpanan rate limit di PostgreSQL agar persisten antar restart
-- dan konsisten pada deployment multi-instans / serverless.
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY CHECK (btrim(key) <> ''),
  count INTEGER NOT NULL CHECK (count >= 0),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS rate_limits_expires_at_idx
  ON rate_limits (expires_at);
