-- Uma reação por amigo em cada corrida. Vazia quando a pessoa tirou: a linha fica para o aviso não se repetir.
CREATE TABLE run_reactions (
  owner_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  run_id TEXT NOT NULL,
  from_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  kind TEXT CHECK (kind IN ('clap', 'fire', 'strong')),
  PRIMARY KEY (owner_id, run_id, from_id)
);
