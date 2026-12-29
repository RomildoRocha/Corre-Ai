-- Elite dada por quem administra, com data para acabar. Quem chega ao Pelotão II não depende dela.
ALTER TABLE profiles ADD COLUMN elite_until TIMESTAMPTZ;

-- A página de apoio: a chave Pix e as metas. Só existe uma linha.
CREATE TABLE support (
  id BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
  page JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cada Pix recebido, com a meta que ele ajudou a pagar. Fica preso a ela: o que sobra não passa para a seguinte.
CREATE TABLE support_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal TEXT,
  cents INTEGER NOT NULL CHECK (cents > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
