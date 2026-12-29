-- Na versão 1.4.0, juntar as corridas em uma conta Google nova deixava o perfil e os amigos na conta antiga.
-- As duas têm corridas com o mesmo número, sorteado em cada gravação: são da mesma pessoa.
-- Fica a conta com o perfil, e os aparelhos da outra passam a abrir ela. Na dúvida entre duas, não mexe.
DO $$
DECLARE pair RECORD;
BEGIN
  FOR pair IN
    SELECT g.key_hash AS newer, min(p.key_hash) AS older
    FROM google_accounts g
    JOIN sync_runs a ON a.key_hash = g.key_hash
    JOIN sync_runs b ON b.id = a.id AND b.key_hash <> a.key_hash
    JOIN profiles p ON p.key_hash = b.key_hash
    WHERE NOT EXISTS (SELECT 1 FROM profiles x WHERE x.key_hash = g.key_hash)
      AND NOT EXISTS (SELECT 1 FROM google_accounts x WHERE x.key_hash = p.key_hash)
    GROUP BY g.key_hash
    HAVING count(DISTINCT p.key_hash) = 1
  LOOP
    CONTINUE WHEN EXISTS (SELECT 1 FROM google_accounts WHERE key_hash = pair.older);
    INSERT INTO sync_runs (key_hash, id, updated_at, deleted, run, track)
      SELECT pair.older, id, updated_at, deleted, run, track FROM sync_runs WHERE key_hash = pair.newer
      ON CONFLICT (key_hash, id) DO UPDATE SET track = COALESCE(sync_runs.track, excluded.track) WHERE NOT sync_runs.deleted;
    UPDATE sync_aliases SET key_hash = pair.older WHERE key_hash = pair.newer;
    INSERT INTO sync_aliases (code_hash, key_hash) VALUES (pair.newer, pair.older) ON CONFLICT DO NOTHING;
    UPDATE google_accounts SET key_hash = pair.older WHERE key_hash = pair.newer;
    DELETE FROM sync_accounts WHERE key_hash = pair.newer;
  END LOOP;
END $$;
