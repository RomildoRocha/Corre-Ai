-- A liga: ciclos de 4 semanas com as mesmas pessoas, e Série A e B a partir do segundo.
CREATE TABLE leagues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID REFERENCES profiles (id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  size INTEGER NOT NULL CHECK (size IN (6, 8, 10)),
  -- O mês em andamento ou, sem starts_at, o próximo a começar.
  cycle INTEGER NOT NULL DEFAULT 1,
  starts_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX leagues_creator ON leagues (creator_id);

CREATE TABLE league_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID NOT NULL REFERENCES leagues (id) ON DELETE CASCADE,
  -- Vazio para quem saiu no meio do mês ou apagou a conta: a linha fica na tabela, sem nada que diga quem era.
  profile_id UUID REFERENCES profiles (id) ON DELETE SET NULL,
  accepted BOOLEAN NOT NULL DEFAULT FALSE,
  -- O lugar de cada um. Dois convidados que aceitam ao mesmo tempo não ficam com a mesma vaga.
  slot INTEGER,
  series INTEGER NOT NULL DEFAULT 0 CHECK (series IN (0, 1, 2)),
  from_cycle INTEGER NOT NULL DEFAULT 1,
  leaving BOOLEAN NOT NULL DEFAULT FALSE,
  muted BOOLEAN NOT NULL DEFAULT FALSE,
  -- Como a pessoa saiu, e as somas de cada semana até ali.
  gone TEXT CHECK (gone IN ('left', 'deleted')),
  frozen JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (league_id, profile_id),
  UNIQUE (league_id, slot)
);
CREATE INDEX league_members_profile ON league_members (profile_id);

-- A tabela final de cada mês. Os nomes não ficam aqui: vêm do perfil, e somem com ele.
CREATE TABLE league_results (
  league_id UUID NOT NULL REFERENCES leagues (id) ON DELETE CASCADE,
  cycle INTEGER NOT NULL,
  rows JSONB NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (league_id, cycle)
);

-- Vencer um mês da liga vale a medalha dela, e não a dos grupos.
ALTER TABLE results ADD COLUMN league BOOLEAN NOT NULL DEFAULT FALSE;

-- O que as pessoas acham da liga enquanto ela está em teste.
CREATE TABLE opinions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX opinions_profile ON opinions (profile_id);
