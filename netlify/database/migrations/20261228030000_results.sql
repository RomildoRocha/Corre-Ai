-- O resultado final de cada pessoa, para as medalhas. Continua aqui mesmo que a competição seja apagada.
CREATE TABLE results (
  profile_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  contest_id UUID NOT NULL,
  -- Só nas competições entre duas pessoas.
  rival_id UUID REFERENCES profiles (id) ON DELETE SET NULL,
  duel BOOLEAN NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('won', 'tied', 'lost')),
  -- Vazio para quem não pontuou.
  place INTEGER,
  people INTEGER NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (profile_id, contest_id)
);

-- As competições que já existiam valem medalha. A partir de agora, só as que contam apenas corridas com GPS.
ALTER TABLE competitions ADD COLUMN medals BOOLEAN NOT NULL DEFAULT TRUE, ADD COLUMN recorded BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE competitions ALTER COLUMN medals SET DEFAULT FALSE;
ALTER TABLE group_competitions ADD COLUMN medals BOOLEAN NOT NULL DEFAULT TRUE, ADD COLUMN recorded BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE group_competitions ALTER COLUMN medals SET DEFAULT FALSE;
