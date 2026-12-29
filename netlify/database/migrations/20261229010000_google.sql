-- Outros códigos que abrem a mesma conta. Quem entra com o Google em um aparelho novo recebe um só dele,
-- porque o código original não é guardado em lugar nenhum.
CREATE TABLE sync_aliases (
  code_hash TEXT PRIMARY KEY,
  key_hash TEXT NOT NULL REFERENCES sync_accounts (key_hash) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sync_aliases_account ON sync_aliases (key_hash);

-- O número que identifica a conta Google para este app. Sem e-mail nem nome.
CREATE TABLE google_accounts (
  sub TEXT PRIMARY KEY,
  key_hash TEXT NOT NULL UNIQUE REFERENCES sync_accounts (key_hash) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
