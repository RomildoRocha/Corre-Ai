import { REACTIONS, type FeedRun, type LiveReply, type Reaction, type Social } from '../src/lib/compete';
import { formatKm } from '../src/lib/format';
import { Refused, type Query } from './http';
import { PHOTO } from './photo';
import { recordHelp } from './missions';
import type { Note } from './push';

/** Sem sinal por este tempo, a pessoa deixa de aparecer como correndo. O celular avisa a cada 2 minutos. */
const GONE_MS = 7 * 60_000;
const DAY_MS = 86_400_000;
const FEED_DAYS = 14;
const FEED_SIZE = 20;

type Row = Record<string, unknown>;
type Me = { id: string };

/** O celular de quem corre avisa que a corrida continua, ou que parou, e leva os incentivos novos. */
export async function pulse(body: Row, me: Me, query: Query, now: Date): Promise<LiveReply> {
  const at = typeof body.startedAt === 'string' ? Date.parse(body.startedAt) : NaN;
  if (!(at > now.getTime() - DAY_MS && at < now.getTime() + 5 * 60_000)) throw new Refused('invalid_body', 400);
  const startedAt = new Date(at).toISOString();
  const { rows } = await query('SELECT share_runs FROM profiles WHERE id = $1', [me.id]);
  if (body.running === true && rows[0]?.share_runs === true) {
    await query(
      `INSERT INTO live_runs (profile_id, started_at, seen_at) VALUES ($1, $2::timestamptz, $3::timestamptz)
       ON CONFLICT (profile_id) DO UPDATE SET started_at = excluded.started_at, seen_at = excluded.seen_at`,
      [me.id, startedAt, now.toISOString()],
    );
  } else {
    await query('DELETE FROM live_runs WHERE profile_id = $1', [me.id]);
  }
  const cheers = await query(
    `UPDATE cheers c SET delivered = TRUE FROM profiles p
     WHERE p.id = c.from_id AND c.to_id = $1 AND c.started_at = $2::timestamptz AND NOT c.delivered RETURNING p.name`,
    [me.id, startedAt],
  );
  return { cheers: cheers.rows.map((r) => r.name as string) };
}

/** Uma vez por dia: apaga incentivos de corridas antigas e o aviso de quem ficou sem sinal e não voltou. */
export async function cleanLive(query: Query, now: Date): Promise<void> {
  const before = [new Date(now.getTime() - 2 * DAY_MS).toISOString()];
  await query('DELETE FROM cheers WHERE started_at < $1::timestamptz', before);
  await query(
    `DELETE FROM run_reactions x USING profiles p WHERE p.id = x.owner_id
       AND NOT EXISTS (SELECT 1 FROM sync_runs r WHERE r.key_hash = p.key_hash AND r.id = x.run_id AND NOT r.deleted)`,
    [],
  );
  await query('DELETE FROM live_runs WHERE seen_at < $1::timestamptz', before);
}

export async function shareRuns(body: Row, me: Me, query: Query): Promise<void> {
  if (typeof body.share !== 'boolean') throw new Refused('invalid_body', 400);
  await query('UPDATE profiles SET share_runs = $2 WHERE id = $1', [me.id, body.share]);
  if (!body.share) await query('DELETE FROM live_runs WHERE profile_id = $1', [me.id]);
}

const FRIENDS = `SELECT CASE WHEN from_id = $1 THEN to_id ELSE from_id END AS id
  FROM friendships WHERE status = 'accepted' AND (from_id = $1 OR to_id = $1)`;

/** Repetir na mesma corrida não faz nada. */
export async function cheer(me: Me, other: Me, query: Query, now: Date): Promise<void> {
  const { rows } = await query(
    `INSERT INTO cheers (to_id, from_id, started_at)
     SELECT l.profile_id, $1, l.started_at FROM live_runs l
     WHERE l.profile_id = $2 AND l.seen_at > $3::timestamptz AND l.profile_id IN (${FRIENDS})
     ON CONFLICT (to_id, started_at, from_id) DO UPDATE SET delivered = cheers.delivered RETURNING 1`,
    [me.id, other.id, new Date(now.getTime() - GONE_MS).toISOString()],
  );
  if (rows.length === 0) throw new Refused('not_running');
  await recordHelp(me.id, query, now);
}

/** Uma reação por corrida, que dá para trocar ou tirar. O dono é avisado só na primeira vez. */
export async function react(body: Row, me: Me & { name: string }, other: Me, query: Query, now: Date, notes: Note[]): Promise<void> {
  const reaction = REACTIONS.find((r) => r.kind === body.kind);
  if (typeof body.run !== 'string' || (body.kind !== null && !reaction)) throw new Refused('invalid_body', 400);
  const { rows } = await query(
    `INSERT INTO run_reactions (owner_id, run_id, from_id, kind)
     SELECT p.id, r.id, $1, $4 FROM profiles p JOIN sync_runs r ON r.key_hash = p.key_hash
     WHERE p.id = $2 AND r.id = $3 AND p.share_runs AND NOT r.deleted AND p.id IN (${FRIENDS})
       AND (r.run->>'startedAt')::timestamptz > $5::timestamptz
     ON CONFLICT (owner_id, run_id, from_id) DO UPDATE SET kind = excluded.kind
     RETURNING xmax = 0 AS first, (SELECT x.run->>'distanceM' FROM sync_runs x JOIN profiles o ON o.key_hash = x.key_hash WHERE o.id = $2 AND x.id = $3) AS m`,
    [me.id, other.id, body.run, body.kind, new Date(now.getTime() - FEED_DAYS * DAY_MS).toISOString()],
  );
  if (rows.length === 0) throw new Refused('unknown_run', 404);
  if (reaction) await recordHelp(me.id, query, now);
  if (rows[0].first === true && reaction) {
    notes.push({
      to: other.id, title: `${me.name} reagiu à sua corrida`, body: `${reaction.emoji} nos seus ${formatKm(Number(rows[0].m))} km. Toque para ver.`,
      url: `/corrida/${encodeURIComponent(body.run)}`, tag: `reacao-${body.run}`,
    });
  }
}

/** Só de amigos que escolheram mostrar. Nunca saem daqui trajeto, lugar ou anotação. */
export async function loadFeed(me: Me, query: Query, now: Date): Promise<Pick<Social, 'running' | 'feed' | 'reactions'>> {
  const [live, recent, mine] = await Promise.all([
    query(
      `SELECT p.handle, p.name, p.xp, ${PHOTO}, l.started_at, EXISTS (
         SELECT 1 FROM cheers c WHERE c.to_id = p.id AND c.from_id = $1 AND c.started_at = l.started_at) AS cheered
       FROM live_runs l JOIN profiles p ON p.id = l.profile_id
       WHERE p.share_runs AND l.seen_at > $2::timestamptz AND p.id IN (${FRIENDS})
       ORDER BY l.started_at DESC`,
      [me.id, new Date(now.getTime() - GONE_MS).toISOString()],
    ),
    query(
      `SELECT p.handle, p.name, p.xp, ${PHOTO}, r.id, r.run->>'startedAt' AS at, r.run->>'distanceM' AS m, r.run->>'durationS' AS s, r.run->>'source' AS source,
         (SELECT jsonb_object_agg(k.kind, k.n) FROM (
           SELECT kind, count(*) AS n FROM run_reactions x WHERE x.owner_id = p.id AND x.run_id = r.id AND kind IS NOT NULL GROUP BY kind) k) AS reactions,
         (SELECT kind FROM run_reactions x WHERE x.owner_id = p.id AND x.run_id = r.id AND x.from_id = $1) AS my_reaction
       FROM profiles p JOIN sync_runs r ON r.key_hash = p.key_hash
       WHERE p.share_runs AND NOT r.deleted AND p.id IN (${FRIENDS})
         AND (r.run->>'startedAt')::timestamptz > $2::timestamptz AND (r.run->>'startedAt')::timestamptz <= $3::timestamptz
       ORDER BY (r.run->>'startedAt')::timestamptz DESC LIMIT ${FEED_SIZE}`,
      [me.id, new Date(now.getTime() - FEED_DAYS * DAY_MS).toISOString(), now.toISOString()],
    ),
    query(
      `SELECT x.run_id, x.kind, p.name FROM run_reactions x JOIN profiles p ON p.id = x.from_id
       WHERE x.owner_id = $1 AND x.kind IS NOT NULL ORDER BY lower(p.name), p.id`,
      [me.id],
    ),
  ]);
  const who = (r: Row) => ({ handle: r.handle as string, name: r.name as string, ...(typeof r.photo === 'string' && { photo: r.photo }), ...(r.elite === true && { elite: true }), ...(typeof r.xp === 'number' && { xp: r.xp }) });
  return {
    running: live.rows.map((r) => ({
      person: who(r), cheered: r.cheered as boolean,
      minutes: Math.max(0, Math.floor((now.getTime() - new Date(r.started_at as string).getTime()) / 60_000)),
    })),
    feed: recent.rows.map((r) => ({
      id: `${r.handle}/${r.id}`, run: r.id as string,
      reactions: (r.reactions as FeedRun['reactions'] | null) ?? {}, myReaction: r.my_reaction as Reaction | null, person: who(r), startedAt: r.at as string,
      distanceM: Number(r.m), durationS: Number(r.s), manual: r.source !== 'gps',
    })),
    reactions: mine.rows.map((r) => ({ run: r.run_id as string, name: r.name as string, kind: r.kind as Reaction })),
  };
}
