import { weekNumber, type Helping } from '../src/lib/weekly';
import { inBrazil } from './brazil';
import type { Query } from './http';

/** A missão com amigos só aparece para quem tem algum que mostra as corridas; antes disso não haveria como cumprir. */
export async function loadHelping(id: string, query: Query, now: Date): Promise<Helping> {
  const [mine, weeks] = await Promise.all([
    query(
      `SELECT p.friends_since, EXISTS (
         SELECT 1 FROM friendships f JOIN profiles o ON o.id = CASE WHEN f.from_id = p.id THEN f.to_id ELSE f.from_id END
         WHERE f.status = 'accepted' AND (f.from_id = p.id OR f.to_id = p.id) AND o.share_runs
       ) AS any FROM profiles p WHERE p.id = $1`,
      [id],
    ),
    query('SELECT week FROM helped_weeks WHERE profile_id = $1 ORDER BY week', [id]),
  ]);
  const before = (mine.rows[0]?.friends_since as number | null | undefined) ?? null;
  const friendsSince = mine.rows[0]?.any === true ? before ?? weekNumber(inBrazil(now)) : null;
  if (friendsSince !== before) await query('UPDATE profiles SET friends_since = $2 WHERE id = $1', [id, friendsSince]);
  return { friendsSince, helped: weeks.rows.map((r) => r.week as number) };
}

/** Reagiu ou incentivou. Só conta quando a missão desta semana é a dos amigos. */
export async function recordHelp(id: string, query: Query, now: Date): Promise<void> {
  await query(
    `INSERT INTO helped_weeks (profile_id, week) SELECT id, $2 FROM profiles WHERE id = $1 AND friends_since < $2
     ON CONFLICT DO NOTHING`,
    [id, weekNumber(inBrazil(now))],
  );
}
