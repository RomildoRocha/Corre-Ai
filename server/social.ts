import {
  DURATIONS, durationLabel, metricLabel, METRICS, MIN_SEARCH, normalizeHandle, REPORT_REASONS, VISIBILITIES,
  type Competition, type Friend, type Metric, type People, type Person, type PersonProfile, type PlaceVisibility, type ReportReason,
  type Reports, type Social, type Totals, type Visibility,
} from '../src/lib/compete';
import { eliteLevels, trophyLevels } from '../src/lib/achievements';
import { INVITED_MIN_M, isElite } from '../src/lib/elite';
import { medalLevels } from '../src/lib/medals';
import { answerGroup, BLOCKED, createGroup, leaveGroup, loadGroups } from './groups';
import { answerLeague, closeAccount, createLeague, inviteLeague, leaveLeague, loadLeagues, loadOpinions, muteLeague, resizeLeague, saveOpinion } from './leagues';
import type { Run } from '../src/lib/types';
import { accountKey, fail, isUuid, readJson, Refused, startDate, type Query } from './http';
import { loadKeys, parseSubscription, type Note } from './push';
import { loadResults, recordResults } from './results';
import { loadHelping } from './missions';
import { addReceipt, grantElite, listElite, loadReceipts, loadSupport, removeReceipt, saveSupport } from './support';
import { movePhoto, PHOTO, setPhoto } from './photo';
import { cheer, loadFeed, pulse, react, shareRuns } from './live';
import { VALID } from './valid';
import { missionXp, NO_HELPING } from '../src/lib/weekly';
import { totalXp } from '../src/lib/xp';
import { inBrazil } from './brazil';

const MAX_FRIENDSHIPS = 300;
const MAX_COMPETITIONS = 100;
const MAX_DEVICES = 10;
const MAX_REPORTS = 50;
const PAGE = 30;
const REMOVES_CONTESTS = new Set(['deleteProfile', 'removeFriend', 'removeCompetition', 'leaveGroup', 'block', 'report']);
export const TEST_TAG = 'teste';

type Me = { id: string; handle: string; name: string; allow_silent: boolean };
type MyProfile = Me & { suspended: boolean; visibility: Visibility; city: string; state: string; place_visibility: PlaceVisibility; photo: string | null; photo_visibility: PlaceVisibility; share_runs: boolean | null };
type Row = Record<string, unknown>;

const totals = (r: Row, prefix: string): Totals => ({
  distanceM: Number(r[`${prefix}_m`] ?? 0),
  durationS: Number(r[`${prefix}_s`] ?? 0),
  count: Number(r[`${prefix}_n`] ?? 0),
  manual: Number(r[`${prefix}_x`] ?? 0) || undefined,
});
const person = (r: Row, isFriend = false): Person => {
  const place = [r.city, r.state].filter(Boolean).join(', ');
  const visible = place !== '' && (isFriend || r.place_visibility === 'everyone');
  return { handle: r.handle as string, name: r.name as string, ...(visible && { place }), ...(typeof r.photo === 'string' && (isFriend || r.photo_visibility === 'everyone') && { photo: r.photo }), ...(r.elite === true && { elite: true }), ...(typeof r.xp === 'number' && { xp: r.xp }) };
};

type Result = { response: Response; notes: Note[] };

/**
 * Devolve a resposta e os avisos que a ação gerou, para enviar depois.
 * `admin` é o @ de quem cuida das denúncias; ninguém mais pode usar esse @.
 */
export async function handleSocial(req: Request, query: Query, now = new Date(), admin = ''): Promise<Result> {
  const notes: Note[] = [];
  const response = await respond(req, query, now, notes, admin);
  return { response, notes: response.ok ? notes : [] };
}

async function respond(req: Request, query: Query, now: Date, notes: Note[], admin: string): Promise<Response> {
  const key = await accountKey(req, query);
  if (!key) return fail(401, 'invalid_code');
  if (req.method !== 'POST') return fail(405, 'method_not_allowed');
  const body = (await readJson(req)) as Row | null | undefined;
  if (typeof body !== 'object' || body === null) return fail(400, 'invalid_body');

  const account = await query('SELECT 1 FROM sync_accounts WHERE key_hash = $1', [key]);
  if (account.rows.length === 0) return fail(404, 'unknown_code');

  try {
    if (body.action === 'search') return Response.json(await search(body, key, query));
    if (body.action === 'reports') return Response.json(await loadReports(key, query, admin));
    if (body.action === 'administration') {
      const me = await loadMe(key, query);
      if (!me) throw new Refused('no_profile');
      requireAdmin(me, admin);
      return Response.json({ support: await loadSupport(query, true), receipts: await loadReceipts(query), elite: await listElite(query, now), opinions: await loadOpinions(query) });
    }
    if (body.action === 'person') return Response.json(await loadPerson(body, key, query, now));
    if (body.action === 'live') {
      const me = await loadMe(key, query);
      if (!me) throw new Refused('no_profile');
      return Response.json(await pulse(body, me, query, now));
    }
    await act(body, key, query, now, notes, admin);
    return Response.json(await loadState(key, query, now, admin, notes));
  } catch (e) {
    if (e instanceof Refused) return fail(e.status, e.code);
    throw e;
  }
}

async function loadMe(key: string, query: Query): Promise<MyProfile | null> {
  const { rows } = await query(`SELECT id, handle, name, allow_silent, suspended, visibility, city, state, place_visibility, share_runs, ${PHOTO} FROM profiles p WHERE key_hash = $1`, [key]);
  return (rows[0] as MyProfile | undefined) ?? null;
}

async function act(body: Row, key: string, query: Query, now: Date, notes: Note[], admin: string): Promise<void> {
  if (body.action === 'state') return;
  if (body.action === 'saveProfile') return saveProfile(body, key, query, admin, notes);

  const me = await loadMe(key, query);
  if (!me) throw new Refused('no_profile');
  // Apagar uma competição que já acabou não apaga o resultado de ninguém.
  if (REMOVES_CONTESTS.has(String(body.action))) await recordResults(query, now, me.id);

  switch (body.action) {
    case 'deleteProfile':
      await closeAccount(key, query, now);
      await query('DELETE FROM profiles WHERE id = $1', [me.id]);
      return;
    case 'requestFriend':
      if (me.suspended) throw new Refused('suspended', 403);
      return requestFriend(me, await findPerson(body.handle, me, query), query, notes);
    case 'acceptInvite':
      if (me.suspended) throw new Refused('suspended', 403);
      if (!(await acceptInvite(me, body.code, false, query, notes))) throw new Refused('bad_invite', 404);
      return;
    case 'renewInvite':
      await query("UPDATE profiles SET invite_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 12) WHERE id = $1", [me.id]);
      return;
    case 'setPhoto':
      if (me.suspended && body.image !== null) throw new Refused('suspended', 403);
      return setPhoto(body.image, me.id, query);
    case 'shareRuns': return shareRuns(body, me, query);
    case 'cheer': return cheer(me, await findPerson(body.handle, me, query), query, now);
    case 'react': return react(body, me, await findPerson(body.handle, me, query), query, now, notes);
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
      await deleteCompetitions(me, other, query);
      // Desistir de um pedido recusado não pode liberar um pedido novo.
      await query(
        `DELETE FROM friendships
         WHERE ((from_id = $1 AND to_id = $2) OR (from_id = $2 AND to_id = $1)) AND status <> 'declined'`,
        [me.id, other.id],
      );
      await movePhoto([me.id, other.id], query);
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
    case 'createGroup': return createGroup(body, me, query, now, notes);
    case 'answerGroup': return answerGroup(body, me, query, now, notes);
    case 'leaveGroup': return leaveGroup(body, me, query);
    case 'createLeague': return createLeague(body, me, (await loadAwards(me.id, query, now)).elite, query, notes);
    case 'inviteLeague': return inviteLeague(body, me, query, notes);
    case 'answerLeague': return answerLeague(body, me, query, now, notes);
    case 'resizeLeague': return resizeLeague(body, me, query, now, notes);
    case 'leaveLeague': return leaveLeague(body, me, query, now);
    case 'muteLeague': return muteLeague(body, me, query);
    case 'sendOpinion': return saveOpinion(body, me, query);
    case 'removeOpinion':
      requireAdmin(me, admin);
      if (!isUuid(body.id)) throw new Refused('invalid_body', 400);
      await query('DELETE FROM opinions WHERE id = $1', [body.id]);
      return;
    case 'block': return block(me, await findPerson(body.handle, me, query), query);
    case 'unblock':
      await query(
        'DELETE FROM blocks USING profiles p WHERE blocker_id = $1 AND blocked_id = p.id AND p.handle = $2',
        [me.id, normalizeHandle(String(body.handle))],
      );
      return;
    case 'report': return report(body, me, query, notes, admin);
    case 'closeReport':
      requireAdmin(me, admin);
      if (!isUuid(body.id)) throw new Refused('invalid_body', 400);
      await query('UPDATE reports SET closed = TRUE WHERE id = $1', [body.id]);
      return;
    case 'removePhoto':
      requireAdmin(me, admin);
      await query('DELETE FROM profile_photos USING profiles p WHERE profile_id = p.id AND p.handle = $1', [normalizeHandle(String(body.handle))]);
      return;
    case 'grantElite':
      requireAdmin(me, admin);
      // Refaz a conta na hora, para a moldura aparecer ou sumir sem esperar a pessoa abrir o app.
      await loadAwards(await grantElite(body.handle, body.months, query, now, notes), query, now);
      return;
    case 'saveSupport':
      requireAdmin(me, admin);
      return saveSupport(body.page, query);
    case 'addReceipt':
      requireAdmin(me, admin);
      return addReceipt(body.cents, query);
    case 'removeReceipt':
      requireAdmin(me, admin);
      return removeReceipt(body.id, query);
    case 'setSuspended': {
      requireAdmin(me, admin);
      const handle = normalizeHandle(String(body.handle));
      if (handle === admin) throw new Refused('self');
      const { rows } = await query(
        'UPDATE profiles SET suspended = $2 WHERE handle = $1 RETURNING id', [handle, body.suspended === true],
      );
      if (rows.length === 0) throw new Refused('unknown_handle', 404);
      if (body.suspended === true) await query('UPDATE reports SET closed = TRUE WHERE reported_id = $1', [rows[0].id]);
      return;
    }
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

function requireAdmin(me: Me, admin: string): void {
  if (admin === '' || me.handle !== admin) throw new Refused('forbidden', 403);
}

const deleteCompetitions = (a: Me, b: Me, query: Query) =>
  query(
    'DELETE FROM competitions WHERE (creator_id = $1 AND opponent_id = $2) OR (creator_id = $2 AND opponent_id = $1)',
    [a.id, b.id],
  );

/** Desfaz qualquer laço. A partir daqui, um não encontra mais o outro. */
async function block(me: Me, other: Me, query: Query): Promise<void> {
  if (other.id === me.id) throw new Refused('self');
  await query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [me.id, other.id]);
  await movePhoto([me.id, other.id], query);
  await deleteCompetitions(me, other, query);
  await query('DELETE FROM run_reactions WHERE (owner_id = $1 AND from_id = $2) OR (owner_id = $2 AND from_id = $1)', [me.id, other.id]);
  await query(
    'DELETE FROM friendships WHERE (from_id = $1 AND to_id = $2) OR (from_id = $2 AND to_id = $1)',
    [me.id, other.id],
  );
}

async function report(body: Row, me: Me, query: Query, notes: Note[], admin: string): Promise<void> {
  const details = typeof body.details === 'string' ? body.details.trim() : '';
  if (!REPORT_REASONS.some((r) => r.value === body.reason) || details.length > 500) throw new Refused('invalid_body', 400);
  const other = await findPerson(body.handle, me, query);
  if (other.id === me.id) throw new Refused('self');
  const { rows } = await query('SELECT count(*) AS n FROM reports WHERE reporter_id = $1', [me.id]);
  if (Number(rows[0].n) >= MAX_REPORTS) throw new Refused('too_many');
  // Denunciar de novo a mesma pessoa atualiza e reabre a denúncia.
  await query(
    `INSERT INTO reports (reporter_id, reported_id, reported_name, reported_handle, reason, details)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (reporter_id, reported_id) DO UPDATE SET
       reported_name = excluded.reported_name, reported_handle = excluded.reported_handle,
       reason = excluded.reason, details = excluded.details, closed = FALSE, created_at = now()`,
    [me.id, other.id, other.name, other.handle, body.reason, details],
  );
  if (body.block === true) await block(me, other, query);
  const owner = await query('SELECT id FROM profiles WHERE handle = $1', [admin]);
  if (owner.rows.length > 0) {
    notes.push({
      to: owner.rows[0].id as string, title: 'Nova denúncia no Corre Aí', body: `Sobre @${other.handle}. Toque para ver.`,
      url: '/denuncias', tag: 'denuncia',
    });
  }
}

async function loadReports(key: string, query: Query, admin: string): Promise<Reports> {
  const me = await loadMe(key, query);
  if (!me) throw new Refused('no_profile');
  requireAdmin(me, admin);
  const [open, suspended] = await Promise.all([
    query(
      `SELECT r.id, r.reason, r.details, r.created_at, r.reported_name, r.reported_handle,
         p.handle, p.name, ${PHOTO}, w.handle AS by_handle, w.name AS by_name
       FROM reports r JOIN profiles p ON p.id = r.reported_id JOIN profiles w ON w.id = r.reporter_id
       WHERE NOT r.closed ORDER BY r.created_at DESC LIMIT 100`,
      [],
    ),
    query('SELECT handle, name FROM profiles WHERE suspended ORDER BY lower(name), handle', []),
  ]);
  return {
    reports: open.rows.map((r) => ({
      id: r.id as string, reason: r.reason as ReportReason, details: r.details as string,
      createdAt: new Date(r.created_at as string).toISOString(),
      // Quem analisa precisa ver a foto, mesmo que ela seja só para amigos.
      person: person(r, true),
      seenAs: { handle: r.reported_handle as string, name: r.reported_name as string },
      reporter: { handle: r.by_handle as string, name: r.by_name as string },
    })),
    suspended: suspended.rows.map((r) => ({ handle: r.handle as string, name: r.name as string })),
  };
}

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
    `SELECT handle, name, city, state, place_visibility, xp, ${PHOTO} FROM profiles p
     WHERE id <> $1 AND NOT suspended AND NOT ${BLOCKED('$1')} AND (
       (visibility <> 'private' AND handle = $2)
       OR (visibility = 'public' AND ($3 = '' OR starts_with(handle, $2) OR (NOT $4 AND strpos(${PLAIN('name')}, ${PLAIN('$3::text')}) > 0)))
     )
     ORDER BY handle = $2 DESC NULLS LAST, lower(name), handle
     LIMIT ${PAGE + 1} OFFSET $5`,
    [me.id, normalizeHandle(text), text, text.startsWith('@'), offset],
  );
  return { people: rows.slice(0, PAGE).map((r) => person(r)), more: rows.length > PAGE };
}

async function saveProfile(body: Row, key: string, query: Query, admin: string, notes: Note[]): Promise<void> {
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

  const photoVisibility = body.photoVisibility ?? null;
  if (photoVisibility !== null && photoVisibility !== 'everyone' && photoVisibility !== 'friends') throw new Refused('invalid_body', 400);

  const before = await loadMe(key, query);
  if (handle === admin && before?.handle !== admin) throw new Refused('handle_taken');
  const taken = await query('SELECT 1 FROM profiles WHERE handle = $1 AND key_hash <> $2', [handle, key]);
  if (taken.rows.length > 0) throw new Refused('handle_taken');
  const saved = await query(
    `INSERT INTO profiles (key_hash, handle, name, allow_silent, visibility, city, state, place_visibility, photo_visibility)
     VALUES ($1, $2, $3, $4, COALESCE($5, 'handle'), COALESCE($6, ''), COALESCE($7, ''), COALESCE($8, 'friends'), COALESCE($9, 'friends'))
     ON CONFLICT (key_hash) DO UPDATE SET
       handle = excluded.handle, name = excluded.name, allow_silent = excluded.allow_silent,
       visibility = COALESCE($5, profiles.visibility), city = COALESCE($6, profiles.city),
       state = COALESCE($7, profiles.state), place_visibility = COALESCE($8, profiles.place_visibility),
       photo_visibility = COALESCE($9, profiles.photo_visibility)
     RETURNING id`,
    [key, handle, name, allowSilent, visibility, city, state, placeVisibility, photoVisibility],
  ).catch((e: { code?: string }) => {
    // Duas pessoas escolheram o mesmo @ ao mesmo tempo.
    if (e.code === '23505') throw new Refused('handle_taken');
    throw e;
  });
  if (before?.photo_visibility === 'everyone' && photoVisibility === 'friends') await movePhoto([before.id], query);
  if (!allowSilent) {
    await query('DELETE FROM competitions WHERE opponent_id = $1 AND silent', [saved.rows[0].id]);
  }
  // Um convite que não vale mais não impede ninguém de criar o perfil.
  if (!before && body.invite !== undefined) {
    await acceptInvite({ id: saved.rows[0].id as string, handle, name, allow_silent: allowSilent }, body.invite, true, query, notes);
  }
}

/** Um perfil privado só existe para quem já tem algum laço com ele. */
async function findPerson(value: unknown, me: Me, query: Query): Promise<Me> {
  const handle = typeof value === 'string' ? normalizeHandle(value) : null;
  const { rows } = await query(
    `SELECT id, handle, name, allow_silent FROM profiles p
     WHERE handle = $1 AND NOT ${BLOCKED('$2')} AND ((visibility <> 'private' AND NOT suspended) OR id = $2 OR EXISTS (
       SELECT 1 FROM friendships f WHERE (f.from_id = $2 AND f.to_id = p.id) OR (f.from_id = p.id AND f.to_id = $2)
     ))`,
    [handle, me.id],
  );
  if (rows.length === 0) throw new Refused('unknown_handle', 404);
  return rows[0] as Me;
}

/** O perfil que outra pessoa abre. Vale para quem ela pode encontrar; a conta é refeita a cada visita. */
async function loadPerson(body: Row, key: string, query: Query, now: Date): Promise<PersonProfile> {
  const me = await loadMe(key, query);
  if (!me) throw new Refused('no_profile');
  const other = await findPerson(body.handle, me, query);
  const [about, awards] = await Promise.all([
    query(
      `SELECT handle, name, city, state, place_visibility, ${PHOTO}, key_hash = $2 OR EXISTS (
         SELECT 1 FROM friendships f WHERE f.status = 'accepted'
           AND ((f.from_id = $3 AND f.to_id = p.id) OR (f.from_id = p.id AND f.to_id = $3))
       ) AS close FROM profiles p WHERE id = $1`,
      [other.id, key, me.id],
    ),
    loadAwards(other.id, query, now),
  ]);
  if (about.rows.length === 0) throw new Refused('unknown_handle', 404);
  return {
    person: person({ ...about.rows[0], xp: awards.xp, elite: awards.elite }, about.rows[0].close as boolean),
    trophies: awards.trophies, medals: awards.medals,
  };
}

/** Troféus, medalhas e XP de uma pessoa. O XP fica guardado, para os placares não refazerem a conta de todos. */
async function loadAwards(id: string, query: Query, now: Date) {
  const [runs, results, invited, missions] = await Promise.all([
    query(
      `SELECT r.id, r.run->>'startedAt' AS at, r.run->>'distanceM' AS m, r.run->>'durationS' AS s, r.run->>'source' AS source, r.run->>'fastestKmS' AS km
       FROM sync_runs r JOIN profiles p ON p.key_hash = r.key_hash WHERE p.id = $1 AND NOT r.deleted`,
      [id],
    ),
    loadResults(id, query, now),
    loadInvited(id, query),
    loadHelping(id, query, now),
  ]);
  const list = runs.rows.map((r): Run => ({
    id: r.id as string, startedAt: inBrazil(r.at as string).toISOString(), distanceM: Number(r.m), durationS: Number(r.s),
    fastestKmS: r.km === null ? undefined : Number(r.km), note: '', source: r.source === 'gps' ? 'gps' : 'manual',
  }));
  const granted = (await query('SELECT elite_until FROM profiles WHERE id = $1', [id])).rows[0]?.elite_until as string | null | undefined;
  const eliteUntil = granted ? new Date(granted).toISOString() : null;
  const elite = isElite(invited.ran, eliteUntil, now);
  const trophies = { ...trophyLevels(list, inBrazil(now), invited.ran), ...(elite && eliteLevels(list)) };
  const medals = medalLevels(results);
  const xp = totalXp(trophies, medals, missionXp(list, missions, inBrazil(now)));
  await query('UPDATE profiles SET xp = $2, elite = $3 WHERE id = $1 AND (xp, elite) IS DISTINCT FROM ($2, $3)', [id, xp, elite]);
  return { trophies, medals, xp, elite, eliteUntil, results, invited, missions };
}

/** Quem entregou o código já disse sim: a amizade vale na hora. Devolve false se o convite não vale. */
async function acceptInvite(me: Me, code: unknown, isNew: boolean, query: Query, notes: Note[]): Promise<boolean> {
  if (typeof code !== 'string') return false;
  const { rows } = await query(
    `SELECT id, handle, name, allow_silent FROM profiles p
     WHERE invite_code = $1 AND id <> $2 AND visibility <> 'private' AND NOT suspended AND NOT ${BLOCKED('$2')}`,
    [code, me.id],
  );
  if (rows.length === 0) return false;
  const inviter = rows[0] as Me;
  if (isNew) await query('INSERT INTO invites (invited_id, inviter_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [me.id, inviter.id]);
  // Quem já teve um pedido recusado por essa pessoa não entra pelo link.
  const { rows: friends } = await query(
    `INSERT INTO friendships (from_id, to_id, status) VALUES ($1, $2, 'accepted')
     ON CONFLICT (LEAST(from_id, to_id), GREATEST(from_id, to_id)) DO UPDATE SET status = 'accepted'
       WHERE friendships.status = 'pending' OR (friendships.status = 'declined' AND friendships.to_id = excluded.from_id)
     RETURNING 1`,
    [me.id, inviter.id],
  );
  if (friends.length === 0) {
    const { rows: already } = await query(
      `SELECT 1 FROM friendships WHERE status = 'accepted' AND ((from_id = $1 AND to_id = $2) OR (from_id = $2 AND to_id = $1))`,
      [me.id, inviter.id],
    );
    return already.length > 0;
  }
  notes.push({
    to: inviter.id, title: `${me.name} ${isNew ? 'entrou pelo' : 'aceitou'} seu convite`, body: 'Vocês já são amigos no Corre Aí.',
    url: `/amigo/${me.handle}`, tag: `amigo-${me.handle}`,
  });
  return true;
}

/**
 * Quem criou o perfil pelo convite de alguém, e quantos desses já somaram 1 km com GPS.
 * Só os que correram contam para o troféu: criar perfis vazios não adianta.
 */
async function loadInvited(id: string, query: Query): Promise<{ joined: number; ran: number }> {
  const { rows } = await query(
    `SELECT count(*) AS joined, count(*) FILTER (WHERE (
       SELECT sum((run->>'distanceM')::float8) FROM sync_runs r WHERE r.key_hash = p.key_hash AND NOT r.deleted AND ${VALID}
     ) >= ${INVITED_MIN_M}) AS ran FROM invites i JOIN profiles p ON p.id = i.invited_id WHERE i.inviter_id = $1`,
    [id],
  );
  return { joined: Number(rows[0].joined), ran: Number(rows[0].ran) };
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
    `INSERT INTO competitions (creator_id, opponent_id, metric, days, silent, status, starts_at, gps_only, medals)
     VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz, $8, $8)`,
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

async function loadState(key: string, query: Query, now: Date, admin: string, notes: Note[]): Promise<Social> {
  const [me, support] = await Promise.all([loadMe(key, query), loadSupport(query).then((page) => page !== null)]);
  if (!me) {
    return {
      profile: null, friends: [], incoming: [], outgoing: [], competitions: [], groups: [], leagues: [], results: [], blocked: [], suspended: false,
      openReports: null, pushKey: null, inviteCode: null, invited: { joined: 0, ran: 0 }, xp: 0, missions: NO_HELPING, eliteUntil: null, support,
      shareRuns: null, running: [], feed: [], reactions: [],
    };
  }

  // Primeiro, porque fechar a temporada da liga pode trazer medalhas.
  const leagues = await loadLeagues(me, query, now, notes);
  // Antes do resto, para os placares desta resposta já virem com o meu nível de agora.
  const { results, invited, xp, missions, eliteUntil } = await loadAwards(me.id, query, now);

  // Dos outros, só saem somas e, de quem escolheu mostrar, as corridas recentes: nunca trajetos ou anotações.
  const isAdmin = admin !== '' && me.handle === admin;
  const [live, keys, groups, code, blocked, open, people, contests] = await Promise.all([
    loadFeed(me, query, now),
    loadKeys(query),
    loadGroups(me, query, now),
    query('SELECT invite_code FROM profiles WHERE id = $1', [me.id]),
    query(
      'SELECT p.handle, p.name FROM blocks b JOIN profiles p ON p.id = b.blocked_id WHERE b.blocker_id = $1 ORDER BY lower(p.name)',
      [me.id],
    ),
    isAdmin ? query('SELECT count(*) AS n FROM reports WHERE NOT closed', []) : null,
    query(
      `SELECT p.handle, p.name, p.city, p.state, p.place_visibility, p.xp, ${PHOTO}, p.allow_silent, f.status, f.from_id = $1 AS mine, s.*
       FROM friendships f
       JOIN profiles p ON p.id = CASE WHEN f.from_id = $1 THEN f.to_id ELSE f.from_id END
       LEFT JOIN LATERAL (
         SELECT
           sum(d) FILTER (WHERE at > $2::timestamptz - interval '7 days') AS week_m,
           sum(t) FILTER (WHERE at > $2::timestamptz - interval '7 days') AS week_s,
           count(*) FILTER (WHERE at > $2::timestamptz - interval '7 days') AS week_n,
           count(*) FILTER (WHERE by_hand AND at > $2::timestamptz - interval '7 days') AS week_x,
           sum(d) FILTER (WHERE at > $2::timestamptz - interval '30 days') AS month_m,
           sum(t) FILTER (WHERE at > $2::timestamptz - interval '30 days') AS month_s,
           count(*) FILTER (WHERE at > $2::timestamptz - interval '30 days') AS month_n,
           count(*) FILTER (WHERE by_hand AND at > $2::timestamptz - interval '30 days') AS month_x,
           max(d) FILTER (WHERE valid) AS longest_m
         FROM (
           SELECT (run->>'distanceM')::float8 AS d, (run->>'durationS')::float8 AS t, (run->>'startedAt')::timestamptz AS at,
             run->>'source' <> 'gps' AS by_hand, ${VALID} AS valid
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
         o.handle, o.name, o.xp, a.m AS me_m, a.s AS me_s, a.n AS me_n, a.x AS me_x, b.m AS them_m, b.s AS them_s, b.n AS them_n, b.x AS them_x
       FROM competitions c
       JOIN profiles o ON o.id = CASE WHEN c.creator_id = $1 THEN c.opponent_id ELSE c.creator_id END
       LEFT JOIN LATERAL (
         SELECT sum((run->>'distanceM')::float8) AS m, sum((run->>'durationS')::float8) AS s, count(*) AS n, count(*) FILTER (WHERE run->>'source' <> 'gps') AS x
         FROM sync_runs WHERE key_hash = $2 AND NOT deleted
           AND (run->>'startedAt')::timestamptz >= c.starts_at
           AND (run->>'startedAt')::timestamptz < c.starts_at + c.days * interval '24 hours'
           AND (NOT c.gps_only OR ${VALID})
       ) a ON c.status = 'active'
       LEFT JOIN LATERAL (
         SELECT sum((run->>'distanceM')::float8) AS m, sum((run->>'durationS')::float8) AS s, count(*) AS n, count(*) FILTER (WHERE run->>'source' <> 'gps') AS x
         FROM sync_runs WHERE key_hash = o.key_hash AND NOT deleted
           AND (run->>'startedAt')::timestamptz >= c.starts_at
           AND (run->>'startedAt')::timestamptz < c.starts_at + c.days * interval '24 hours'
           AND (NOT c.gps_only OR ${VALID})
       ) b ON c.status = 'active'
       WHERE c.creator_id = $1 OR (c.opponent_id = $1 AND NOT c.silent AND c.status <> 'declined')
       ORDER BY c.starts_at + c.days * interval '24 hours' DESC NULLS FIRST, c.created_at DESC`,
      [me.id, key],
    ),
  ]);

  const accepted = people.rows.filter((r) => r.status === 'accepted');
  return {
    pushKey: keys.public_key,
    groups,
    results,
    invited,
    xp,
    missions,
    eliteUntil,
    support,
    shareRuns: me.share_runs,
    ...live,
    inviteCode: (code.rows[0]?.invite_code as string | undefined) ?? null,
    blocked: blocked.rows.map((r) => ({ handle: r.handle as string, name: r.name as string })),
    suspended: me.suspended,
    openReports: open && Number(open.rows[0].n),
    leagues,
    profile: {
      handle: me.handle, name: me.name, allowSilent: me.allow_silent, visibility: me.visibility,
      city: me.city, state: me.state, placeVisibility: me.place_visibility, photoVisibility: me.photo_visibility, photo: me.photo,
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
