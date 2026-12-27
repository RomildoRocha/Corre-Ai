CREATE TABLE blocks (
  blocker_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id)
);
CREATE INDEX blocks_blocked ON blocks (blocked_id);

CREATE TABLE reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  reported_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  -- Como a pessoa se chamava na hora: ela pode trocar o nome depois.
  reported_name TEXT NOT NULL,
  reported_handle TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('name', 'impersonation', 'harassment', 'cheating', 'other')),
  details TEXT NOT NULL,
  closed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (reporter_id, reported_id)
);

ALTER TABLE profiles ADD COLUMN suspended BOOLEAN NOT NULL DEFAULT FALSE;
