-- Os padrões mantêm o que já valia: só é achado quem tem o @ digitado por inteiro.
ALTER TABLE profiles
  ADD COLUMN visibility TEXT NOT NULL DEFAULT 'handle' CHECK (visibility IN ('public', 'handle', 'private')),
  ADD COLUMN city TEXT NOT NULL DEFAULT '',
  ADD COLUMN state TEXT NOT NULL DEFAULT '',
  ADD COLUMN place_visibility TEXT NOT NULL DEFAULT 'friends' CHECK (place_visibility IN ('everyone', 'friends'));
