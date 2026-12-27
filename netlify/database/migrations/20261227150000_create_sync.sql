CREATE TABLE sync_accounts (
  key_hash TEXT PRIMARY KEY,
  goal_m INTEGER,
  goal_at BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sync_runs (
  key_hash TEXT NOT NULL REFERENCES sync_accounts (key_hash) ON DELETE CASCADE,
  id TEXT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted BOOLEAN NOT NULL,
  run JSONB,
  track JSONB,
  PRIMARY KEY (key_hash, id)
);
