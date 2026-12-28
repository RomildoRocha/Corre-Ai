-- Se os amigos veem quando a pessoa corre e as corridas recentes dela. Vazio enquanto ela não respondeu: vale como não.
ALTER TABLE profiles ADD COLUMN share_runs BOOLEAN;

-- Quem está correndo agora. Uma linha por pessoa, sem lugar nem trajeto; some quando a corrida para.
CREATE TABLE live_runs (
  profile_id UUID PRIMARY KEY REFERENCES profiles (id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL,
  seen_at TIMESTAMPTZ NOT NULL
);

-- O começo da corrida identifica a corrida. A chave garante um incentivo por amigo em cada uma.
CREATE TABLE cheers (
  to_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  from_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL,
  delivered BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (to_id, started_at, from_id)
);
