-- Elite dada por quem administra, com data para acabar. Quem chega ao Pelotão II não depende dela.
ALTER TABLE profiles ADD COLUMN elite_until TIMESTAMPTZ;

-- A página de apoio: a chave Pix, as metas e o total arrecadado. Só existe uma linha.
CREATE TABLE support (
  id BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
  page JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
