/// <reference types="node" />
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, beforeEach, expect, it } from 'vitest';

import { leaderOf, metersToLead, normalizeHandle, rank, resultText, standing, type Administration, type Person, type PersonProfile, type Profile, type Social, type SocialAction } from '../src/lib/compete';
import { isValid, PACE_LIMITS } from '../src/lib/valid';
import { finishedGroupNotes } from './groups';
import { cleanLive } from './live';
import { deliver, parseSubscription, sendToApp, type Note } from './push';
import { servePhoto } from './photo';
import { finishedNotes, recordFinished, recordResults } from './results';
import { handleSocial } from './social';
import { serveSupport } from './support';
import { handleSync } from './sync';
import { VALID } from './valid';

const db = new PGlite();
const query = (text: string, params: unknown[]) => db.query<Record<string, unknown>>(text, params);
const ANA = 'AAAA1234EFGH5678JKMN';
const BIA = 'BBBB1234EFGH5678JKMN';
const CAIO = 'CCCC1234EFGH5678JKMN';
const NOW = new Date('2026-12-27T15:00:00Z');
const TODAY = '2026-12-27T03:00:00.000Z';

const post = (code: string, body: unknown) =>
  new Request('https://x/', { method: 'POST', headers: { authorization: `Bearer ${code}` }, body: JSON.stringify(body) });
let notes: Note[] = [];
const call = async (code: string, action: SocialAction, now = NOW) => {
  const result = await handleSocial(post(code, action), query, now, 'dona');
  notes.push(...result.notes);
  return result.response;
};
const titles = () => notes.map((n) => n.title);
const ok = async (code: string, action: SocialAction, now = NOW): Promise<Social> => {
  const res = await call(code, action, now);
  expect(res.status, await res.clone().text()).toBe(200);
  return res.json();
};
const refused = async (code: string, action: SocialAction) => (await (await call(code, action)).json()).error;
const addRun = (code: string, id: string, startedAt: string, distanceM: number, durationS: number, source: 'manual' | 'gps' = 'manual') =>
  handleSync(post(code, {
    create: true, goal: null,
    records: [{ id, updatedAt: 1, run: { id, startedAt, distanceM, durationS, note: 'segredo', source } }],
  }), undefined, query);
const profile = (handle: string, more: Partial<Omit<Profile, 'photo'>> = {}): SocialAction => ({
  action: 'saveProfile', handle, name: handle.toUpperCase(), allowSilent: true,
  visibility: 'handle', city: '', state: '', placeVisibility: 'friends', photoVisibility: 'friends', ...more,
});
const find = async (code: string, text: string, offset = 0) => {
  const res = (await handleSocial(post(code, { action: 'search', text, offset }), query, NOW)).response;
  return ((await res.json()) as { people: Person[] }).people;
};
const befriend = async () => {
  await ok(ANA, { action: 'requestFriend', handle: '@Bia' });
  await ok(BIA, { action: 'answerFriend', handle: 'ana', accept: true });
};
const invite = { action: 'createCompetition', handle: 'bia', metric: 'general', days: 3, silent: false, gpsOnly: false, startsAt: TODAY } as const;

beforeAll(async () => {
  const dir = 'netlify/database/migrations/';
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(dir + file, 'utf8'));
}, 30000);
beforeEach(async () => {
  await db.exec('DELETE FROM sync_accounts');
  notes = [];
  for (const [code, handle] of [[ANA, 'ana'], [BIA, 'bia'], [CAIO, 'caio']]) {
    await handleSync(post(code, { create: true, records: [], goal: null }), undefined, query);
    await ok(code, profile(handle));
  }
});

it('não deixa repetir @ e aceita trocar o próprio', async () => {
  expect(await refused(BIA, profile('@ANA'))).toBe('handle_taken');
  expect(await refused(BIA, profile('a b'))).toBe('invalid_profile');
  expect((await ok(BIA, profile('bia.r', { name: 'Bia', allowSilent: false }))).profile)
    .toMatchObject({ handle: 'bia.r', name: 'Bia', allowSilent: false });
  expect(normalizeHandle(' @Ana_1 ')).toBe('ana_1');
});

it('só mostra métricas depois do aceite, e só somas', async () => {
  await addRun(BIA, 'r1', '2026-12-26T10:00:00Z', 5000, 1500);
  await addRun(BIA, 'r2', '2026-12-10T10:00:00Z', 8000, 2700);
  const before = await ok(ANA, { action: 'requestFriend', handle: '@Bia' });
  expect(before).toMatchObject({ friends: [], outgoing: [{ handle: 'bia', name: 'BIA' }] });
  expect((await ok(BIA, { action: 'state' })).incoming).toEqual([{ handle: 'ana', name: 'ANA', xp: 0 }]);
  await ok(BIA, { action: 'answerFriend', handle: 'ana', accept: true });
  const after = await ok(ANA, { action: 'state' });
  expect(after.friends).toEqual([{
    handle: 'bia', name: 'BIA', xp: 0, allowsSilent: true, longestM: 0,
    week: { distanceM: 5000, durationS: 1500, count: 1, manual: 1 }, month: { distanceM: 13000, durationS: 4200, count: 2, manual: 2 },
  }]);
  expect(JSON.stringify(after)).not.toMatch(/segredo|2026-12-26/);
});

it('ninguém aceita o próprio pedido, e recusa não vira insistência', async () => {
  await ok(ANA, { action: 'requestFriend', handle: 'bia' });
  await ok(ANA, { action: 'answerFriend', handle: 'bia', accept: true });
  expect((await ok(ANA, { action: 'state' })).friends).toEqual([]);
  await ok(BIA, { action: 'answerFriend', handle: 'ana', accept: false });
  await ok(ANA, { action: 'removeFriend', handle: 'bia' });
  expect((await ok(ANA, { action: 'requestFriend', handle: 'bia' })).outgoing).toHaveLength(1);
  expect((await ok(BIA, { action: 'state' })).incoming).toEqual([]);
  // Quem recusou pode mudar de ideia.
  expect((await ok(BIA, { action: 'requestFriend', handle: 'ana' })).friends).toHaveLength(1);
});

it('recusa @ desconhecido, a si mesmo e competir com quem não é amigo', async () => {
  expect(await refused(ANA, { action: 'requestFriend', handle: 'ninguem' })).toBe('unknown_handle');
  expect(await refused(ANA, { action: 'requestFriend', handle: 'ana' })).toBe('self');
  expect(await refused(ANA, invite)).toBe('not_friends');
  expect(await refused(ANA, { ...invite, silent: true })).toBe('not_friends');
});

it('o convite começa quando é aceito e conta só o período', async () => {
  await befriend();
  await addRun(ANA, 'cedo', '2026-12-27T09:00:00Z', 5000, 1500);
  await addRun(ANA, 'ontem', '2026-12-26T09:00:00Z', 9000, 3000);
  await addRun(BIA, 'fim', '2026-12-30T02:59:59Z', 6000, 2100);
  await addRun(BIA, 'depois', '2026-12-30T03:00:00Z', 7000, 2100);
  const [sent] = (await ok(ANA, invite)).competitions;
  expect(sent).toMatchObject({ status: 'pending', mine: true, endsAt: null });
  await ok(ANA, { action: 'answerCompetition', id: sent.id, accept: true, startsAt: TODAY });
  expect((await ok(ANA, { action: 'state' })).competitions[0].status).toBe('pending');
  const [c] = (await ok(BIA, { action: 'answerCompetition', id: sent.id, accept: true, startsAt: TODAY })).competitions;
  expect(c).toMatchObject({
    status: 'active', mine: false, endsAt: '2026-12-30T03:00:00.000Z',
    me: { distanceM: 6000, durationS: 2100, count: 1 }, them: { distanceM: 5000, durationS: 1500, count: 1 },
  });
  const later = await ok(ANA, { action: 'state' }, new Date('2026-12-30T03:00:00Z'));
  expect(later.competitions[0].status).toBe('finished');
});

it('a silenciosa só aparece para quem criou e respeita a escolha do amigo', async () => {
  await befriend();
  const [c] = (await ok(ANA, { ...invite, silent: true })).competitions;
  expect(c).toMatchObject({ status: 'active', silent: true });
  expect((await ok(BIA, { action: 'state' })).competitions).toEqual([]);
  await ok(BIA, { action: 'removeCompetition', id: c.id });
  expect((await ok(ANA, { action: 'state' })).competitions).toHaveLength(1);
  await ok(BIA, profile('bia', { allowSilent: false }));
  expect((await ok(ANA, { action: 'state' })).competitions).toEqual([]);
  expect(await refused(ANA, { ...invite, silent: true })).toBe('silent_off');
});

it('terceiros não mexem, e desfazer a amizade encerra tudo', async () => {
  await befriend();
  const [c] = (await ok(ANA, invite)).competitions;
  await ok(CAIO, { action: 'removeCompetition', id: c.id });
  await ok(CAIO, { action: 'answerCompetition', id: c.id, accept: true, startsAt: TODAY });
  expect((await ok(ANA, { action: 'state' })).competitions[0].status).toBe('pending');
  const after = await ok(BIA, { action: 'removeFriend', handle: 'ana' });
  expect(after).toMatchObject({ friends: [], competitions: [] });
});

it('recusa competição inválida', async () => {
  await befriend();
  expect(await refused(ANA, { ...invite, days: 2 })).toBe('invalid_body');
  expect(await refused(ANA, { ...invite, silent: true, startsAt: '2026-12-01T00:00:00Z' })).toBe('invalid_body');
});

it('calcula quem está na frente', () => {
  const a = { distanceM: 10000, durationS: 3600, count: 2 };
  const b = { distanceM: 5000, durationS: 1500, count: 1 };
  const none = { distanceM: 0, durationS: 0, count: 0 };
  expect(standing('general', a, b)).toEqual({ leader: 'me', points: [2, 1] });
  expect(leaderOf('pace', a, b)).toBe('them');
  expect(leaderOf('pace', { distanceM: 400, durationS: 60, count: 1 }, b)).toBe('them');
  expect(standing('distance', none, none).leader).toBe('tie');
});

it('avisa a pessoa certa, uma vez só, e nunca sobre a silenciosa', async () => {
  await ok(ANA, { action: 'requestFriend', handle: 'bia' });
  await ok(ANA, { action: 'requestFriend', handle: 'bia' });
  expect(titles()).toEqual(['ANA quer ser seu amigo']);
  await ok(BIA, { action: 'answerFriend', handle: 'ana', accept: true });
  await ok(BIA, { action: 'answerFriend', handle: 'ana', accept: true });
  const [c] = (await ok(ANA, invite)).competitions;
  await ok(ANA, { ...invite, silent: true });
  await ok(BIA, { action: 'answerCompetition', id: c.id, accept: true, startsAt: TODAY });
  expect(titles()).toEqual([
    'ANA quer ser seu amigo', 'BIA aceitou seu pedido', 'ANA convidou você para competir', 'BIA aceitou seu convite',
  ]);
  expect(notes[0].to).toBe(notes[2].to);
  expect(notes[1].to).toBe(notes[3].to);
  expect(notes[2].body).toBe('Vale geral, 3 dias. Toque para responder.');
});

it('quem foi recusado não gera aviso', async () => {
  await ok(ANA, { action: 'requestFriend', handle: 'bia' });
  await ok(BIA, { action: 'answerFriend', handle: 'ana', accept: false });
  await ok(ANA, { action: 'requestFriend', handle: 'bia' });
  expect(titles()).toEqual(['ANA quer ser seu amigo']);
});

it('manda o resultado uma vez, e o da silenciosa só para quem criou', async () => {
  await befriend();
  await addRun(ANA, 'a', '2026-12-27T09:00:00Z', 5000, 1500);
  const [c] = (await ok(ANA, { ...invite, metric: 'distance' })).competitions;
  await ok(BIA, { action: 'answerCompetition', id: c.id, accept: true, startsAt: TODAY });
  await ok(ANA, { ...invite, metric: 'time', silent: true });
  expect(await finishedNotes(query, NOW)).toEqual([]);
  const end = new Date('2026-12-30T12:08:00Z');
  const sent = await finishedNotes(query, end);
  expect(sent.map((n) => `${n.title} | ${n.body}`).sort()).toEqual([
    'ANA venceu | Fim da competição de distância com ANA.',
    'Você venceu | Fim da competição de distância com BIA.',
    'Você venceu | Fim da competição de tempo de atividade com BIA.',
  ]);
  expect(await finishedNotes(query, end)).toEqual([]);
});

it('entrega nos aparelhos da pessoa e esquece os que saíram', async () => {
  const device = (n: number) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) });
  await ok(ANA, { action: 'subscribe', ...device(1) });
  await ok(ANA, { action: 'subscribe', ...device(2) });
  await ok(BIA, { action: 'subscribe', ...device(3) });
  await ok(ANA, { action: 'testPush' });
  const reached: string[] = [];
  const send = async (s: { endpoint: string }) => { reached.push(s.endpoint.slice(-1)); return s.endpoint.endsWith('2') ? 410 : 201; };
  expect((await deliver(notes, query, send)).sort()).toEqual(['expired', 'sent']);
  expect(reached.sort()).toEqual(['1', '2']);
  reached.length = 0;
  await deliver(notes, query, send);
  expect(reached).toEqual(['1']);
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://exemplo.com/x', 'https://fcm.googleapis.com.exemplo.com/x', 'https://127.0.0.1/x']) {
    expect(parseSubscription({ ...device(1), endpoint })).toBeNull();
  }
  expect((await ok(ANA, { action: 'state' })).pushKey).toMatch(/^[\w-]{87}$/);
});

it('com a opção de GPS, corrida digitada não conta no placar nem no resultado', async () => {
  await befriend();
  await addRun(ANA, 'digitada', '2026-12-27T09:00:00Z', 20000, 5000);
  await addRun(ANA, 'gravada', '2026-12-27T10:00:00Z', 3000, 900, 'gps');
  await addRun(BIA, 'gravada', '2026-12-27T10:00:00Z', 4000, 1300, 'gps');
  notes = [];
  const [c] = (await ok(ANA, { ...invite, metric: 'distance', gpsOnly: true })).competitions;
  expect(notes[0].body).toBe('Vale distância, 3 dias, só com GPS. Toque para responder.');
  const [active] = (await ok(BIA, { action: 'answerCompetition', id: c.id, accept: true, startsAt: TODAY })).competitions;
  expect(active).toMatchObject({ gpsOnly: true, me: { distanceM: 4000 }, them: { distanceM: 3000, count: 1 } });
  const sent = await finishedNotes(query, new Date('2026-12-30T12:08:00Z'));
  expect(sent.map((n) => n.title).sort()).toEqual(['BIA venceu', 'Você venceu']);
  expect(sent.find((n) => n.title === 'Você venceu')?.body).toContain('ANA');
});

it('a busca respeita quem quer ser encontrado', async () => {
  await ok(BIA, profile('bia', { name: 'Beatriz Conceição', visibility: 'public' }));
  expect((await find(ANA, 'conceicao')).map((p) => p.handle)).toEqual(['bia']);
  expect(await find(ANA, '%%%')).toEqual([]);
  expect(await find(BIA, 'beatriz')).toEqual([]);
  await ok(BIA, profile('bia', { name: 'Beatriz Conceição', visibility: 'handle' }));
  expect(await find(ANA, 'beatriz')).toEqual([]);
  expect((await find(ANA, '@Bia')).map((p) => p.handle)).toEqual(['bia']);
  await ok(BIA, profile('bia', { visibility: 'private' }));
  expect(await find(ANA, '@bia')).toEqual([]);
  expect(await refused(ANA, { action: 'requestFriend', handle: 'bia' })).toBe('unknown_handle');
  expect(await refused(ANA, { action: 'answerFriend', handle: 'bia', accept: true })).toBe('unknown_handle');
  // Quem é privado ainda convida, e a outra pessoa consegue responder.
  await ok(BIA, { action: 'requestFriend', handle: 'ana' });
  expect((await ok(ANA, { action: 'answerFriend', handle: 'bia', accept: true })).friends).toHaveLength(1);
});

it('cidade e estado só aparecem para quem a pessoa escolheu', async () => {
  const place = { city: 'Campinas', state: 'SP' };
  await ok(BIA, profile('bia', { ...place, visibility: 'public' }));
  expect(await find(ANA, 'bia')).toEqual([{ handle: 'bia', name: 'BIA', xp: 0 }]);
  expect((await ok(ANA, { action: 'requestFriend', handle: 'bia' })).outgoing).toEqual([{ handle: 'bia', name: 'BIA', xp: 0 }]);
  await ok(BIA, { action: 'answerFriend', handle: 'ana', accept: true });
  expect((await ok(ANA, { action: 'state' })).friends[0].place).toBe('Campinas, SP');
  await ok(BIA, profile('bia', { ...place, placeVisibility: 'everyone' }));
  expect((await find(CAIO, '@bia'))[0].place).toBe('Campinas, SP');
});

it('salvar sem os campos novos não muda a privacidade', async () => {
  await ok(BIA, profile('bia', { visibility: 'private', city: 'Recife' }));
  const old = { action: 'saveProfile', handle: 'bia', name: 'Bia', allowSilent: true } as SocialAction;
  expect((await ok(BIA, old)).profile).toMatchObject({ name: 'Bia', visibility: 'private', city: 'Recife' });
});

it('a lista de pessoas mostra só quem é público, em páginas', async () => {
  await ok(BIA, profile('bia', { visibility: 'public', city: 'Recife' }));
  await ok(CAIO, profile('caio', { visibility: 'private' }));
  expect(await find(ANA, '')).toEqual([{ handle: 'bia', name: 'BIA', xp: 0 }]);
  expect(await find(BIA, '')).toEqual([]);
  await db.exec(`INSERT INTO sync_accounts (key_hash) SELECT 'k' || i FROM generate_series(1, 35) i;
    INSERT INTO profiles (key_hash, handle, name, visibility) SELECT 'k' || i, 'pessoa' || i, 'Pessoa', 'public' FROM generate_series(1, 35) i`);
  const first = await find(ANA, '');
  const second = await find(ANA, '', 30);
  expect([first.length, second.length]).toEqual([30, 6]);
  expect(new Set([...first, ...second].map((p) => p.handle)).size).toBe(36);
});

it('bloquear corta tudo nos dois sentidos, sem avisar', async () => {
  await befriend();
  await ok(ANA, invite);
  await ok(BIA, { ...invite, handle: 'ana', silent: true });
  notes = [];
  const after = await ok(ANA, { action: 'block', handle: 'bia' });
  expect(after).toMatchObject({ friends: [], competitions: [], blocked: [{ handle: 'bia', name: 'BIA' }] });
  expect(await ok(BIA, { action: 'state' })).toMatchObject({ friends: [], competitions: [], blocked: [] });
  expect(notes).toEqual([]);
  expect(await find(BIA, '@ana')).toEqual([]);
  expect(await find(ANA, '@bia')).toEqual([]);
  expect(await refused(BIA, { action: 'requestFriend', handle: 'ana' })).toBe('unknown_handle');
  await ok(BIA, { action: 'unblock', handle: 'ana' });
  expect(await find(BIA, '@ana')).toEqual([]);
  await ok(ANA, { action: 'unblock', handle: 'bia' });
  expect(await find(BIA, '@ana')).toHaveLength(1);
});

it('denúncia chega só a quem administra, que pode suspender e reativar', async () => {
  const report = { action: 'report', handle: 'bia', reason: 'name', details: ' feio ', block: true } as const;
  const list = async (code: string) => (await handleSocial(post(code, { action: 'reports' }), query, NOW, 'dona')).response;
  const DONA = 'DDDD1234EFGH5678JKMN';
  await handleSync(post(DONA, { create: true, records: [], goal: null }), undefined, query);
  // O @ da administração é reservado: aqui ele já existia antes de ser configurado.
  expect(await refused(DONA, profile('dona'))).toBe('handle_taken');
  await handleSocial(post(DONA, profile('dona')), query, NOW);
  await ok(DONA, profile('dona', { name: 'Dona' }));

  await ok(ANA, report);
  expect(titles()).toEqual(['Nova denúncia no Corre Aí']);
  expect((await ok(BIA, { action: 'state' })).openReports).toBeNull();
  expect((await list(BIA)).status).toBe(403);
  expect(await refused(BIA, { action: 'setSuspended', handle: 'ana', suspended: true })).toBe('forbidden');
  expect(await refused(CAIO, { ...report, reason: 'x' as 'name' })).toBe('invalid_body');
  await ok(BIA, profile('bia2', { name: 'Outro nome' }));
  expect((await ok(DONA, { action: 'state' })).openReports).toBe(1);
  expect((await (await list(DONA)).json()).reports).toMatchObject([{
    details: 'feio', person: { handle: 'bia2' }, seenAs: { handle: 'bia', name: 'BIA' }, reporter: { handle: 'ana' },
  }]);

  expect((await ok(DONA, { action: 'setSuspended', handle: 'bia2', suspended: true })).openReports).toBe(0);
  expect(await find(CAIO, '@bia2')).toEqual([]);
  expect((await ok(BIA, { action: 'state' })).suspended).toBe(true);
  expect(await refused(BIA, { action: 'requestFriend', handle: 'caio' })).toBe('suspended');
  await ok(DONA, { action: 'setSuspended', handle: 'bia2', suspended: false });
  expect(await find(CAIO, '@bia2')).toHaveLength(1);
});

const group = { action: 'createGroup', name: 'Domingo', handles: ['bia', 'caio'], metric: 'distance', days: 3, gpsOnly: false, startsAt: TODAY } as const;
const befriendAll = async () => {
  await befriend();
  await ok(ANA, { action: 'requestFriend', handle: 'caio' });
  await ok(CAIO, { action: 'answerFriend', handle: 'ana', accept: true });
};

it('grupo: números só entre quem aceitou, com placar e resultado', async () => {
  await befriendAll();
  await addRun(ANA, 'a', '2026-12-27T09:00:00Z', 5000, 1500);
  await addRun(BIA, 'b', '2026-12-28T09:00:00Z', 8000, 2600);
  await addRun(CAIO, 'c', '2026-12-28T09:00:00Z', 9000, 2600);
  notes = [];
  const [g] = (await ok(ANA, group)).groups;
  expect(titles()).toEqual(['ANA chamou você para um grupo', 'ANA chamou você para um grupo']);
  const [invited] = (await ok(BIA, { action: 'state' })).groups;
  expect(invited.status).toBe('invited');
  expect(invited.members.map((m) => m.totals.distanceM)).toEqual([0, 0, 0]);
  notes = [];
  const [joined] = (await ok(BIA, { action: 'answerGroup', id: g.id, accept: true })).groups;
  expect(titles()).toEqual(['BIA entrou no grupo']);
  // Caio ainda não aceitou: ninguém vê os números dele.
  expect(rank(joined.metric, joined.members).map((m) => [m.handle, m.totals.distanceM, m.place])).toEqual([
    ['bia', 8000, 1], ['ana', 5000, 2], ['caio', 0, null],
  ]);
  const end = new Date('2026-12-30T12:08:00Z');
  expect(await finishedGroupNotes(query, NOW)).toEqual([]);
  expect((await finishedGroupNotes(query, end)).map((n) => n.title)).toEqual(['Você ficou em 1º lugar', 'Você ficou em 2º lugar']);
  expect(await finishedGroupNotes(query, end)).toEqual([]);
  expect((await ok(CAIO, { action: 'state' }, end)).groups).toEqual([]);
  await ok(CAIO, { action: 'answerGroup', id: g.id, accept: true }, end);
  expect((await ok(ANA, { action: 'state' }, end)).groups[0].members.find((m) => m.handle === 'caio')?.accepted).toBe(false);
});

it('grupo: só chama amigos, e só quem criou apaga', async () => {
  await befriend();
  expect(await refused(ANA, group)).toBe('not_friends');
  expect(await refused(ANA, { ...group, handles: [] })).toBe('invalid_body');
  expect(await refused(ANA, { ...group, handles: ['bia'], name: ' ' })).toBe('invalid_body');
  const [g] = (await ok(ANA, { ...group, handles: ['bia', '@BIA'] })).groups;
  await ok(CAIO, { action: 'answerGroup', id: g.id, accept: true });
  await ok(CAIO, { action: 'leaveGroup', id: g.id });
  await ok(BIA, { action: 'leaveGroup', id: g.id });
  expect((await ok(ANA, { action: 'state' })).groups[0].members.map((m) => m.handle)).toEqual(['ana']);
  expect((await ok(ANA, { action: 'leaveGroup', id: g.id })).groups).toEqual([]);
});

it('grupo: quem se bloqueou não vê o nome do outro', async () => {
  await befriendAll();
  await ok(BIA, { action: 'requestFriend', handle: 'caio' });
  const [g] = (await ok(ANA, group)).groups;
  for (const code of [BIA, CAIO]) await ok(code, { action: 'answerGroup', id: g.id, accept: true });
  await ok(BIA, { action: 'block', handle: 'caio' });
  for (const code of [BIA, CAIO]) {
    const names = (await ok(code, { action: 'state' })).groups[0].members.map((m) => m.name);
    expect(names).toContain('Participante');
    expect(names).toContain('ANA');
  }
});

it('placar geral soma um ponto por pessoa superada em cada métrica', () => {
  const run = (distanceM: number, durationS: number) => ({ totals: { distanceM, durationS, count: 1 } });
  const table = rank('general', [run(5000, 1500), run(10000, 3600), run(0, 0), run(3000, 1500)]);
  expect(table.map((m) => [m.totals.distanceM, m.points, m.place])).toEqual([[10000, 8, 1], [5000, 6, 2], [3000, 3, 3], [0, 0, null]]);
  expect(rank('distance', [run(5000, 1), run(5000, 1), run(1000, 1)]).map((m) => m.place)).toEqual([1, 1, 3]);
});

it('avisa também o aplicativo instalado', async () => {
  const token = 'ExponentPushToken[abcdefghij_KLMNOPQRST]';
  expect(parseSubscription({ endpoint: token, p256dh: '', auth: '' })).toEqual({ endpoint: token, p256dh: '', auth: '' });
  expect(parseSubscription({ endpoint: `${token}x`, p256dh: '', auth: '' })).toBeNull();
  await ok(ANA, { action: 'subscribe', endpoint: token, p256dh: '', auth: '' });
  const reply = (data: object, status = 200) => async (_url: unknown, init?: RequestInit) => {
    expect(JSON.parse(String(init?.body))).toMatchObject({ to: token, title: 'Oi', data: { url: '/amigos' }, channelId: 'avisos' });
    return Response.json({ data }, { status });
  };
  const payload = JSON.stringify({ title: 'Oi', body: 'Tudo bem', url: '/amigos', tag: 'a' });
  expect(await sendToApp(token, payload, reply({ status: 'ok', id: '1' }))).toBe(200);
  expect(await sendToApp(token, payload, reply({ status: 'error', details: { error: 'DeviceNotRegistered' } }))).toBe(410);
  expect(await sendToApp(token, payload, reply({ status: 'error', details: { error: 'InvalidCredentials' } }))).toBe(502);
  expect(await sendToApp(token, payload, reply({}, 503))).toBe(503);
  await ok(ANA, { action: 'unsubscribe', endpoint: token });
});

const LATER = new Date('2026-12-30T12:08:00Z');
const duel = async (gpsOnly = true) => {
  const { competitions } = await ok(ANA, { ...invite, metric: 'distance', gpsOnly });
  const id = competitions.find((c) => c.status === 'pending')!.id;
  await ok(BIA, { action: 'answerCompetition', id, accept: true, startsAt: TODAY });
  return id;
};

it('medalhas: o resultado sobrevive à competição apagada, e quem perdeu não foge dele', async () => {
  await befriend();
  await addRun(ANA, 'a', '2026-12-27T10:00:00Z', 5000, 1500, 'gps');
  await addRun(BIA, 'b', '2026-12-27T10:00:00Z', 4000, 1500, 'gps');
  const id = await duel();
  // Logo depois do fim ainda dá tempo de sincronizar.
  expect((await ok(ANA, { action: 'state' }, new Date('2026-12-30T04:00:00Z'))).results).toEqual([]);
  expect((await ok(BIA, { action: 'removeCompetition', id }, new Date('2026-12-30T04:00:00Z'))).results)
    .toMatchObject([{ contestId: id, duel: true, outcome: 'lost', place: 2, rematch: false }]);
  const ana = await ok(ANA, { action: 'state' }, LATER);
  expect(ana.competitions).toEqual([]);
  expect(ana.results).toMatchObject([{ contestId: id, outcome: 'won', place: 1, people: 2 }]);
  await ok(BIA, { action: 'deleteProfile' }, LATER);
  expect((await ok(ANA, { action: 'state' }, LATER)).results).toHaveLength(1);
});

it('medalhas: silenciosa, sem GPS e em andamento não valem', async () => {
  await befriend();
  await addRun(ANA, 'a', '2026-12-27T10:00:00Z', 5000, 1500, 'gps');
  await duel(false);
  await ok(ANA, { ...invite, silent: true, gpsOnly: true });
  const running = await duel();
  await ok(ANA, { action: 'removeCompetition', id: running });
  await recordFinished(query, LATER);
  for (const code of [ANA, BIA]) expect((await ok(code, { action: 'state' }, LATER)).results).toEqual([]);
});

it('medalhas: revanche e grupo', async () => {
  await befriend();
  await addRun(ANA, 'a', '2026-12-27T10:00:00Z', 5000, 1500, 'gps');
  await duel();
  await ok(ANA, { action: 'createGroup', name: 'Turma', handles: ['bia'], metric: 'distance', days: 3, gpsOnly: true, startsAt: TODAY });
  const [g] = (await ok(BIA, { action: 'state' })).groups;
  await ok(BIA, { action: 'answerGroup', id: g.id, accept: true });
  await recordFinished(query, LATER);
  await recordFinished(query, LATER);
  await addRun(BIA, 'b', '2026-12-31T10:00:00Z', 9000, 3000, 'gps');
  const { competitions } = await ok(ANA, { ...invite, metric: 'distance', gpsOnly: true }, LATER);
  const next = competitions.find((c) => c.status === 'pending')!.id;
  await ok(BIA, { action: 'answerCompetition', id: next, accept: true, startsAt: '2026-12-30T03:00:00.000Z' }, LATER);
  const { results } = await ok(BIA, { action: 'state' }, new Date('2027-01-02T13:00:00Z'));
  expect(results).toHaveLength(3);
  expect(results.find((r) => r.contestId === next)).toMatchObject({ outcome: 'won', rematch: true });
  expect(results.find((r) => r.contestId === g.id)).toMatchObject({ duel: false, outcome: 'lost', place: null, people: 2 });
});

it('o perfil mostra os níveis a quem pode encontrar a pessoa, e só os níveis', async () => {
  const open = async (code: string, handle: string) => {
    const res = (await handleSocial(post(code, { action: 'person', handle }), query, NOW)).response;
    return { status: res.status, body: (await res.json()) as PersonProfile };
  };
  // 1h de 1º de dezembro em UTC ainda é 30 de novembro em Brasília.
  await addRun(BIA, 'a', '2026-12-01T01:00:00Z', 6000, 2400, 'gps');
  await addRun(BIA, 'b', '2026-12-10T10:00:00Z', 5000, 1700, 'gps');
  await ok(BIA, profile('bia', { city: 'Campinas', placeVisibility: 'friends' }));
  const seen = await open(ANA, 'bia');
  expect(seen.body.person).toEqual({ handle: 'bia', name: 'BIA', xp: 5 });
  expect(seen.body.trophies).toMatchObject({ Passada: 2, 'Fôlego': 0, Estrada: 0, Largada: 1 });
  expect(Object.values(seen.body.medals)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  expect(JSON.stringify(seen.body)).not.toMatch(/2026|segredo|6000/);
  await addRun(BIA, 'c', '2026-12-20T10:00:00Z', 5000, 1700, 'gps');
  expect((await open(ANA, 'bia')).body.trophies['Fôlego']).toBe(1);

  await ok(BIA, profile('bia', { visibility: 'private', city: 'Campinas' }));
  expect((await open(ANA, 'bia')).status).toBe(404);
  await ok(BIA, { action: 'requestFriend', handle: 'ana' });
  await ok(ANA, { action: 'answerFriend', handle: 'bia', accept: true });
  expect((await open(ANA, 'bia')).body.person.place).toBe('Campinas');
  await ok(BIA, { action: 'block', handle: 'ana' });
  expect((await open(ANA, 'bia')).status).toBe(404);
});

it('o selo de corrida manual aparece para os outros no perfil, nos totais e nos placares', async () => {
  await befriend();
  await addRun(BIA, 'a', '2026-12-27T10:00:00Z', 5000, 1700, 'gps');
  await addRun(BIA, 'b', '2026-12-27T11:00:00Z', 10500, 3700);
  await ok(ANA, { ...invite, metric: 'distance', silent: true });
  await ok(ANA, { action: 'createGroup', name: 'Turma', handles: ['bia'], metric: 'distance', days: 3, gpsOnly: false, startsAt: TODAY });
  await ok(BIA, { action: 'answerGroup', id: (await ok(BIA, { action: 'state' })).groups[0].id, accept: true });
  const { friends, competitions, groups } = await ok(ANA, { action: 'state' });
  expect(friends[0]).toMatchObject({ longestM: 5000, week: { count: 2, manual: 1 }, month: { count: 2, manual: 1 } });
  expect(competitions[0].them).toMatchObject({ count: 2, manual: 1 });
  expect(competitions[0].me.manual).toBeUndefined();
  expect(groups[0].members.find((m) => m.handle === 'bia')?.totals.manual).toBe(1);
  const res = (await handleSocial(post(ANA, { action: 'person', handle: 'bia' }), query, NOW)).response;
  expect(await res.json()).toMatchObject({ trophies: { Passada: 2, Largada: 1 } });
});

it('corrida rápida demais não entra em competição só com GPS, troféu nem maior distância', async () => {
  await befriend();
  await addRun(BIA, 'a', '2026-12-27T10:00:00Z', 5000, 1700, 'gps');
  await addRun(BIA, 'b', '2026-12-27T11:00:00Z', 10000, 1200, 'gps');
  await handleSync(post(BIA, { create: true, goal: null, records: [{ id: 'c', updatedAt: 1, run: {
    id: 'c', startedAt: '2026-12-27T12:00:00Z', distanceM: 21100, durationS: 7000, fastestKmS: 90, note: '', source: 'gps',
  } }] }), undefined, query);
  await ok(ANA, { ...invite, metric: 'distance', silent: true, gpsOnly: true });
  await ok(ANA, { action: 'createGroup', name: 'Turma', handles: ['bia'], metric: 'distance', days: 3, gpsOnly: true, startsAt: TODAY });
  await ok(BIA, { action: 'answerGroup', id: (await ok(BIA, { action: 'state' })).groups[0].id, accept: true });
  const { friends, competitions, groups } = await ok(ANA, { action: 'state' });
  expect(friends[0]).toMatchObject({ longestM: 5000, week: { count: 3 } });
  expect(competitions[0].them).toMatchObject({ distanceM: 5000, count: 1 });
  expect(groups[0].members.find((m) => m.handle === 'bia')?.totals.distanceM).toBe(5000);
  const res = (await handleSocial(post(ANA, { action: 'person', handle: 'bia' }), query, NOW)).response;
  expect(((await res.json()) as PersonProfile).trophies.Passada).toBe(2);
});

it('o banco e o app concordam sobre o que é rápido demais', async () => {
  for (const [distanceM] of PACE_LIMITS) {
    for (const meters of [distanceM || 400, (distanceM || 400) + 1, distanceM + 900]) for (const pace of [93, 95, 129, 131, 148, 150, 154, 156, 157, 159, 167, 169]) {
      const run = { distanceM: meters, durationS: (meters * pace) / 1000, source: 'gps' as const };
      const { rows } = await query(`SELECT ${VALID} AS ok FROM (SELECT $1::jsonb AS run) r`, [JSON.stringify(run)]);
      expect(rows[0].ok, JSON.stringify(run)).toBe(isValid(run));
    }
  }
});

it('convite com código faz a amizade valer na hora, e só quem correu com GPS conta', async () => {
  const ana = await ok(ANA, { action: 'state' });
  const code = ana.inviteCode as string;
  expect(code).toMatch(/^[0-9a-f]{12}$/);
  await ok(CAIO, { action: 'deleteProfile' });
  notes = [];
  // Perfil novo: vira amigo e conta como convidado. Um código errado não impede o perfil.
  let caio = await ok(CAIO, { ...profile('caio'), invite: code } as SocialAction);
  expect(caio.friends.map((f) => f.handle)).toEqual(['ana']);
  expect(titles()).toEqual(['CAIO entrou pelo seu convite']);
  expect((await ok(ANA, { action: 'state' })).invited).toEqual({ joined: 1, ran: 0 });
  // Salvar o perfil de novo, corrida digitada e corrida rápida demais não contam.
  await ok(CAIO, { ...profile('caio'), invite: code } as SocialAction);
  await addRun(CAIO, 'm', TODAY, 5000, 1800);
  await addRun(CAIO, 'r', TODAY, 5000, 300, 'gps');
  expect((await ok(ANA, { action: 'state' })).invited).toEqual({ joined: 1, ran: 0 });
  // Só conta quando as corridas somam 1 km.
  await addRun(CAIO, 'g', TODAY, 600, 240, 'gps');
  expect((await ok(ANA, { action: 'state' })).invited).toEqual({ joined: 1, ran: 0 });
  await addRun(CAIO, 'h', TODAY, 400, 160, 'gps');
  expect((await ok(ANA, { action: 'state' })).invited).toEqual({ joined: 1, ran: 1 });
  const seen = await (await handleSocial(post(CAIO, { action: 'person', handle: 'ana' }), query, NOW)).response.json() as PersonProfile;
  expect(seen.trophies['Pelotão']).toBe(1);

  // Quem já tinha perfil vira amigo, mas não conta.
  const bia = await ok(BIA, { action: 'acceptInvite', code });
  expect(bia.friends.map((f) => f.handle)).toEqual(['ana']);
  expect((await ok(ANA, { action: 'state' })).invited.joined).toBe(1);
  expect(await refused(ANA, { action: 'acceptInvite', code })).toBe('bad_invite');

  // Link trocado, bloqueio e perfil privado: o convite deixa de valer.
  await ok(ANA, { action: 'renewInvite' });
  await ok(BIA, { action: 'removeFriend', handle: 'ana' });
  expect(await refused(BIA, { action: 'acceptInvite', code })).toBe('bad_invite');
  const fresh = (await ok(ANA, { action: 'state' })).inviteCode as string;
  expect(fresh).not.toBe(code);
  await ok(ANA, { action: 'block', handle: 'bia' });
  expect(await refused(BIA, { action: 'acceptInvite', code: fresh })).toBe('bad_invite');
  await ok(ANA, { action: 'unblock', handle: 'bia' });
  await ok(ANA, profile('ana', { visibility: 'private' }));
  expect(await refused(BIA, { action: 'acceptInvite', code: fresh })).toBe('bad_invite');

  // Quem teve o pedido recusado não entra pelo link; apagar o perfil tira da conta.
  await ok(ANA, profile('ana'));
  await ok(BIA, { action: 'requestFriend', handle: 'ana' });
  await ok(ANA, { action: 'answerFriend', handle: 'bia', accept: false });
  expect(await refused(BIA, { action: 'acceptInvite', code: fresh })).toBe('bad_invite');
  caio = await ok(CAIO, { action: 'deleteProfile' });
  expect((await ok(ANA, { action: 'state' })).invited).toEqual({ joined: 0, ran: 0 });
});

it('dez convidados que correram abrem a Elite, que aparece para os amigos e não soma XP', async () => {
  await befriend();
  await addRun(ANA, 'cedo', '2026-12-20T08:00:00.000Z', 5000, 1700, 'gps');
  const code = (await ok(ANA, { action: 'state' })).inviteCode as string;
  const guests = [...'ABCDEFGHJK'].map((letter) => `${letter.repeat(4)}1234EFGH5678JKMP`);
  const seenBy = async () => {
    const person = (await (await handleSocial(post(BIA, { action: 'person', handle: 'ana' }), query, NOW)).response.json()) as PersonProfile;
    return { elite: person.person.elite, aurora: person.trophies.Aurora, xp: person.person.xp, friend: (await ok(BIA, { action: 'state' })).friends[0].elite };
  };
  for (const [i, guest] of guests.entries()) {
    if (i === 9) expect(await seenBy()).toMatchObject({ elite: undefined, aurora: undefined, friend: undefined });
    await handleSync(post(guest, { create: true, records: [], goal: null }), undefined, query);
    await ok(guest, { ...profile(`guest${i}`), invite: code } as SocialAction);
    await addRun(guest, `g${i}`, TODAY, 3000, 1200, 'gps');
  }
  const { xp, invited } = await ok(ANA, { action: 'state' });
  expect(invited.ran).toBe(10);
  // 5h no Brasil. Passada II, Largada I, Flecha I e Pelotão II, sem nada pela Aurora: 3 + 1 + 1 + 3.
  expect(await seenBy()).toEqual({ elite: true, aurora: 1, xp, friend: true });
  expect(xp).toBe(8);
  await ok(guests[0], { action: 'deleteProfile' });
  expect(await seenBy()).toMatchObject({ elite: undefined, aurora: undefined, friend: undefined });
});

it('só quem administra dá Elite pelo @, com prazo, e cuida da página de apoio', async () => {
  await db.exec("UPDATE profiles SET handle = 'dona' WHERE handle = 'caio'");
  await befriend();
  const page = { open: false, key: '123e4567-e12b-12d1-a456-426655440000', name: 'Dona', city: 'Recife', goals: [{ id: 'b', title: 'Loja', detail: '', cents: 1000 }, { id: 'a', title: 'Site', detail: '', cents: 500 }] };
  for (const action of [{ action: 'grantElite', handle: 'ana', months: 3 }, { action: 'saveSupport', page }, { action: 'addReceipt', cents: 5 }, { action: 'removeReceipt', id: 'x' }, { action: 'administration' }] as SocialAction[]) {
    expect(await refused(ANA, action)).toBe('forbidden');
  }
  notes = [];
  await ok(CAIO, { action: 'grantElite', handle: '@Ana', months: 3 });
  expect(notes).toMatchObject([{ title: 'Você é da Elite', body: expect.stringContaining('27 de março de 2027') }]);
  // Os amigos veem a moldura na hora, e o segundo apoio soma ao primeiro.
  expect((await ok(BIA, { action: 'state' })).friends[0].elite).toBe(true);
  await ok(CAIO, { action: 'grantElite', handle: 'ana', months: 1 });
  expect((await ok(ANA, { action: 'state' })).eliteUntil).toBe('2027-04-27T15:00:00.000Z');
  expect(await refused(CAIO, { action: 'grantElite', handle: 'ninguem', months: 3 })).toBe('unknown_handle');
  expect(await refused(CAIO, { action: 'grantElite', handle: 'ana', months: 999 })).toBe('invalid_body');

  // Passado o prazo, some; encerrar tira na hora.
  await ok(ANA, { action: 'state' }, new Date('2027-05-01T12:00:00Z'));
  expect((await ok(BIA, { action: 'state' })).friends[0].elite).toBeUndefined();
  await ok(ANA, { action: 'state' });
  const admin = async () => (await (await call(CAIO, { action: 'administration' } as unknown as SocialAction)).json()) as Administration;
  expect((await admin()).elite.map((g) => g.handle)).toEqual(['ana']);
  await ok(CAIO, { action: 'grantElite', handle: 'ana', months: 0 });
  expect(await admin()).toEqual({ support: null, receipts: [], elite: [], opinions: [] });
  expect((await ok(BIA, { action: 'state' })).friends[0].elite).toBeUndefined();

  // Fechada, só quem administra vê.
  const seen = async () => ((await (await serveSupport(new Request('https://x/'), query)).json()) as { page: unknown }).page;
  await ok(CAIO, { action: 'saveSupport', page });
  expect([await seen(), (await ok(ANA, { action: 'state' })).support, (await admin()).support]).toEqual([null, false, page]);
  await ok(CAIO, { action: 'saveSupport', page: { ...page, open: true } });
  expect([await seen(), (await ok(ANA, { action: 'state' })).support]).toMatchObject([{ open: true, raisedCents: 0, goals: [{ id: 'a', gotCents: 0 }, { id: 'b', gotCents: 0 }] }, true]);

  // Cada Pix fica na meta que ajudou; a página mostra só as somas.
  for (const cents of [400, 300, 200]) await ok(CAIO, { action: 'addReceipt', cents });
  expect(await seen()).toMatchObject({ raisedCents: 900, goals: [{ gotCents: 500, done: true }, { gotCents: 200, done: false }] });
  expect(await seen()).not.toHaveProperty('receipts');
  const wrong = (await admin()).receipts.find((r) => r.cents === 200);
  await ok(CAIO, { action: 'removeReceipt', id: wrong!.id });
  expect(await seen()).toMatchObject({ raisedCents: 700, goals: [{ gotCents: 500 }, { gotCents: 0 }] });
  for (const cents of [0, -5, 1.5]) expect(await refused(CAIO, { action: 'addReceipt', cents })).toBe('invalid_body');
  expect(await refused(CAIO, { action: 'saveSupport', page: { ...page, key: '12345678909' } })).toBe('invalid_support');
});

it('o XP aparece para amigos e nos placares, e some para quem ainda não abriu o app', async () => {
  await befriend();
  await addRun(BIA, 'a', TODAY, 5000, 1700, 'gps');
  // Passada II, Largada I e Flecha I: 1 + 2 + 1 + 1.
  await db.exec("UPDATE profiles SET xp = NULL WHERE handle = 'bia'");
  expect((await ok(ANA, { action: 'state' })).friends[0].xp).toBeUndefined();
  expect((await ok(BIA, { action: 'state' })).xp).toBe(5);
  await ok(ANA, { ...invite, silent: true });
  await ok(ANA, { action: 'createGroup', name: 'Turma', handles: ['bia'], metric: 'distance', days: 3, gpsOnly: false, startsAt: TODAY });
  const ana = await ok(ANA, { action: 'state' });
  expect([ana.xp, ana.friends[0].xp, ana.competitions[0].opponent.xp]).toEqual([0, 5, 5]);
  expect(ana.groups[0].members.map((m) => [m.handle, m.xp])).toEqual([['ana', 0], ['bia', 5]]);
  // Abrir o perfil refaz a conta na hora: Passada III e Fôlego I.
  await addRun(BIA, 'b', TODAY, 10100, 3700, 'gps');
  const res = (await handleSocial(post(ANA, { action: 'person', handle: 'bia' }), query, NOW)).response;
  expect(((await res.json()) as PersonProfile).person.xp).toBe(9);
  expect((await ok(ANA, { action: 'state' })).friends[0].xp).toBe(9);
});

it('diferença de até 1% em distância e ritmo é empate técnico; no tempo, não', () => {
  const run = (distanceM: number, durationS: number) => ({ distanceM, durationS, count: 1 });
  const lead = (a: number, b: number) => leaderOf('distance', run(a, 1), run(b, 1));
  expect([lead(10000, 9950), lead(10000, 9900), lead(10000, 9899), lead(9800, 10000), lead(50, 0)]).toEqual(['tie', 'tie', 'me', 'them', 'me']);
  expect(leaderOf('time', run(1, 3600), run(1, 3599))).toBe('me');
  expect([leaderOf('pace', run(5000, 1500), run(5000, 1510)), leaderOf('pace', run(5000, 1500), run(5000, 1520))]).toEqual(['tie', 'me']);
  // Só o tempo decide: 1 a 0.
  expect(standing('general', run(10000, 3600), run(9950, 3590))).toEqual({ leader: 'me', points: [1, 0] });
  const text = (a: number, b: number, status: 'active' | 'finished') =>
    resultText({ metric: 'distance', status, me: run(a, 1), them: run(b, 1), opponent: { name: 'Bia' } });
  expect([text(10000, 9950, 'active'), text(10000, 9950, 'finished'), text(0, 0, 'active')]).toEqual(['Empate técnico', 'Terminou em empate técnico', 'Empatados']);
  // O que o placar diz que falta é mesmo o bastante.
  const need = metersToLead(run(9950, 1), run(10000, 1));
  expect([need, lead(9950 + need, 10000), lead(9950 + need - 10, 10000)]).toEqual([160, 'me', 'tie']);
  // A margem conta do melhor da colocação, sem se esticar de um em um.
  const places = (...m: number[]) => rank('distance', m.map((d) => ({ totals: run(d, 1) }))).map((r) => r.place);
  expect(places(10000, 9920, 9850, 9000)).toEqual([1, 1, 3, 4]);
  expect(places(10000, 0)).toEqual([1, null]);
});

it('empate técnico: ninguém vence o duelo, e no grupo os dois dividem o primeiro lugar', async () => {
  await befriend();
  await ok(ANA, { ...invite, metric: 'distance', gpsOnly: true, days: 1 });
  const [duel] = (await ok(BIA, { action: 'state' })).competitions;
  await ok(BIA, { action: 'answerCompetition', id: duel.id, accept: true, startsAt: TODAY });
  await ok(ANA, { action: 'createGroup', name: 'Turma', handles: ['bia'], metric: 'distance', days: 1, gpsOnly: true, startsAt: TODAY });
  await ok(BIA, { action: 'answerGroup', id: (await ok(BIA, { action: 'state' })).groups[0].id, accept: true });
  await addRun(ANA, 'a', TODAY, 10000, 3600, 'gps');
  await addRun(BIA, 'b', TODAY, 9950, 3600, 'gps');
  await recordResults(query, new Date('2099-01-01T00:00:00Z'));
  const { rows } = await db.query<{ duel: boolean; outcome: string; place: number }>('SELECT duel, outcome, place FROM results ORDER BY duel');
  expect(rows).toEqual([
    { duel: false, outcome: 'won', place: 1 }, { duel: false, outcome: 'won', place: 1 },
    { duel: true, outcome: 'tied', place: 1 }, { duel: true, outcome: 'tied', place: 1 },
  ]);
});

const live = async (code: string, running: boolean, now: Date, startedAt = '2026-12-27T14:42:00.000Z') =>
  (await handleSocial(post(code, { action: 'live', startedAt, running }), query, now)).response.json() as Promise<{ cheers: string[] }>;
const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

it('amigos só veem quem corre, e as corridas dele, se a pessoa deixar', async () => {
  await befriend();
  await ok(CAIO, profile('caio'));
  await addRun(BIA, 'a', TODAY, 5000, 1700, 'gps');
  expect((await ok(BIA, { action: 'state' })).shareRuns).toBeNull();
  await live(BIA, true, NOW);
  const hidden = await ok(ANA, { action: 'state' });
  expect([hidden.running, hidden.feed]).toEqual([[], []]);

  expect((await ok(BIA, { action: 'shareRuns', share: true })).shareRuns).toBe(true);
  await live(BIA, true, NOW);
  const seen = await ok(ANA, { action: 'state' });
  expect(seen.running).toEqual([{ person: { handle: 'bia', name: 'BIA', xp: 5 }, minutes: 18, cheered: false }]);
  expect(seen.feed).toEqual([{ id: 'bia/a', run: 'a', reactions: {}, myReaction: null, person: { handle: 'bia', name: 'BIA', xp: 5 }, startedAt: TODAY, distanceM: 5000, durationS: 1700, manual: false }]);
  expect(JSON.stringify(seen)).not.toContain('segredo');
  // Quem não é amigo não vê, nem quem corre se vê na própria lista.
  for (const code of [CAIO, BIA]) expect((await ok(code, { action: 'state' })).running).toEqual([]);

  // Sem sinal, some sozinha; e some na hora em que para ou desliga a opção.
  expect((await ok(ANA, { action: 'state' }, later(8))).running).toEqual([]);
  await live(BIA, true, later(9));
  expect((await ok(ANA, { action: 'state' }, later(9))).running).toHaveLength(1);
  await live(BIA, false, later(10));
  expect((await ok(ANA, { action: 'state' }, later(10))).running).toEqual([]);
  await live(BIA, true, later(11));
  await ok(BIA, { action: 'shareRuns', share: false });
  const off = await ok(ANA, { action: 'state' }, later(11));
  expect([off.running, off.feed]).toEqual([[], []]);
  // Um horário inventado não vale.
  expect((await handleSocial(post(BIA, { action: 'live', startedAt: '2020-01-01T00:00:00Z', running: true }), query, NOW)).response.status).toBe(400);
});

it('um incentivo por amigo em cada corrida, mesmo parando e voltando', async () => {
  await befriend();
  await ok(CAIO, profile('caio'));
  await ok(BIA, { action: 'shareRuns', share: true });
  expect(await refused(ANA, { action: 'cheer', handle: 'bia' })).toBe('not_running');
  await live(BIA, true, NOW);
  expect((await ok(ANA, { action: 'cheer', handle: 'bia' })).running[0].cheered).toBe(true);
  await ok(ANA, { action: 'cheer', handle: 'bia' });
  expect(await refused(CAIO, { action: 'cheer', handle: 'bia' })).toBe('not_running');
  expect((await live(BIA, true, later(2))).cheers).toEqual(['ANA']);
  expect((await live(BIA, false, later(3))).cheers).toEqual([]);
  // A mesma corrida, retomada: o incentivo já foi usado.
  await live(BIA, true, later(4));
  expect((await ok(ANA, { action: 'cheer', handle: 'bia' })).running[0].cheered).toBe(true);
  expect((await live(BIA, true, later(5))).cheers).toEqual([]);
  // Outra corrida.
  await live(BIA, true, later(6), '2026-12-27T15:05:00.000Z');
  expect((await ok(ANA, { action: 'state' }, later(6))).running[0].cheered).toBe(false);
  await ok(ANA, { action: 'cheer', handle: 'bia' }, later(6));
  expect((await live(BIA, true, later(7), '2026-12-27T15:05:00.000Z')).cheers).toEqual(['ANA']);
  await cleanLive(query, later(8));
  expect((await query('SELECT 1 FROM cheers', [])).rows).toHaveLength(2);
  await cleanLive(query, later(3 * 24 * 60));
  for (const table of ['cheers', 'live_runs']) expect((await query(`SELECT 1 FROM ${table}`, [])).rows).toEqual([]);
  await live(BIA, true, later(9), '2026-12-27T15:05:00.000Z');
  await ok(ANA, { action: 'block', handle: 'bia' });
  expect((await ok(ANA, { action: 'state' }, later(9))).running).toEqual([]);
});

it('uma reação por amigo em cada corrida, que dá para trocar e tirar sem repetir o aviso', async () => {
  await befriend();
  await ok(CAIO, profile('caio'));
  await addRun(BIA, 'a', TODAY, 5200, 1700, 'gps');
  const react = (kind: 'clap' | 'fire' | null, run = 'a'): SocialAction => ({ action: 'react', handle: 'bia', run, kind });
  // Quem não mostra as corridas não recebe reação.
  expect(await refused(ANA, react('clap'))).toBe('unknown_run');
  await ok(BIA, { action: 'shareRuns', share: true });
  notes = [];
  expect((await ok(ANA, react('clap'))).feed[0]).toMatchObject({ reactions: { clap: 1 }, myReaction: 'clap' });
  expect(notes).toMatchObject([{ title: 'ANA reagiu à sua corrida', body: '👏 nos seus 5,20 km. Toque para ver.', url: '/corrida/a' }]);
  expect((await ok(BIA, { action: 'state' })).reactions).toEqual([{ run: 'a', name: 'ANA', kind: 'clap' }]);
  expect((await ok(ANA, react('fire'))).feed[0]).toMatchObject({ reactions: { fire: 1 }, myReaction: 'fire' });
  expect((await ok(ANA, react(null))).feed[0]).toMatchObject({ reactions: {}, myReaction: null });
  await ok(ANA, react('clap'));
  expect(notes).toHaveLength(1);

  expect(await refused(ANA, react('clap', 'outra'))).toBe('unknown_run');
  expect(await refused(CAIO, react('clap'))).toBe('unknown_run');
  expect(await refused(ANA, { ...react('clap'), kind: 'odio' } as unknown as SocialAction)).toBe('invalid_body');
  await cleanLive(query, NOW);
  expect((await ok(BIA, { action: 'state' })).reactions).toHaveLength(1);
  await ok(BIA, { action: 'block', handle: 'ana' });
  expect((await ok(BIA, { action: 'state' })).reactions).toEqual([]);
});

it('missões: as corridas da semana dão XP, e a dos amigos começa na semana seguinte', async () => {
  const at = (day: number) => new Date(Date.UTC(2026, 11, day, 15));
  await ok(ANA, profile('ana'), at(28));
  await ok(BIA, profile('bia'), at(28));
  await befriend();
  // Sem ninguém que mostre as corridas, não há missão com amigos.
  expect((await ok(ANA, { action: 'state' }, at(28))).missions).toEqual({ friendsSince: null, helped: [] });
  await ok(BIA, { action: 'shareRuns', share: true }, at(28));
  const first = (await ok(ANA, { action: 'state' }, at(28))).missions.friendsSince;
  expect(first).toBeGreaterThan(2900);
  await addRun(BIA, 'b', at(28).toISOString(), 5000, 2000, 'gps');
  const react = (kind: 'clap' | 'fire' | null): SocialAction => ({ action: 'react', handle: 'bia', run: 'b', kind });
  expect((await ok(ANA, react('clap'), at(29))).missions.helped).toEqual([]);

  // 4 de janeiro, segunda: a missão vale, uma vez por semana, e tirar a reação não desfaz.
  const before = await ok(ANA, { action: 'state' }, at(35));
  const after = await ok(ANA, react('fire'), at(35));
  expect(after.missions).toEqual({ friendsSince: first, helped: [Number(first) + 1] });
  expect(after.xp).toBe(before.xp + 1);
  expect((await ok(ANA, react(null), at(36))).xp).toBe(after.xp);

  // Duas corridas com GPS na semana: as outras duas missões também.
  await addRun(ANA, 'x', at(35).toISOString(), 6000, 2400, 'gps');
  await addRun(ANA, 'y', at(36).toISOString(), 6000, 2400, 'gps');
  const done = await ok(ANA, { action: 'state' }, at(37));
  const again = await ok(ANA, { action: 'state' }, at(50));
  expect(again.xp).toBe(done.xp);
  // Se Bia para de mostrar, o que já foi feito continua valendo.
  await ok(BIA, { action: 'shareRuns', share: false }, at(37));
  expect(await ok(ANA, { action: 'state' }, at(37))).toMatchObject({ xp: done.xp, missions: { friendsSince: null, helped: [Number(first) + 1] } });
});

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7), Buffer.from([0xff, 0xd9])]).toString('base64');

it('a foto começa só para amigos, e quem escolhe abre para todos', async () => {
  const mine = (await ok(ANA, { action: 'setPhoto', image: JPEG })).profile!.photo!;
  await ok(ANA, profile('ana', { visibility: 'public' }));
  expect((await find(BIA, 'ana'))[0].photo).toBeUndefined();
  const res = await servePhoto(mine, query);
  expect(res.headers.get('content-type')).toBe('image/jpeg');
  expect(Buffer.from(await res.arrayBuffer()).toString('base64')).toBe(JPEG);
  await ok(ANA, profile('ana', { visibility: 'public', photoVisibility: 'everyone' }));
  expect((await find(BIA, 'ana'))[0].photo).toBe(mine);
  // Voltar atrás muda o endereço: o antigo não abre mais.
  const closed = (await ok(ANA, profile('ana', { photoVisibility: 'friends' }))).profile!.photo!;
  expect(closed).not.toBe(mine);
  expect((await servePhoto(mine, query)).status).toBe(404);
  await befriend();
  expect((await ok(BIA, { action: 'state' })).friends[0].photo).toBe(closed);
  const theirs = (await ok(BIA, { action: 'setPhoto', image: JPEG })).profile!.photo!;
  await ok(ANA, { action: 'removeFriend', handle: 'bia' });
  expect((await servePhoto(theirs, query)).status).toBe(404);
  expect((await servePhoto(closed, query)).status).toBe(404);
});

it('recusa o que não é foto, troca, remove e apaga com o perfil', async () => {
  for (const image of ['', 'oi', Buffer.from('<svg onload=alert(1)>'.repeat(20)).toString('base64'), JPEG.repeat(2000)]) {
    expect(await refused(ANA, { action: 'setPhoto', image })).toBe('bad_photo');
  }
  const one = (await ok(ANA, { action: 'setPhoto', image: JPEG })).profile!.photo!;
  const two = (await ok(ANA, { action: 'setPhoto', image: JPEG })).profile!.photo!;
  expect((await servePhoto(one, query)).status).toBe(404);
  await ok(ANA, { action: 'deleteProfile' });
  expect((await servePhoto(two, query)).status).toBe(404);
  await ok(BIA, { action: 'setPhoto', image: JPEG });
  expect((await ok(BIA, { action: 'setPhoto', image: null })).profile!.photo).toBeNull();
  expect((await servePhoto('../x', query)).status).toBe(404);
});

it('só quem administra remove a foto de outra pessoa', async () => {
  await ok(ANA, { action: 'setPhoto', image: JPEG });
  await ok(BIA, { action: 'report', handle: 'ana', reason: 'photo', details: '', block: false });
  expect(await refused(BIA, { action: 'removePhoto', handle: 'ana' })).toBe('forbidden');
  expect((await ok(ANA, { action: 'state' })).profile!.photo).not.toBeNull();
  await query("UPDATE profiles SET handle = 'dona' WHERE handle = 'caio'", []);
  await ok(CAIO, { action: 'removePhoto', handle: 'ana' });
  expect((await ok(ANA, { action: 'state' })).profile!.photo).toBeNull();
});
