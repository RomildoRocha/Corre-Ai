CREATE TABLE group_competitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  metric TEXT NOT NULL CHECK (metric IN ('distance', 'time', 'pace', 'general')),
  days INTEGER NOT NULL CHECK (days IN (1, 3, 7, 30)),
  gps_only BOOLEAN NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  result_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX group_competitions_creator ON group_competitions (creator_id);

CREATE TABLE group_members (
  group_id UUID NOT NULL REFERENCES group_competitions (id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  accepted BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (group_id, profile_id)
);
CREATE INDEX group_members_profile ON group_members (profile_id);
