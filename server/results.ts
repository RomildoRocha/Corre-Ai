import { metricLabel, resultText, type Metric, type Totals } from '../src/lib/compete';
import type { Query } from './http';
import type { Note } from './push';

const totals = (m: unknown, s: unknown): Totals => ({ distanceM: Number(m ?? 0), durationS: Number(s ?? 0), count: 0 });

const SUM = (key: string) => `
  SELECT sum((run->>'distanceM')::float8) AS m, sum((run->>'durationS')::float8) AS s
  FROM sync_runs WHERE key_hash = ${key} AND NOT deleted
    AND (run->>'startedAt')::timestamptz >= c.starts_at
    AND (run->>'startedAt')::timestamptz < c.starts_at + c.days * interval '24 hours'
    AND (NOT c.gps_only OR run->>'source' = 'gps')`;

/** Avisos das competições que terminaram desde a última vez. Cada uma avisa uma vez só. */
export async function finishedNotes(query: Query, now: Date): Promise<Note[]> {
  const { rows } = await query(
    `WITH c AS (
       UPDATE competitions SET result_sent = TRUE
       WHERE status = 'active' AND NOT result_sent AND starts_at + days * interval '24 hours' <= $1::timestamptz
       RETURNING *
     )
     SELECT c.id, c.metric, c.silent, c.creator_id, c.opponent_id, p.name AS creator, o.name AS opponent,
       a.m AS creator_m, a.s AS creator_s, b.m AS opponent_m, b.s AS opponent_s
     FROM c
     JOIN profiles p ON p.id = c.creator_id
     JOIN profiles o ON o.id = c.opponent_id
     LEFT JOIN LATERAL (${SUM('p.key_hash')}) a ON TRUE
     LEFT JOIN LATERAL (${SUM('o.key_hash')}) b ON TRUE`,
    [now.toISOString()],
  );
  return rows.flatMap((r) => {
    const metric = r.metric as Metric;
    const creator = totals(r.creator_m, r.creator_s);
    const opponent = totals(r.opponent_m, r.opponent_s);
    const note = (to: unknown, rival: unknown, me: Totals, them: Totals): Note => ({
      to: to as string,
      title: resultText({ metric, status: 'finished', me, them, opponent: { name: rival as string } }),
      body: `Fim da competição de ${metricLabel({ metric }).toLowerCase()} com ${rival}.`,
      url: `/competicao/${r.id}`,
      tag: `competicao-${r.id}`,
    });
    const notes = [note(r.creator_id, r.opponent, creator, opponent)];
    // A silenciosa continua em segredo depois que acaba.
    if (!r.silent) notes.push(note(r.opponent_id, r.creator, opponent, creator));
    return notes;
  });
}
