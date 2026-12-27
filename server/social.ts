import {
  DURATIONS, durationLabel, metricLabel, METRICS, normalizeHandle, type Competition,
  type Friend, type Metric, type People, type Person, type PlaceVisibility, type Social, type Totals, type Visibility, VISIBILITIES, MIN_SEARCH,
} from '../src/lib/compete';
import { accountKey, fail, readJson, type Query } from './http';
import { loadKeys, parseSubscription, type Note } from './push';

const HOUR = 3_600_000;
const MAX_FRIENDSHIPS = 300;
const MAX_COMPETITIONS = 100;
const MAX_DEVICES = 10;
const PAGE = 30;
export const TEST_TAG = 'teste';

type Me = { id: string; handle: string; name: string; allow_silent: boolean };
type MyProfile = Me & { visibility: Visibility; city: string; state: string; place_visibility: PlaceVisibility };
type Row = Record<string, unknown>;

/** Erro previsto, com um código que o app traduz. */
class Refused extends Error {
  constructor(readonly code: string, readonly status = 409) {
    super(code);
  }
}

const totals = (r: Row, prefix: string): Totals => ({
  distanceM: Number(r[`${prefix}_m`] ?? 0),
  durationS: Number(r[`${prefix}_s`] ?? 0),
  count: Number(r[`${prefix}_n`] ?? 0),
});
const person = (r: Row, isFriend = false): Person => {
  const place = [r.city, r.state].filter(Boolean).join(', ');
  const visible = place !== '' && (isFriend || r.place_visibility === 'everyone');
  return { handle: r.handle as string, name: r.name as string, ...(visible && { place }) };
};
const isUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);

type Result = { response: Response; notes: Note[] };

/** Devolve a resposta e os avisos que a ação gerou, para enviar depois. */
export async function handleSocial(req: Request, query: Query, now = new Date()): Promise<Result> {
  const notes: Note[] = [];
  const response = await respond(req, query, now, notes);
  return { response, notes: response.ok ? notes : [] };
}

async function respond(req: Request, query: Query, now: Date, notes: Note[]): Promise<Response> {
  const key = accountKey(req);
  if (!key) return fail(401, 'invalid_code');
  if (req.method !== 'POST') return fail(405, 'method_not_allowed');
  const body = (await readJson(req)) as Row | null | undefined;
  if (typeof body !== 'object' || body === null) return fail(400, 'invalid_body');

  const account = await query('SELECT 1 FROM sync_accounts WHERE key_hash = $1', [key]);
  if (account.rows.length === 0) return fail(404, 'unknown_code');

  try {
    if (body.action === 'search') return Response.json(await search(body, key, query));
    await act(body, key, query, now, notes);
    return Response.json(await loadState(key, query, now));
  } catch (e) {
    if (e instanceof Refused) return fail(e.status, e.code);
    throw e;
  }
}

async function loadMe(key: string, query: Query): Promise<MyProfile | null> {
  const { rows } = await query('SELECT id, handle, name, allow_silent, visibility, city, state, place_visibility FROM profiles WHERE key_hash = $1', [key]);
  return (rows[0] as MyProfile | undefined) ?? null;
}

async function act(body: Row, key: string, query: Query, now: Date, notes: Note[]): Promise<void> {
  if (body.action === 'state') return;
  if (body.action === 'saveProfile') return saveProfile(body, key, query);

  const me = await loadMe(key, query);
  if (!me) throw new Refused('no_profile');

  switch (body.action) {
    case 'deleteProfile':
      await query('DELETE FROM profiles WHERE id = $1', [me.id]);
      return;
    case 'requestFriend': return requestFriend(me, await findPerson(body.handle, me, query), query, notes);
    case 'answerFriend': {
      const other = await findPerson(body.handle, me, query);
      // A recusa fica guardada: quem foi recusado não consegue insistir.
      const accept = body.accept === true;
      const { rows } = await query(
        `UPDATE friendships SET status = $3 WHERE from_id = $1 AND to_id = $2 AND status = 'pending' RETURNING 1`,
        [other.id, me.id, accept ? 'accepted' : 'declined'],
      );
      if (accept && rows.length > 0) notes.push(friendAccepted(me, other.id));
      return;
    }
    case 'removeFriend': {
      const other = await findPerson(body.handle, me, query);
      await query(
        `DELETE FROM competitions WHERE (creator_id = $1 AND opponent_id = $2) OR (creator_id = $2 AND opponent_id = $1)`,
        [me.id, other.id],
      );
      // Desistir de um pedido recusado não pode liberar um pedido novo.
      await query(
        `DELETE FROM friendships
         WHERE ((from_id = $1 AND to_id = $2) OR (from_id = $2 AND to_id = $1)) AND status <> 'declined'`,
        [me.id, other.id],
      );
      return;
    }
    case 'createCompetition': return createCompetition(body, me, query, now, notes);
    case 'answerCompetition': {
      if (!isUuid(body.id)) throw new Refused('unknown_competition', 404);
      const accept = body.accept === true;
      const { rows } = await query(
        `UPDATE competitions SET status = $3, starts_at = $4::timestamptz
         WHERE id = $1 AND opponent_id = $2 AND status = 'pending' AND NOT silent
         RETURNING creator_id, metric, days`,
        [body.id, me.id, accept ? 'active' : 'declined', accept ? startDate(body.startsAt, now) : null],
      );
      if (rows.length > 0) {
        notes.push({
          to: rows[0].creator_id as string,
          title: `${me.name} ${accept ? 'aceitou' : 'recusou'} seu convite`,
          body: accept ? `A competição de ${contest(rows[0])} começou.` : `Competição de ${contest(rows[0])}.`,
          url: `/competicao/${body.id}`,
          tag: `competicao-${body.id}`,
        });
      }
      return;
    }
    case 'removeCompetition':
      if (!isUuid(body.id)) throw new Refused('unknown_competition', 404);
      await query(
        'DELETE FROM competitions WHERE id = $1 AND (creator_id = $2 OR (opponent_id = $2 AND NOT silent))',
        [body.id, me.id],
      );
      return;
    case 'subscribe': {
      const s = parseSubscription(body);
      if (!s) throw new Refused('invalid_body', 400);
      await query(
        `INSERT INTO push_subscriptions (endpoint, profile_id, p256dh, auth) VALUES ($1, $2, $3, $4)
         ON CONFLICT (endpoint) DO UPDATE SET profile_id = excluded.profile_id, p256dh = excluded.p256dh, auth = excluded.auth`,
        [s.endpoint, me.id, s.p256dh, s.auth],
      );
      await query(
        `DELETE FROM push_subscriptions WHERE profile_id = $1 AND endpoint NOT IN (
           SELECT endpoint FROM push_subscriptions WHERE profile_id = $1 ORDER BY created_at DESC LIMIT ${MAX_DEVICES})`,
        [me.id],
      );
      return;
    }
    case 'unsubscribe':
      await query('DELETE FROM push_subscriptions WHERE endpoint = $1 AND profile_id = $2', [String(body.endpoint), me.id]);
      return;
    case 'testPush':
      notes.push({ to: me.id, title: 'Notificações funcionando', body: 'É assim que o Corre Aí vai avisar você.', url: '/amigos', tag: TEST_TAG });
      return;
    default:
      throw new Refused('invalid_body', 400);
  }
}

const contest = (r: Row) =>
  `${metricLabel({ metric: r.metric as Metric }).toLowerCase()}, ${durationLabel({ days: Number(r.days) }).toLowerCase()}`;

const friendAccepted = (me: Me, to: string): Note => ({
  to, title: `${me.name} aceitou seu pedido`, body: 'Agora vocês podem competir.',
  url: `/amigo/${me.handle}`, tag: `amigo-${me.handle}`,
});

function place(value: unknown): string | null {
  if (value === undefined) return null;
  if (typeof value !== 'string' || value.trim().length > 40) throw new Refused('invalid_body', 400);
  return value.trim();
}

const PLAIN = (column: string) => `translate(lower(${column}), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn')`;

/**
 * Sem texto, a lista de todos os perfis públicos, em páginas.
 * Com texto: perfis públicos pelo nome ou começo do @; os de "só por @", pelo @ completo; os privados, nunca.
 */
async function search(body: Row, key: string, query: Query): Promise<People> {
  const me = await loadMe(key, query);
  if (!me) throw new Refused('no_profile');
  const text = typeof body.text === 'string' ? body.text.trim().slice(0, 60) : '';
  const offset = Number.isInteger(body.offset) ? Math.min(Math.max(body.offset as number, 0), 100_000) : 0;
  if (text !== '' && text.replace(/^@/, '').length < MIN_SEARCH) throw new Refused('short_search', 400);
  const { rows } = await query(
    `SELECT handle, name, city, state, place_visibility FROM profiles
     WHERE id <> $1 AND (
       (visibility <> 'private' AND handle = $2)
       OR (visibility = 'public' AND ($3 = '' OR starts_with(handle, $2) OR (NOT $4 AND strpos(${PLAIN('name')}, ${PLAIN('$3::text')}) > 0)))
     )
     ORDER BY handle = $2 DESC NULLS LAST, lower(name), handle
     LIMIT ${PAGE + 1} OFFSET $5`,
    [me.id, normalizeHandle(text), text, text.startsWith('@'), offset],
  );
  return { people: rows.slice(0, PAGE).map((r) => person(r)), more: rows.length > PAGE };
}

async function saveProfile(body: Row, key: string, query: Query): Promise<void> {
  const handle = typeof body.handle === 'string' ? normalizeHandle(body.handle) : null;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!handle || name === '' || name.length > 40) throw new Refused('invalid_profile', 400);
  const allowSilent = body.allowSilent !== false;
  const city = place(body.city);
  const state = place(body.state);
  // Um app aberto há tempo pode não mandar os campos novos: nesse caso, nada muda.
  const visibility = body.visibility ?? null;
  const placeVisibility = body.placeVisibility ?? null;
  if (visibility !== null && !VISIBILITIES.some((v) => v.value === visibility)) throw new Refused('invalid_body', 400);
  if (placeVisibility !== null && placeVisibility !== 'everyone' && placeVisibility !== 'friends') {
    throw new Refused('invalid_body', 400);
  }

  const taken = await query('SELECT 1 FROM profiles WHERE handle = $1 AND key_hash <> $2', [handle, key]);
  if (taken.rows.length > 0) throw new Refused('handle_taken');
  const saved = await query(
    `INSERT INTO profiles (key_hash, handle, name, allow_silent, visibility, city, state, place_visibility)
     VALUES ($1, $2, $3, $4, COALESCE($5, 'handle'), COALESCE($6, ''), COALESCE($7, ''), COALESCE($8, 'friends'))
     ON CONFLICT (key_hash) DO UPDATE SET
       handle = excluded.handle, name = excluded.name, allow_silent = excluded.allow_silent,
       visibility = COALESCE($5, profiles.visibility), city = COALESCE($6, profiles.city),
       state = COALESCE($7, profiles.state), place_visibility = COALESCE($8, profiles.place_visibility)
     RETURNING id`,
    [key, handle, name, allowSilent, visibility, city, state, placeVisibility],
  ).catch((e: { code?: string }) => {
    // Duas pessoas escolheram o mesmo @ ao mesmo tempo.
    if (e.code === '23505') throw new Refused('handle_taken');
    throw e;
  });
  if (!allowSilent) {
    await query('DELETE FROM competitions WHERE opponent_id = $1 AND silent', [saved.rows[0].id]);
  }
}

/** Um perfil privado só existe para quem já tem algum laço com ele. */
async function findPerson(value: unknown, me: Me, query: Query): Promise<Me> {
  const handle = typeof value === 'string' ? normalizeHandle(value) : null;
  const { rows } = await query(
    `SELECT id, handle, name, allow_silent FROM profiles p
     WHERE handle = $1 AND (visibility <> 'private' OR id = $2 OR EXISTS (
       SELECT 1 FROM friendships f WHERE (f.from_id = $2 AND f.to_id = p.id) OR (f.from_id = p.id AND f.to_id = $2)
     ))`,
    [handle, me.id],
  );
  if (rows.length === 0) throw new Refused('unknown_handle', 404);
  return rows[0] as Me;
}

async function requestFriend(me: Me, other: Me, query: Query, notes: Note[]): Promise<void> {
  if (other.id === me.id) throw new Refused('self');
  const { rows } = await query('SELECT count(*) AS n FROM friendships WHERE from_id = $1', [me.id]);
  if (Number(rows[0].n) >= MAX_FRIENDSHIPS) throw new Refused('too_many');
  const before = await query(
    'SELECT status, from_id FROM friendships WHERE (from_id = $1 AND to_id = $2) OR (from_id = $2 AND to_id = $1)',
    [me.id, other.id],
  );
  // Se a outra pessoa já tinha pedido, este pedido vale como aceite.
  await query(
    `INSERT INTO friendships (from_id, to_id, status) VALUES ($1, $2, 'pending')
     ON CONFLICT (LEAST(from_id, to_id), GREATEST(from_id, to_id)) DO UPDATE SET
       status = CASE WHEN friendships.to_id = excluded.from_id THEN 'accepted' ELSE friendships.status END`,
    [me.id, other.id],
  );
  // Repetir o pedido não repete o aviso.
  const previous = before.rows[0];
  if (!previous) {
    notes.push({
      to: other.id, title: `${me.name} quer ser seu amigo`, body: `Pedido de @${me.handle}. Toque para responder.`,
      url: '/amigos', tag: `amigo-${me.handle}`,
    });
  } else if (previous.from_id === other.id && previous.status !== 'accepted') {
    notes.push(friendAccepted(me, other.id));
  }
}

/** Começo do dia no fuso de quem usa. O servidor só confere se é mesmo hoje. */
function startDate(value: unknown, now: Date): string {
  const start = typeof value === 'string' ? Date.parse(value) : NaN;
  if (!(start <= now.getTime() + HOUR && start >= now.getTime() - 26 * HOUR)) throw new Refused('invalid_body', 400);
  return new Date(start).toISOString();
}

async function createCompetition(body: Row, me: Me, query: Query, now: Date, notes: Note[]): Promise<void> {
  if (!METRICS.some((m) => m.value === body.metric) || !DURATIONS.some((d) => d.value === body.days)) {
    throw new Refused('invalid_body', 400);
  }
  const other = await findPerson(body.handle, me, query);
  const friends = await query(
    `SELECT 1 FROM friendships
     WHERE status = 'accepted' AND ((from_id = $1 AND to_id = $2) OR (from_id = $2 AND to_id = $1))`,
    [me.id, other.id],
  );
  if (friends.rows.length === 0) throw new Refused('not_friends', 403);
  const silent = body.silent === true;
  if (silent && !other.allow_silent) throw new Refused('silent_off', 403);
  const { rows } = await query('SELECT count(*) AS n FROM competitions WHERE creator_id = $1', [me.id]);
  if (Number(rows[0].n) >= MAX_COMPETITIONS) throw new Refused('too_many');
  await query(
    `INSERT INTO competitions (creator_id, opponent_id, metric, days, silent, status, starts_at, gps_only)
     VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz, $8)`,
    [me.id, other.id, body.metric, body.days, silent, silent ? 'active' : 'pending',
      silent ? startDate(body.startsAt, now) : null, body.gpsOnly === true],
  );
  if (!silent) {
    notes.push({
      to: other.id, title: `${me.name} convidou você para competir`, body: `Vale ${contest(body)}${body.gpsOnly === true ? ', só com GPS' : ''}. Toque para responder.`,
      url: '/amigos', tag: `convite-${me.handle}`,
    });
  }
}

async function loadState(key: string, query: Query, now: Date): Promise<Social> {
  const me = await loadMe(key, query);
  if (!me) return { profile: null, friends: [], incoming: [], outgoing: [], competitions: [], pushKey: null };

  // Só saem daqui somas: nunca trajetos, horários ou anotações.
  const [keys, people, contests] = await Promise.all([
    loadKeys(query),
    query(
      `SELECT p.handle, p.name, p.city, p.state, p.place_visibility, p.allow_silent, f.status, f.from_id = $1 AS mine, s.*
       FROM friendships f
       JOIN profiles p ON p.id = CASE WHEN f.from_id = $1 THEN f.to_id ELSE f.from_id END
       LEFT JOIN LATERAL (
         SELECT
           sum(d) FILTER (WHERE at > $2::timestamptz - interval '7 days') AS week_m,
           sum(t) FILTER (WHERE at > $2::timestamptz - interval '7 days') AS week_s,
           count(*) FILTER (WHERE at > $2::timestamptz - interval '7 days') AS week_n,
           sum(d) FILTER (WHERE at > $2::timestamptz - interval '30 days') AS month_m,
           sum(t) FILTER (WHERE at > $2::timestamptz - interval '30 days') AS month_s,
           count(*) FILTER (WHERE at > $2::timestamptz - interval '30 days') AS month_n,
           max(d) AS longest_m
         FROM (
           SELECT (run->>'distanceM')::float8 AS d, (run->>'durationS')::float8 AS t, (run->>'startedAt')::timestamptz AS at
           FROM sync_runs WHERE key_hash = p.key_hash AND NOT deleted
         ) r
       ) s ON f.status = 'accepted'
       WHERE f.from_id = $1 OR f.to_id = $1
       ORDER BY lower(p.name), p.handle`,
      [me.id, now.toISOString()],
    ),
    query(
      `SELECT c.id, c.metric, c.days, c.silent, c.gps_only, c.status, c.creator_id = $1 AS mine, c.starts_at,
         c.starts_at + c.days * interval '24 hours' AS ends_at,
         o.handle, o.name, a.m AS me_m, a.s AS me_s, a.n AS me_n, b.m AS them_m, b.s AS them_s, b.n AS them_n
       FROM competitions c
       JOIN profiles o ON o.id = CASE WHEN c.creator_id = $1 THEN c.opponent_id ELSE c.creator_id END
       LEFT JOIN LATERAL (
         SELECT sum((run->>'distanceM')::float8) AS m, sum((run->>'durationS')::float8) AS s, count(*) AS n
         FROM sync_runs WHERE key_hash = $2 AND NOT deleted
           AND (run->>'startedAt')::timestamptz >= c.starts_at
           AND (run->>'startedAt')::timestamptz < c.starts_at + c.days * interval '24 hours'
           AND (NOT c.gps_only OR run->>'source' = 'gps')
       ) a ON c.status = 'active'
       LEFT JOIN LATERAL (
         SELECT sum((run->>'distanceM')::float8) AS m, sum((run->>'durationS')::float8) AS s, count(*) AS n
         FROM sync_runs WHERE key_hash = o.key_hash AND NOT deleted
           AND (run->>'startedAt')::timestamptz >= c.starts_at
           AND (run->>'startedAt')::timestamptz < c.starts_at + c.days * interval '24 hours'
           AND (NOT c.gps_only OR run->>'source' = 'gps')
       ) b ON c.status = 'active'
       WHERE c.creator_id = $1 OR (c.opponent_id = $1 AND NOT c.silent AND c.status <> 'declined')
       ORDER BY c.starts_at + c.days * interval '24 hours' DESC NULLS FIRST, c.created_at DESC`,
      [me.id, key],
    ),
  ]);

  const accepted = people.rows.filter((r) => r.status === 'accepted');
  return {
    pushKey: keys.public_key,
    profile: {
      handle: me.handle, name: me.name, allowSilent: me.allow_silent, visibility: me.visibility,
      city: me.city, state: me.state, placeVisibility: me.place_visibility,
    },
    friends: accepted.map((r): Friend => ({
      ...person(r, true), allowsSilent: r.allow_silent as boolean,
      week: totals(r, 'week'), month: totals(r, 'month'), longestM: Number(r.longest_m ?? 0),
    })),
    incoming: people.rows.filter((r) => r.status === 'pending' && !r.mine).map((r) => person(r)),
    // Quem pediu não fica sabendo da recusa: continua como enviado.
    outgoing: people.rows.filter((r) => r.status !== 'accepted' && r.mine).map((r) => person(r)),
    competitions: contests.rows.map((r): Competition => {
      const endsAt = r.ends_at ? new Date(r.ends_at as string) : null;
      return {
        id: r.id as string,
        metric: r.metric as Competition['metric'],
        days: Number(r.days),
        silent: r.silent as boolean,
        gpsOnly: r.gps_only as boolean,
        mine: r.mine as boolean,
        status: r.status === 'active' && endsAt && endsAt <= now ? 'finished' : (r.status as Competition['status']),
        opponent: person(r),
        startsAt: r.starts_at ? new Date(r.starts_at as string).toISOString() : null,
        endsAt: endsAt && endsAt.toISOString(),
        me: totals(r, 'me'),
        them: totals(r, 'them'),
      };
    }),
  };
}
