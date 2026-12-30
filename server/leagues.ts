import { randomUUID } from 'node:crypto';

import { normalizeHandle, type Person } from '../src/lib/compete';
import {
  LEAGUE_DAYS, LEAGUE_RUN_M, LEAGUE_SIZES, LEAGUE_WEEKS, leagueEnd, leagueNeeds, leagueTable, leagueWeek, MAX_LEAGUE_INVITES, MAX_OPINION,
  MIN_LEAGUE, nextMonday, nextSeries, NO_WEEK, SERIES_NAMES,
  type LastRow, type League, type LeagueMember, type Opinion, type Series, type WeekSum,
} from '../src/lib/league';
import { BLOCKED } from './groups';
import { isUuid, Refused, type Query } from './http';
import { PHOTO } from './photo';
import type { Note } from './push';
import { VALID } from './valid';

type Row = Record<string, unknown>;
type Me = { id: string; name: string; suspended: boolean };

const MAX_LEAGUES = 5;
const MAX_OPINIONS = 30;
/** Tempo para cada um sincronizar o que correu, antes de a temporada fechar. O mesmo das medalhas. */
const GRACE_MS = 9 * 3_600_000;

/** Um lugar da liga, com o que só o servidor vê. */
type Seat = {
  id: string; profile: string | null; accepted: boolean; series: Series; from: number; leaving: boolean; muted: boolean;
  gone: 'left' | 'deleted' | null; hidden: boolean; person: Person; weeks: WeekSum[];
};
type Raw = { id: string; name: string; size: number; cycle: number; startsAt: string | null; creator: string | null; seats: Seat[] };

const EMPTY = (): WeekSum[] => Array.from({ length: LEAGUE_WEEKS }, () => NO_WEEK);

/** Cada semana da temporada: só corridas que valem, a partir de 1 km, e no máximo uma por dia na contagem. O dia é o de Brasília. */
const WEEKS = `
  SELECT jsonb_agg(jsonb_build_object('week', week, 'm', m, 's', s, 'n', n)) AS weeks FROM (
    SELECT floor(extract(epoch FROM at - l.starts_at) / 604800)::int AS week, sum(d) AS m, sum(t) AS s,
      count(DISTINCT (at AT TIME ZONE 'UTC' - interval '3 hours')::date) AS n
    FROM (
      SELECT (run->>'startedAt')::timestamptz AS at, (run->>'distanceM')::float8 AS d, (run->>'durationS')::float8 AS t
      FROM sync_runs WHERE key_hash = p.key_hash AND NOT deleted AND ${VALID} AND (run->>'distanceM')::float8 >= ${LEAGUE_RUN_M}
    ) r
    WHERE at >= l.starts_at AND at < l.starts_at + interval '${LEAGUE_DAYS} days' GROUP BY 1
  ) x`;

/** `filter` escolhe as ligas `l`. `me` é quem vai ver: decide as fotos e esconde quem está bloqueado. */
async function loadRaw(query: Query, filter: string, params: unknown[], me: string | null = null): Promise<Raw[]> {
  const viewer = `$${params.length + 1}::uuid`;
  const { rows } = await query(
    `SELECT l.id AS league, l.name AS title, l.size, l.cycle, l.starts_at, l.creator_id,
       m.id, m.profile_id, m.accepted, m.series, m.from_cycle, m.leaving, m.muted, m.gone, m.frozen,
       p.handle, p.name, p.xp, ${PHOTO}, ${BLOCKED(viewer)} AS hidden,
       p.photo_visibility = 'everyone' OR p.id = ${viewer} OR EXISTS (
         SELECT 1 FROM friendships f WHERE f.status = 'accepted' AND ((f.from_id = p.id AND f.to_id = ${viewer}) OR (f.to_id = p.id AND f.from_id = ${viewer}))
       ) AS sees_photo, w.weeks
     FROM leagues l JOIN league_members m ON m.league_id = l.id
     LEFT JOIN profiles p ON p.id = m.profile_id
     LEFT JOIN LATERAL (${WEEKS}) w ON m.accepted AND m.gone IS NULL AND m.from_cycle <= l.cycle AND l.starts_at IS NOT NULL
     WHERE ${filter}
     ORDER BY l.created_at DESC, l.id, m.accepted DESC, m.created_at, m.id`,
    [...params, me],
  );
  const leagues = new Map<string, Raw>();
  for (const r of rows) {
    const league = leagues.get(r.league as string) ?? {
      id: r.league as string, name: r.title as string, size: Number(r.size), cycle: Number(r.cycle),
      startsAt: r.starts_at ? new Date(r.starts_at as string).toISOString() : null, creator: r.creator_id as string | null, seats: [],
    };
    const weeks = EMPTY();
    for (const w of (r.frozen ?? r.weeks ?? []) as { week: number; m: number; s: number; n: number }[]) {
      weeks[w.week] = { distanceM: Number(w.m), durationS: Number(w.s), runs: Number(w.n) };
    }
    const profile = r.profile_id as string | null;
    const hidden = r.hidden === true;
    league.seats.push({
      id: r.id as string, profile, accepted: r.accepted as boolean, series: Number(r.series) as Series, from: Number(r.from_cycle),
      leaving: r.leaving as boolean, muted: r.muted as boolean, hidden, weeks,
      gone: (r.gone as Seat['gone']) ?? (profile === null ? 'deleted' : null),
      person: profile === null || hidden ? { handle: '', name: '' } : {
        handle: r.handle as string, name: r.name as string, ...(typeof r.xp === 'number' && { xp: r.xp }),
        ...(r.elite === true && { elite: true }), ...(typeof r.photo === 'string' && r.sees_photo === true && { photo: r.photo }),
      },
    });
    leagues.set(league.id, league);
  }
  return [...leagues.values()];
}

const stateOf = (l: Raw, s: Seat): LeagueMember['state'] => s.gone ?? (!s.accepted ? 'invited' : s.from > l.cycle ? 'next' : 'in');
const playing = (l: Raw) => l.seats.filter((s) => s.accepted && s.from <= l.cycle).map((s) => ({ ...s, state: stateOf(l, s) }));
/** Quem criou ou, se essa pessoa saiu, quem entrou primeiro. */
const manager = (l: Raw): string | null => {
  const here = l.seats.filter((s) => s.accepted && !s.gone);
  return (here.find((s) => s.profile === l.creator) ?? here[0])?.profile ?? null;
};
const started = (l: Raw, now: Date) => l.startsAt !== null && Date.parse(l.startsAt) <= now.getTime();

/** Uma liga em que a pessoa já entrou. */
async function findMine(id: unknown, me: Me, query: Query): Promise<{ league: Raw; seat: Seat }> {
  const [league] = isUuid(id) ? await loadRaw(query, 'l.id = $1', [id], me.id) : [];
  const seat = league?.seats.find((s) => s.profile === me.id && s.accepted && !s.gone);
  if (!league || !seat) throw new Refused('unknown_league', 404);
  return { league, seat };
}

const handlesOf = (value: unknown): (string | null)[] => (Array.isArray(value) ? [...new Set(value.map((h) => normalizeHandle(String(h))))] : []);

async function friendsAmong(handles: (string | null)[], me: Me, query: Query): Promise<string[]> {
  const { rows } = await query(
    `SELECT p.id FROM profiles p JOIN friendships f ON f.status = 'accepted'
       AND ((f.from_id = $1 AND f.to_id = p.id) OR (f.to_id = $1 AND f.from_id = p.id))
     WHERE p.handle = ANY($2::text[])`,
    [me.id, handles],
  );
  if (rows.length !== handles.length) throw new Refused('not_friends', 403);
  return rows.map((r) => r.id as string);
}

async function invite(league: Pick<Raw, 'id' | 'name'>, ids: string[], me: Me, query: Query, notes: Note[]): Promise<void> {
  const { rows } = await query(
    `INSERT INTO league_members (league_id, profile_id) SELECT $1, who FROM unnest($2::uuid[]) AS who
     ON CONFLICT DO NOTHING RETURNING profile_id`,
    [league.id, ids],
  );
  for (const r of rows) {
    notes.push({
      to: r.profile_id as string, title: `${me.name} chamou você para uma liga`, body: `"${league.name}", com tabela e rebaixamento. Toque para responder.`,
      url: '/amigos', tag: `liga-${league.id}`,
    });
  }
}

/** Só quem é da Elite cria; qualquer convidado pode entrar. */
export async function createLeague(body: Row, me: Me, elite: boolean, query: Query, notes: Note[]): Promise<void> {
  if (me.suspended) throw new Refused('suspended', 403);
  if (!elite) throw new Refused('elite_only', 403);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const handles = handlesOf(body.handles);
  if (name === '' || name.length > 40 || !LEAGUE_SIZES.some((s) => s === body.size) || handles.length > MAX_LEAGUE_INVITES) throw new Refused('invalid_body', 400);
  const ids = await friendsAmong(handles, me, query);
  const { rows: mine } = await query('SELECT count(*) AS n FROM leagues WHERE creator_id = $1', [me.id]);
  if (Number(mine[0].n) >= MAX_LEAGUES) throw new Refused('too_many');
  const { rows } = await query(
    `WITH l AS (INSERT INTO leagues (creator_id, name, size) VALUES ($1, $2, $3) RETURNING id)
     INSERT INTO league_members (league_id, profile_id, accepted, slot) SELECT id, $1, TRUE, 1 FROM l RETURNING league_id`,
    [me.id, name, body.size],
  );
  await invite({ id: rows[0].league_id as string, name }, ids, me, query, notes);
}

export async function inviteLeague(body: Row, me: Me, query: Query, notes: Note[]): Promise<void> {
  if (me.suspended) throw new Refused('suspended', 403);
  const { league } = await findMine(body.id, me, query);
  const handles = handlesOf(body.handles);
  if (handles.length === 0 || handles.length + league.seats.filter((s) => !s.accepted).length > MAX_LEAGUE_INVITES) throw new Refused('too_many_invites');
  await invite(league, await friendsAmong(handles, me, query), me, query, notes);
}

/** Com as vagas preenchidas, a liga começa na segunda-feira seguinte. */
async function startIfReady(id: string, query: Query, now: Date, notes: Note[]): Promise<void> {
  const monday = nextMonday(now);
  const { rows } = await query(
    `UPDATE leagues l SET starts_at = $2::timestamptz WHERE id = $1 AND starts_at IS NULL
       AND (SELECT count(*) FROM league_members m WHERE m.league_id = l.id AND m.accepted) >= CASE WHEN cycle = 1 THEN size ELSE ${MIN_LEAGUE} END
     RETURNING name`,
    [id, monday.toISOString()],
  );
  if (rows.length === 0) return;
  const { rows: members } = await query('SELECT profile_id FROM league_members WHERE league_id = $1 AND accepted AND profile_id IS NOT NULL', [id]);
  for (const m of members) {
    notes.push({ to: m.profile_id as string, title: 'A liga vai começar', body: `"${rows[0].name}" completou e começa na segunda-feira.`, url: `/liga/${id}`, tag: `liga-${id}` });
  }
}

export async function answerLeague(body: Row, me: Me, query: Query, now: Date, notes: Note[]): Promise<void> {
  if (!isUuid(body.id)) throw new Refused('unknown_league', 404);
  if (body.accept !== true) {
    await query('DELETE FROM league_members WHERE league_id = $1 AND profile_id = $2 AND NOT accepted', [body.id, me.id]);
    return;
  }
  const [league] = await loadRaw(query, 'l.id = $1', [body.id], me.id);
  const seat = league?.seats.find((s) => s.profile === me.id);
  if (!league || !seat) throw new Refused('unknown_league', 404);
  if (seat.accepted) return;
  for (let attempt = 0; ; attempt++) {
    try {
      const { rows } = await query(
        `UPDATE league_members m SET accepted = TRUE, created_at = clock_timestamp(), series = 0, from_cycle = l.cycle + (l.starts_at IS NOT NULL AND l.starts_at <= $3::timestamptz)::int,
           slot = (SELECT min(s) FROM generate_series(1, l.size) s WHERE s NOT IN (SELECT slot FROM league_members o WHERE o.league_id = l.id AND o.slot IS NOT NULL))
         FROM leagues l WHERE l.id = m.league_id AND m.id = $1 AND l.id = $2 AND NOT m.accepted
           AND (SELECT count(*) FROM league_members o WHERE o.league_id = l.id AND o.accepted) < l.size
         RETURNING l.id`,
        [seat.id, league.id, now.toISOString()],
      );
      if (rows.length === 0) throw new Refused('league_full');
      break;
    } catch (e) {
      // Outra pessoa pegou a mesma vaga ao mesmo tempo: tenta a próxima.
      if ((e as { code?: string }).code !== '23505' || attempt === 3) throw e;
    }
  }
  const boss = manager(league);
  const count = league.seats.filter((s) => s.accepted).length + 1;
  if (boss) notes.push({ to: boss, title: `${me.name} entrou na liga`, body: `"${league.name}" tem ${count} de ${league.size} pessoas.`, url: `/liga/${league.id}`, tag: `liga-${league.id}` });
  await startIfReady(league.id, query, now, notes);
}

export async function resizeLeague(body: Row, me: Me, query: Query, now: Date, notes: Note[]): Promise<void> {
  const { league } = await findMine(body.id, me, query);
  const count = league.seats.filter((s) => s.accepted).length;
  if (manager(league) !== me.id || league.startsAt !== null || !LEAGUE_SIZES.some((s) => s === body.size) || (body.size as number) < count) throw new Refused('invalid_body', 400);
  await query('UPDATE leagues SET size = $2 WHERE id = $1 AND starts_at IS NULL', [league.id, body.size]);
  await startIfReady(league.id, query, now, notes);
}

/** Tira quem ainda não começou a jogar. Sem gente suficiente, a liga volta a esperar. */
async function removeSeat(league: Raw, seat: Seat, query: Query, now: Date): Promise<void> {
  await query('DELETE FROM league_members WHERE id = $1', [seat.id]);
  const left = league.seats.filter((s) => s.accepted && s.id !== seat.id);
  if (!left.some((s) => !s.gone)) {
    await query('DELETE FROM leagues WHERE id = $1', [league.id]);
  } else if (!started(league, now) && left.length < leagueNeeds(league)) {
    await query('UPDATE leagues SET starts_at = NULL WHERE id = $1 AND starts_at > $2::timestamptz', [league.id, now.toISOString()]);
  }
}

/** A linha fica na tabela com os pontos parados, sem nada que diga de quem era. */
const freeze = (seat: Seat, gone: 'left' | 'deleted', query: Query) =>
  query('UPDATE league_members SET profile_id = NULL, gone = $2, leaving = FALSE, frozen = $3::text::jsonb WHERE id = $1', [
    seat.id, gone, JSON.stringify(seat.weeks.map((w, week) => ({ week, m: w.distanceM, s: w.durationS, n: w.runs }))),
  ]);

/** Com a temporada em andamento, a saída fica para o fim dela. `now` é a exceção: para de mostrar os dados na hora. */
export async function leaveLeague(body: Row, me: Me, query: Query, now: Date): Promise<void> {
  const { league, seat } = await findMine(body.id, me, query);
  if (!started(league, now) || seat.from > league.cycle) return removeSeat(league, seat, query, now);
  if (body.now === true) return void (await freeze(seat, 'left', query));
  await query('UPDATE league_members SET leaving = $2 WHERE id = $1', [seat.id, body.stay !== true]);
}

export async function muteLeague(body: Row, me: Me, query: Query): Promise<void> {
  const { seat } = await findMine(body.id, me, query);
  await query('UPDATE league_members SET muted = $2 WHERE id = $1', [seat.id, body.muted === true]);
}

/** Antes de apagar uma conta ou um perfil, enquanto as corridas ainda estão lá para somar. */
export async function closeAccount(key: string, query: Query, now: Date): Promise<void> {
  const { rows } = await query('SELECT id FROM profiles WHERE key_hash = $1', [key]);
  if (rows.length === 0) return;
  const id = rows[0].id as string;
  for (const league of await loadRaw(query, 'EXISTS (SELECT 1 FROM league_members x WHERE x.league_id = l.id AND x.profile_id = $1)', [id])) {
    const seat = league.seats.find((s) => s.profile === id);
    if (!seat) continue;
    if (!seat.accepted) await query('DELETE FROM league_members WHERE id = $1', [seat.id]);
    else if (!started(league, now) || seat.from > league.cycle) await removeSeat(league, seat, query, now);
    else await freeze(seat, 'deleted', query);
  }
}

type Saved = { p: string | null; series: Series; place: number; pts: number; m: number; win?: boolean; to: Series | null };

/** Fecha a temporada: guarda a tabela, muda as séries e começa a próxima. Tudo em um comando, para acontecer inteiro e uma vez só. */
async function closeCycle(league: Raw, query: Query, notes: Note[]): Promise<boolean> {
  const players = playing(league);
  const stays = players.filter((s) => !s.gone && !s.leaving);
  const newcomers = league.seats.filter((s) => s.accepted && !s.gone && s.from > league.cycle);
  const next = nextSeries(players, new Set(players.filter((s) => s.leaving).map((s) => s.id)), newcomers.map((s) => s.id));
  const goesOn = next.size >= MIN_LEAGUE;
  const tables = ([1, 2, 0] as Series[]).map((series) => leagueTable(players.filter((s) => s.series === series))).filter((t) => t.length > 0);
  const best = tables.flat().find((r) => r.member.series !== 2 && !r.member.gone && r.points > 0)?.member.id;
  const rows = tables.flat().map(({ member, place, points, total }): Saved & { seat: Seat } => ({
    seat: member, p: member.profile, series: member.series, place, pts: points, m: total.distanceM, ...(member.id === best && { win: true }), to: next.get(member.id) ?? null,
  }));
  const endedAt = leagueEnd(league.startsAt as string).toISOString();
  // As temporadas valem medalha, como as competições em grupo. A Série B vem depois da A na colocação.
  const medals = rows.flatMap((r, i) => (r.p ? [{ profile: r.p, place: r.win ? 1 : r.pts > 0 ? i + 1 : null, outcome: r.win ? 'won' : 'lost' }] : []));
  const { rows: done } = await query(
    `WITH l AS (
       UPDATE leagues SET cycle = cycle + 1, starts_at = CASE WHEN $3 THEN starts_at + interval '${LEAGUE_DAYS} days' END
       WHERE id = $1 AND cycle = $2 AND starts_at IS NOT NULL RETURNING id
     ), saved AS (
       INSERT INTO league_results (league_id, cycle, rows, ended_at) SELECT id, $2, $4::text::jsonb, $5::timestamptz FROM l
     ), moved AS (
       UPDATE league_members m SET series = n.value::int FROM l, jsonb_each_text($6::text::jsonb) n WHERE m.league_id = l.id AND m.id = n.key::uuid
     ), out AS (
       DELETE FROM league_members m USING l WHERE m.league_id = l.id AND m.accepted AND NOT $6::text::jsonb ? m.id::text
     ), medal AS (
       INSERT INTO results (profile_id, contest_id, duel, league, outcome, place, people, ended_at)
       SELECT (r->>'profile')::uuid, $7::uuid, FALSE, TRUE, r->>'outcome', (r->>'place')::int, $9::int, $5::timestamptz FROM l, jsonb_array_elements($8::text::jsonb) r
     ) SELECT id FROM l`,
    [
      league.id, league.cycle, goesOn, JSON.stringify(rows.map(({ seat: _, ...r }) => r)), endedAt, JSON.stringify(Object.fromEntries(next)),
      randomUUID(), JSON.stringify(medals), rows.length,
    ],
  );
  if (done.length === 0) return false;
  if (next.size === 0) await query('DELETE FROM leagues WHERE id = $1', [league.id]);

  const waits = goesOn ? 'A próxima temporada já começou, com todos em zero.' : `Faltam pessoas para a próxima temporada: a liga continua com pelo menos ${MIN_LEAGUE}.`;
  for (const r of rows) {
    if (!r.p || r.seat.muted) continue;
    const title = r.win ? 'Você é campeão da liga'
      : r.to === null || r.to === r.series || r.to === 0 ? `Você terminou a temporada em ${r.place}º`
        : r.to === 1 ? (r.series === 2 ? 'Você subiu para a Série A' : 'Você começa na Série A') : (r.series === 1 ? 'Você vai para a Série B' : 'Você começa na Série B');
    notes.push({ to: r.p, title, body: `Fim da temporada ${league.cycle} em "${league.name}". ${stays.length > 0 ? waits : ''}`.trim(), url: next.size > 0 ? `/liga/${league.id}` : '/amigos', tag: `liga-${league.id}` });
  }
  return true;
}

/** Fecha as temporadas que acabaram. Com `who`, só os das ligas dessa pessoa. */
async function closeFinished(query: Query, now: Date, notes: Note[], who: string | null = null): Promise<Set<string>> {
  const closed = new Set<string>();
  // Se o robô ficou parado, pode haver mais de uma temporada para fechar.
  for (let round = 0; round < 12; round++) {
    const due = await loadRaw(
      query,
      `l.starts_at + interval '${LEAGUE_DAYS} days' <= $1::timestamptz AND ($2::uuid IS NULL OR EXISTS (SELECT 1 FROM league_members x WHERE x.league_id = l.id AND x.profile_id = $2::uuid))`,
      [new Date(now.getTime() - GRACE_MS).toISOString(), who],
    );
    if (due.length === 0) break;
    for (const league of due) if (await closeCycle(league, query, notes)) closed.add(league.id);
  }
  return closed;
}

export async function loadLeagues(me: Me, query: Query, now: Date, notes: Note[]): Promise<League[]> {
  await closeFinished(query, now, notes, me.id);
  const leagues = await loadRaw(query, 'EXISTS (SELECT 1 FROM league_members x WHERE x.league_id = l.id AND x.profile_id = $1)', [me.id], me.id);
  if (leagues.length === 0) return [];
  const { rows: last } = await query(
    `SELECT DISTINCT ON (r.league_id) r.league_id, r.cycle, r.rows, (
       SELECT jsonb_object_agg(p.id, jsonb_build_object('handle', p.handle, 'name', p.name, 'elite', p.elite, 'hidden', ${BLOCKED('$2::uuid')}))
       FROM profiles p WHERE p.id::text IN (SELECT x->>'p' FROM jsonb_array_elements(r.rows) x)
     ) AS people
     FROM league_results r WHERE r.league_id = ANY($1::uuid[]) ORDER BY r.league_id, r.cycle DESC`,
    [leagues.map((l) => l.id), me.id],
  );
  return leagues.flatMap((l): League[] => {
    const mine = l.seats.find((s) => s.profile === me.id);
    if (!mine) return [];
    const before = last.find((r) => r.league_id === l.id);
    // Os números e quem ainda não respondeu só aparecem para quem participa.
    const seats = mine.accepted ? l.seats : l.seats.filter((s) => s.accepted && !s.gone);
    return [{
      id: l.id, name: l.name, size: l.size, mine: manager(l) === me.id, cycle: l.cycle, startsAt: l.startsAt, leaving: mine.leaving, muted: mine.muted,
      status: !mine.accepted ? 'invited' : l.startsAt === null ? 'waiting' : !started(l, now) ? 'scheduled' : leagueEnd(l.startsAt) <= now ? 'closing' : 'active',
      members: seats.map((s): LeagueMember => {
        const state = stateOf(l, s);
        return {
          ...s.person, id: s.id, me: s.profile === me.id, state, series: s.series, weeks: mine.accepted ? s.weeks : EMPTY(),
          name: state === 'deleted' ? 'Conta excluída' : state === 'left' ? 'Saiu da liga' : s.hidden ? 'Participante' : s.person.name,
        };
      }),
      last: before && mine.accepted ? {
        cycle: Number(before.cycle),
        rows: (before.rows as Saved[]).map((r): LastRow => {
          const who = r.p ? (before.people as Record<string, { handle: string; name: string; elite: boolean; hidden: boolean }> | null)?.[r.p] : undefined;
          return {
            person: !who ? null : who.hidden ? { handle: '', name: 'Participante' } : { handle: who.handle, name: who.name, ...(who.elite && { elite: true }) },
            me: r.p === me.id, series: r.series, place: r.place, points: r.pts, distanceM: r.m, champion: r.win === true, to: r.to,
          };
        }),
      } : null,
    }];
  });
}

/** O robô diário: fecha as temporadas e lembra as pessoas na segunda, na quinta e no domingo. */
export async function leagueNotes(query: Query, now: Date): Promise<Note[]> {
  const notes: Note[] = [];
  const closed = await closeFinished(query, now, notes);
  const day = new Date(now.getTime() - 3 * 3_600_000).getUTCDay();
  if (day !== 1 && day !== 4 && day !== 0) return notes;
  const active = await loadRaw(query, `l.starts_at <= $1::timestamptz AND l.starts_at + interval '${LEAGUE_DAYS} days' > $1::timestamptz`, [now.toISOString()]);
  for (const l of active) {
    if (closed.has(l.id)) continue;
    const week = leagueWeek(l.startsAt as string, now);
    const players = playing(l);
    for (const s of players) {
      if (!s.profile || s.gone || s.muted) continue;
      const table = leagueTable(players.filter((o) => o.series === s.series));
      const mine = table.find((r) => r.member.id === s.id);
      const ran = s.weeks[week].runs > 0;
      if (day !== 1 && ran) continue;
      const [title, body] = day === 1
        ? week === 0 ? ['A liga começou', `Valem corridas de 1 km ou mais em "${l.name}". São ${LEAGUE_WEEKS} semanas.`]
          : [`Semana ${week + 1} de ${LEAGUE_WEEKS} na liga`, `Você está em ${mine?.place}º${s.series ? ` na ${SERIES_NAMES[s.series]}` : ''}, com ${mine?.points} pontos.`]
        : day === 4 ? ['Você ainda não pontuou nesta semana', `Uma corrida de 1 km já vale pontos em "${l.name}".`]
          : ['Último dia da semana na liga', `Ainda dá tempo de pontuar em "${l.name}": basta 1 km.`];
      notes.push({ to: s.profile, title, body, url: `/liga/${l.id}`, tag: `liga-${l.id}` });
    }
  }
  return notes;
}

export async function saveOpinion(body: Row, me: Me, query: Query): Promise<void> {
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (text === '' || text.length > MAX_OPINION) throw new Refused('invalid_body', 400);
  const { rows } = await query('SELECT count(*) AS n FROM opinions WHERE profile_id = $1', [me.id]);
  if (Number(rows[0].n) >= MAX_OPINIONS) throw new Refused('too_many_opinions');
  await query('INSERT INTO opinions (profile_id, text) VALUES ($1, $2)', [me.id, text]);
}

export async function loadOpinions(query: Query): Promise<Opinion[]> {
  const { rows } = await query('SELECT o.id, o.text, o.created_at, p.handle, p.name FROM opinions o JOIN profiles p ON p.id = o.profile_id ORDER BY o.created_at DESC LIMIT 100', []);
  return rows.map((r) => ({ id: r.id as string, text: r.text as string, at: new Date(r.created_at as string).toISOString(), person: { handle: r.handle as string, name: r.name as string } }));
}
