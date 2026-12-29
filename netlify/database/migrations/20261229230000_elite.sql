-- Quem trouxe 10 pessoas que já correram. Fica guardado, como o XP, para as listas não refazerem a conta de cada pessoa.
ALTER TABLE profiles ADD COLUMN elite BOOLEAN NOT NULL DEFAULT false;
