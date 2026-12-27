import {
  durationLabel, DURATIONS, MAX_GROUP_FRIENDS, metricLabel, METRICS, normalizeHandle, rank,
  type Group, type GroupMember, type Metric, type Totals,
} from '../src/lib/compete';
import { isUuid, Refused, startDate, type Query } from './http';
import type { Note } from './push';
import { VALID } from './valid';

type Row = Record<string, unknown>;
type Me = { id: string; name: string };

const MAX_GROUPS = 50;

/** Se há bloqueio entre a pessoa e o perfil p, em qualquer direção. */
export const BLOCKED = (me: string) => `EXISTS (
  SELECT 1 FROM blocks b WHERE (b.blocker_id = ${me} AND b.blocked_id = p.id) OR (b.blocker_id = p.id AND b.blocked_id = ${me})
)`;

/** Somas do perfil p no período do grupo g. */
export const SUMS = `
  SELECT sum((run->>'distanceM')::float8) AS m, sum((run->>'durationS')::float8) AS s, count(*) AS n, count(*) FILTER (WHERE run->>'source' <> 'gps') AS x
  FROM sync_runs WHERE key_hash = p.key_hash AND NOT deleted
    AND (run->>'startedAt')::timestamptz >= g.starts_at
    AND (run->>'startedAt')::timestamptz < g.starts_at + g.days * interval '24 hours'
    AND (NOT g.gps_only OR ${VALID})`;

const totals = (r: Row): Totals => ({ distanceM: Number(r.m ?? 0), durationS: Number(r.s ?? 0), count: Number(r.n ?? 0), manual: Number(r.x ?? 0) || undefined });

export async function createGroup(body: Row, me: Me, query: Query, now: Date, notes: Note[]): Promise<void> {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const handles = Array.isArray(body.handles) ? [...new Set(body.handles.map((h) => normalizeHandle(String(h))))] : [];
  if (
    name === '' || name.length > 40 || handles.length < 1 || handles.length > MAX_GROUP_FRIENDS ||
    !METRICS.some((m) => m.value === body.metric) || !DURATIONS.some((d) => d.value === body.days)
  ) throw new Refused('invalid_body', 400);
  const startsAt = startDate(body.startsAt, now);

  const friends = await query(
    `SELECT p.id FROM profiles p JOIN friendships f ON f.status = 'accepted'
       AND ((f.from_id = $1 AND f.to_id = p.id) OR (f.to_id = $1 AND f.from_id = p.id))
     WHERE p.handle = ANY($2::text[])`,
    [me.id, handles],
  );
  if (friends.rows.length !== handles.length) throw new Refused('not_friends', 403);
  const count = await query('SELECT count(*) AS n FROM group_competitions WHERE creator_id = $1', [me.id]);
  if (Number(count.rows[0].n) >= MAX_GROUPS) throw new Refused('too_many');

  const ids = friends.rows.map((r) => r.id as string);
  await query(
    `WITH g AS (
       INSERT INTO group_competitions (creator_id, name, metric, days, gps_only, medals, starts_at)
       VALUES ($1, $2, $3, $4, $5, $5, $6::timestamptz) RETURNING id
     )
     INSERT INTO group_members (group_id, profile_id, accepted)
     SELECT g.id, who.id, who.id = $1 FROM g, unnest($7::uuid[]) AS who (id)`,
    [me.id, name, body.metric, body.days, body.gpsOnly === true, startsAt, [me.id, ...ids]],
  );
  const rules = `${metricLabel({ metric: body.metric as Metric }).toLowerCase()}, ${durationLabel({ days: body.days as number }).toLowerCase()}`;
  for (const to of ids) {
    notes.push({
      to, title: `${me.name} chamou você para um grupo`, body: `"${name}", vale ${rules}. Toque para responder.`,
      url: '/amigos', tag: `grupo-${me.id}`,
    });
  }
}

export async function answerGroup(body: Row, me: Me, query: Query, now: Date, notes: Note[]): Promise<void> {
  if (!isUuid(body.id)) throw new Refused('invalid_body', 400);
  if (body.accept !== true) {
    await query('DELETE FROM group_members WHERE group_id = $1 AND profile_id = $2 AND NOT accepted', [body.id, me.id]);
    return;
  }
  const { rows } = await query(
    `UPDATE group_members m SET accepted = TRUE FROM group_competitions g
     WHERE g.id = m.group_id AND m.group_id = $1 AND m.profile_id = $2 AND NOT m.accepted
       AND g.starts_at + g.days * interval '24 hours' > $3::timestamptz
     RETURNING g.creator_id, g.name`,
    [body.id, me.id, now.toISOString()],
  );
  if (rows.length > 0) {
    notes.push({
      to: rows[0].creator_id as string, title: `${me.name} entrou no grupo`, body: `"${rows[0].name}" tem mais uma pessoa.`,
      url: `/grupo/${body.id}`, tag: `grupo-${body.id}`,
    });
  }
}

/** Quem criou apaga o grupo; as outras pessoas só saem. */
export async function leaveGroup(body: Row, me: Me, query: Query): Promise<void> {
  if (!isUuid(body.id)) throw new Refused('invalid_body', 400);
  await query('DELETE FROM group_competitions WHERE id = $1 AND creator_id = $2', [body.id, me.id]);
  await query('DELETE FROM group_members WHERE group_id = $1 AND profile_id = $2', [body.id, me.id]);
}

export async function loadGroups(me: Me, query: Query, now: Date): Promise<Group[]> {
  // Os números só aparecem entre quem aceitou participar.
  const { rows } = await query(
    `SELECT g.id, g.name AS title, g.metric, g.days, g.gps_only, g.starts_at,
       g.starts_at + g.days * interval '24 hours' AS ends_at, g.creator_id = $1 AS mine, mine.accepted AS joined,
       p.id = $1 AS is_me, m.accepted, p.id = g.creator_id AS is_creator, p.handle, p.name, p.xp,
       ${BLOCKED('$1')} AS hidden, t.m, t.s, t.n, t.x
     FROM group_members mine
     JOIN group_competitions g ON g.id = mine.group_id
     JOIN group_members m ON m.group_id = g.id
     JOIN profiles p ON p.id = m.profile_id
     LEFT JOIN LATERAL (${SUMS}) t ON mine.accepted AND m.accepted
     WHERE mine.profile_id = $1
     ORDER BY ends_at DESC, g.id, lower(p.name), p.handle`,
    [me.id],
  );
  const groups = new Map<string, Group>();
  for (const r of rows) {
    const id = r.id as string;
    const endsAt = new Date(r.ends_at as string);
    const group = groups.get(id) ?? {
      id, name: r.title as string, metric: r.metric as Metric, days: Number(r.days), gpsOnly: r.gps_only as boolean,
      mine: r.mine as boolean,
      status: endsAt <= now ? 'finished' : r.joined ? 'active' : 'invited',
      startsAt: new Date(r.starts_at as string).toISOString(), endsAt: endsAt.toISOString(), members: [],
    } satisfies Group;
    // Quem se bloqueou continua no placar do outro, mas sem nome.
    const member: GroupMember = {
      handle: r.hidden ? '' : (r.handle as string), name: r.hidden ? 'Participante' : (r.name as string),
      ...(!r.hidden && typeof r.xp === 'number' && { xp: r.xp }),
      me: r.is_me as boolean, creator: r.is_creator as boolean, accepted: r.accepted as boolean, totals: totals(r),
    };
    group.members.push(member);
    groups.set(id, group);
  }
  // Um convite que ninguém respondeu a tempo não serve mais.
  return [...groups.values()].filter((g) => g.status !== 'finished' || g.members.some((m) => m.me && m.accepted));
}

/** Avisa a colocação de cada pessoa nos grupos que terminaram. Cada grupo avisa uma vez só. */
export async function finishedGroupNotes(query: Query, now: Date): Promise<Note[]> {
  const { rows } = await query(
    `WITH g AS (
       UPDATE group_competitions SET result_sent = TRUE
       WHERE NOT result_sent AND starts_at + days * interval '24 hours' <= $1::timestamptz
       RETURNING *
     )
     SELECT g.id, g.name, g.metric, p.id AS profile_id, t.m, t.s, t.n
     FROM g JOIN group_members m ON m.group_id = g.id AND m.accepted JOIN profiles p ON p.id = m.profile_id
     LEFT JOIN LATERAL (${SUMS}) t ON TRUE`,
    [now.toISOString()],
  );
  const groups = new Map<string, Row[]>();
  for (const r of rows) groups.set(r.id as string, [...(groups.get(r.id as string) ?? []), r]);
  return [...groups.entries()].filter(([, members]) => members.length > 1).flatMap(([id, members]) =>
    rank(members[0].metric as Metric, members.map((r) => ({ to: r.profile_id as string, totals: totals(r) }))).map((p): Note => ({
      to: p.to,
      title: p.place === null ? 'A competição em grupo terminou' : `Você ficou em ${p.place}º lugar`,
      body: `Fim de "${members[0].name}", com ${members.length} pessoas. Toque para ver o placar.`,
      url: `/grupo/${id}`, tag: `grupo-${id}`,
    })),
  );
}
