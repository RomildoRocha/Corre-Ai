-- A foto de perfil, já pequena e quadrada. O id é sorteado e faz parte do endereço dela.
CREATE TABLE profile_photos (
  profile_id UUID PRIMARY KEY REFERENCES profiles (id) ON DELETE CASCADE,
  id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  image BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE profiles ADD COLUMN photo_visibility TEXT NOT NULL DEFAULT 'friends' CHECK (photo_visibility IN ('everyone', 'friends'));

ALTER TABLE reports DROP CONSTRAINT reports_reason_check;
ALTER TABLE reports ADD CONSTRAINT reports_reason_check CHECK (reason IN ('name', 'photo', 'impersonation', 'harassment', 'cheating', 'other'));
