import { metricLabel, rank, resultText, standing, type Metric, type Totals } from '../src/lib/compete';
import type { Result } from '../src/lib/medals';
import { SUMS } from './groups';
import type { Query } from './http';
import type { Note } from './push';
import { VALID } from './valid';

const totals = (m: unknown, s: unknown): Totals => ({ distanceM: Number(m ?? 0), durationS: Number(s ?? 0), count: 0 });

const SUM = (key: string) => `
  SELECT sum((run->>'distanceM')::float8) AS m, sum((run->>'durationS')::float8) AS s
  FROM sync_runs WHERE key_hash = ${key} AND NOT deleted
    AND (run->>'startedAt')::timestamptz >= c.starts_at
    AND (run->>'startedAt')::timestamptz < c.starts_at + c.days * interval '24 hours'
    AND (NOT c.gps_only OR ${VALID})`;

/** Tempo para cada um sincronizar o que correu, antes de o resultado virar definitivo. */
const GRACE_MS = 9 * 3600_000;

type Outcome = Pick<Result, 'outcome' | 'place'> & { profile: string; contest: string; rival: string | null; people: number; endedAt: Date };

/**
 * Guarda o resultado das competições que terminaram até `until` e valem medalha.
 * As silenciosas ficam de fora: a outra pessoa nem sabe que compete. Com `who`, só as dessa pessoa.
 */
export async function recordResults(query: Query, until: Date, who: string | null = null): Promise<void> {
  const params = [until.toISOString(), who];
  const [duels, members] = await Promise.all([
    query(
      `SELECT c.id, c.metric, c.creator_id, c.opponent_id, c.starts_at + c.days * interval '24 hours' AS ended_at,
         a.m AS creator_m, a.s AS creator_s, b.m AS opponent_m, b.s AS opponent_s
       FROM competitions c
       JOIN profiles p ON p.id = c.creator_id
       JOIN profiles o ON o.id = c.opponent_id
       LEFT JOIN LATERAL (${SUM('p.key_hash')}) a ON TRUE
       LEFT JOIN LATERAL (${SUM('o.key_hash')}) b ON TRUE
       WHERE c.medals AND NOT c.recorded AND NOT c.silent AND c.status = 'active'
         AND c.starts_at + c.days * interval '24 hours' <= $1::timestamptz
         AND ($2::uuid IS NULL OR $2::uuid IN (c.creator_id, c.opponent_id))`,
      params,
    ),
    query(
      `SELECT g.id, g.metric, g.starts_at + g.days * interval '24 hours' AS ended_at, p.id AS profile_id, t.m, t.s
       FROM group_competitions g
       JOIN group_members m ON m.group_id = g.id AND m.accepted
       JOIN profiles p ON p.id = m.profile_id
       LEFT JOIN LATERAL (${SUMS}) t ON TRUE
       WHERE g.medals AND NOT g.recorded AND g.starts_at + g.days * interval '24 hours' <= $1::timestamptz
         AND ($2::uuid IS NULL OR EXISTS (SELECT 1 FROM group_members w WHERE w.group_id = g.id AND w.profile_id = $2::uuid AND w.accepted))`,
      params,
    ),
  ]);
  if (duels.rows.length === 0 && members.rows.length === 0) return;

  const found: Outcome[] = [];
  for (const r of duels.rows) {
    const creator = totals(r.creator_m, r.creator_s);
    const opponent = totals(r.opponent_m, r.opponent_s);
    const add = (profile: unknown, rival: unknown, me: Totals, them: Totals) => {
      const { leader } = standing(r.metric as Metric, me, them);
      found.push({
        profile: profile as string, contest: r.id as string, rival: rival as string, people: 2, endedAt: new Date(r.ended_at as string),
        outcome: leader === 'tie' ? 'tied' : leader === 'me' ? 'won' : 'lost',
        place: me.distanceM > 0 ? (leader === 'them' ? 2 : 1) : null,
      });
    };
    add(r.creator_id, r.opponent_id, creator, opponent);
    add(r.opponent_id, r.creator_id, opponent, creator);
  }
  const groups = Map.groupBy(members.rows, (r) => r.id as string);
  for (const [contest, rows] of groups) {
    if (rows.length < 2) continue;
    for (const p of rank(rows[0].metric as Metric, rows.map((r) => ({ profile: r.profile_id as string, totals: totals(r.m, r.s) })))) {
      found.push({
        profile: p.profile, contest, rival: null, people: rows.length, endedAt: new Date(rows[0].ended_at as string),
        outcome: p.place === 1 ? 'won' : 'lost', place: p.place,
      });
    }
  }

  // Marca só depois de guardar: se falhar no meio, a próxima tentativa completa.
  for (const o of found) {
    await query(
      `INSERT INTO results (profile_id, contest_id, rival_id, duel, outcome, place, people, ended_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz) ON CONFLICT DO NOTHING`,
      [o.profile, o.contest, o.rival, o.rival !== null, o.outcome, o.place, o.people, o.endedAt.toISOString()],
    );
  }
  await query('UPDATE competitions SET recorded = TRUE WHERE id = ANY($1::uuid[])', [duels.rows.map((r) => r.id)]);
  await query('UPDATE group_competitions SET recorded = TRUE WHERE id = ANY($1::uuid[])', [[...groups.keys()]]);
}

export const recordFinished = (query: Query, now: Date, who: string | null = null) =>
  recordResults(query, new Date(now.getTime() - GRACE_MS), who);

export async function loadResults(me: string, query: Query, now: Date): Promise<Result[]> {
  await recordFinished(query, now, me);
  const { rows } = await query(
    `SELECT contest_id, duel, league, outcome, place, people, ended_at,
       duel AND rival_id IS NOT NULL AND outcome = 'won'
         AND lag(outcome) OVER (PARTITION BY duel, rival_id ORDER BY ended_at, contest_id) = 'lost' AS rematch
     FROM results WHERE profile_id = $1 AND counts ORDER BY ended_at, contest_id`,
    [me],
  );
  return rows.map((r) => ({
    contestId: r.contest_id as string, duel: r.duel as boolean, outcome: r.outcome as Result['outcome'],
    place: r.place === null ? null : Number(r.place), people: Number(r.people),
    endedAt: new Date(r.ended_at as string).toISOString(), rematch: r.rematch === true,
    ...(r.league === true && { league: true }),
  }));
}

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
