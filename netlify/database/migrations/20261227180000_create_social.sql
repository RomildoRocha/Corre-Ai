CREATE TABLE profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key_hash TEXT NOT NULL UNIQUE REFERENCES sync_accounts (key_hash) ON DELETE CASCADE,
  handle TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  allow_silent BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE friendships (
  from_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  to_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (from_id, to_id),
  CHECK (from_id <> to_id)
);
-- Um único registro por dupla, não importa quem pediu.
CREATE UNIQUE INDEX friendships_pair ON friendships (LEAST(from_id, to_id), GREATEST(from_id, to_id));
CREATE INDEX friendships_to ON friendships (to_id);

CREATE TABLE competitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  opponent_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  metric TEXT NOT NULL CHECK (metric IN ('distance', 'time', 'pace', 'general')),
  days INTEGER NOT NULL CHECK (days IN (1, 3, 7, 30)),
  silent BOOLEAN NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'active', 'declined')),
  -- Só existe depois que a competição começa.
  starts_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX competitions_creator ON competitions (creator_id);
CREATE INDEX competitions_opponent ON competitions (opponent_id);
