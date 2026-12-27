-- O link de convite leva um código, porque quem abre vira amigo na hora. Só o @ seria fácil de adivinhar.
ALTER TABLE profiles
  ADD COLUMN invite_code TEXT NOT NULL UNIQUE DEFAULT substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);

-- Quem criou o perfil pelo convite de quem. Cada pessoa conta para um convite só.
CREATE TABLE invites (
  invited_id UUID PRIMARY KEY REFERENCES profiles (id) ON DELETE CASCADE,
  inviter_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (invited_id <> inviter_id)
);
CREATE INDEX invites_inviter ON invites (inviter_id);
