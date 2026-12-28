import type { FeedRun, LiveReply, Running } from '../src/lib/compete';
import { Refused, type Query } from './http';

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
}

/** Só de amigos que escolheram mostrar. Nunca saem daqui trajeto, lugar ou anotação. */
export async function loadFeed(me: Me, query: Query, now: Date): Promise<{ running: Running[]; feed: FeedRun[] }> {
  const [live, recent] = await Promise.all([
    query(
      `SELECT p.handle, p.name, p.xp, l.started_at, EXISTS (
         SELECT 1 FROM cheers c WHERE c.to_id = p.id AND c.from_id = $1 AND c.started_at = l.started_at) AS cheered
       FROM live_runs l JOIN profiles p ON p.id = l.profile_id
       WHERE p.share_runs AND l.seen_at > $2::timestamptz AND p.id IN (${FRIENDS})
       ORDER BY l.started_at DESC`,
      [me.id, new Date(now.getTime() - GONE_MS).toISOString()],
    ),
    query(
      `SELECT p.handle, p.name, p.xp, r.id, r.run->>'startedAt' AS at, r.run->>'distanceM' AS m, r.run->>'durationS' AS s, r.run->>'source' AS source
       FROM profiles p JOIN sync_runs r ON r.key_hash = p.key_hash
       WHERE p.share_runs AND NOT r.deleted AND p.id IN (${FRIENDS})
         AND (r.run->>'startedAt')::timestamptz > $2::timestamptz AND (r.run->>'startedAt')::timestamptz <= $3::timestamptz
       ORDER BY (r.run->>'startedAt')::timestamptz DESC LIMIT ${FEED_SIZE}`,
      [me.id, new Date(now.getTime() - FEED_DAYS * DAY_MS).toISOString(), now.toISOString()],
    ),
  ]);
  const who = (r: Row) => ({ handle: r.handle as string, name: r.name as string, ...(typeof r.xp === 'number' && { xp: r.xp }) });
  return {
    running: live.rows.map((r) => ({
      person: who(r), cheered: r.cheered as boolean,
      minutes: Math.max(0, Math.floor((now.getTime() - new Date(r.started_at as string).getTime()) / 60_000)),
    })),
    feed: recent.rows.map((r) => ({
      id: `${r.handle}/${r.id}`, person: who(r), startedAt: r.at as string,
      distanceM: Number(r.m), durationS: Number(r.s), manual: r.source !== 'gps',
    })),
  };
}
