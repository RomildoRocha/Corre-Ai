-- Missões da semana. As semanas são números contados no horário de Brasília (src/lib/weekly.ts).
-- As que dependem de corridas são recalculadas a partir delas; só a dos amigos precisa ser guardada.
ALTER TABLE profiles ADD COLUMN friends_since INTEGER;

CREATE TABLE helped_weeks (
  profile_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  week INTEGER NOT NULL,
  PRIMARY KEY (profile_id, week)
);
