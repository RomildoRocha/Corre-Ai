/// <reference types="node" />
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, beforeEach, expect, it } from 'vitest';

import type { Administration, Social, SocialAction } from '../src/lib/compete';
import type { League } from '../src/lib/league';
import { leagueNotes } from './leagues';
import type { Note } from './push';
import { handleSocial } from './social';
import { handleSync } from './sync';

const db = new PGlite();
const query = (text: string, params: unknown[]) => db.query<Record<string, unknown>>(text, params);
const NAMES = ['ana', 'bia', 'caio', 'davi', 'eva', 'fabi', 'gui'];
const code = (name: string) => `${name.toUpperCase().replace(/[ILOU]/g, 'X').padEnd(4, 'Z')}1234EFGH5678JKMN`;
const NOW = new Date('2027-01-06T12:00:00Z');
const START = '2027-01-11T03:00:00.000Z';
/** Um instante a tantos dias do começo, ao meio-dia de Brasília. */
const day = (n: number, hour = 15) => new Date(Date.UTC(2027, 0, 11 + n, hour));

let notes: Note[] = [];
const post = (name: string, body: unknown) => new Request('https://x/', { method: 'POST', headers: { authorization: `Bearer ${code(name)}` }, body: JSON.stringify(body) });
const call = async (name: string, action: SocialAction, now = NOW) => {
  const result = await handleSocial(post(name, action), query, now, 'dona');
  notes.push(...result.notes);
  return result.response;
};
const ok = async (name: string, action: SocialAction, now = NOW): Promise<Social> => {
  const res = await call(name, action, now);
  expect(res.status, await res.clone().text()).toBe(200);
  return res.json();
};
const refused = async (name: string, action: SocialAction, now = NOW) => ((await (await call(name, action, now)).json()) as { error?: string }).error;
const league = async (name: string, now = NOW): Promise<League> => (await ok(name, { action: 'state' }, now)).leagues[0];
let runs = 0;
const addRun = (name: string, at: Date, km: number, pace = 360, source = 'gps') => {
  const id = `r${++runs}`;
  return handleSync(post(name, { records: [{ id, updatedAt: 1, run: { id, startedAt: at.toISOString(), distanceM: km * 1000, durationS: km * pace, note: '', source } }], goal: null }), undefined, query);
};
const sendTo = (list: Note[], id: unknown) => list.filter((n) => n.to === id).map((n) => n.title);
const idOf = async (name: string) => (await query('SELECT id FROM profiles WHERE handle = $1', [name])).rows[0].id as string;

beforeAll(async () => {
  const dir = 'netlify/database/migrations/';
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(dir + file, 'utf8'));
}, 30000);
beforeEach(async () => {
  await db.exec('DELETE FROM sync_accounts; DELETE FROM leagues');
  notes = [];
  for (const name of [...NAMES, 'dona']) {
    await handleSync(post(name, { create: true, records: [], goal: null }), undefined, query);
    if (name !== 'dona') await ok(name, { action: 'saveProfile', handle: name, name, allowSilent: true, visibility: 'handle', city: '', state: '', placeVisibility: 'friends', photoVisibility: 'friends' });
  }
  await query("INSERT INTO profiles (key_hash, handle, name) SELECT key_hash, 'dona', 'Dona' FROM sync_accounts a WHERE NOT EXISTS (SELECT 1 FROM profiles p WHERE p.key_hash = a.key_hash)", []);
  for (const name of NAMES.slice(1)) {
    await ok('ana', { action: 'requestFriend', handle: name });
    await ok(name, { action: 'answerFriend', handle: 'ana', accept: true });
  }
  await query("UPDATE profiles SET elite_until = '2030-01-01' WHERE handle = 'ana'", []);
  notes = [];
}, 30000);

const create = async (handles = NAMES.slice(1, 6), size = 6) => (await ok('ana', { action: 'createLeague', name: 'Pista', size, handles })).leagues[0];
const fill = async () => {
  const { id } = await create();
  for (const name of NAMES.slice(1, 6)) await ok(name, { action: 'answerLeague', id, accept: true });
  notes = [];
  return id;
};

it('só a Elite cria, com amigos, e qualquer convidado entra', async () => {
  expect(await refused('bia', { action: 'createLeague', name: 'X', size: 6, handles: ['ana'] })).toBe('elite_only');
  expect(await refused('ana', { action: 'createLeague', name: 'X', size: 7, handles: [] })).toBe('invalid_body');
  expect(await refused('ana', { action: 'createLeague', name: 'X', size: 6, handles: ['ninguem'] })).toBe('not_friends');
  const l = await create();
  expect(l).toMatchObject({ status: 'waiting', mine: true, size: 6, startsAt: null });
  expect(notes).toHaveLength(5);
  const invited = await league('bia');
  expect(invited.status).toBe('invited');
  expect(invited.members.map((m) => m.name)).toEqual(['ana']);
  expect(await refused('gui', { action: 'answerLeague', id: l.id, accept: true })).toBe('unknown_league');
});

it('começa na segunda depois de completar, e não cabe mais ninguém', async () => {
  const { id } = await create(NAMES.slice(1));
  for (const name of NAMES.slice(1, 5)) await ok(name, { action: 'answerLeague', id, accept: true });
  expect((await league('ana')).status).toBe('waiting');
  notes = [];
  await ok('fabi', { action: 'answerLeague', id, accept: true });
  expect(await league('ana')).toMatchObject({ status: 'scheduled', startsAt: START });
  expect(notes.filter((n) => n.title === 'A liga vai começar')).toHaveLength(6);
  expect(await refused('gui', { action: 'answerLeague', id, accept: true })).toBe('league_full');
  // Sair antes de começar é livre, e a liga volta a esperar.
  expect((await ok('fabi', { action: 'leaveLeague', id })).leagues).toEqual([]);
  expect(await league('ana')).toMatchObject({ status: 'waiting', startsAt: null });
});

it('diminui para o tamanho de quem já entrou', async () => {
  const { id } = await create(NAMES.slice(1, 6), 10);
  for (const name of NAMES.slice(1, 6)) await ok(name, { action: 'answerLeague', id, accept: true });
  expect(await refused('bia', { action: 'resizeLeague', id, size: 6 })).toBe('invalid_body');
  expect((await ok('ana', { action: 'resizeLeague', id, size: 6 })).leagues[0]).toMatchObject({ size: 6, status: 'scheduled' });
});

it('soma só GPS de 1 km ou mais, com uma corrida por dia', async () => {
  await fill();
  await addRun('ana', day(0), 5);
  await addRun('ana', day(0, 20), 2);
  // 23h30 de Brasília: ainda é o mesmo dia.
  await addRun('ana', new Date('2027-01-12T02:30:00Z'), 1);
  await addRun('ana', day(1), 0.9);
  await addRun('ana', day(1), 8, 360, 'manual');
  await addRun('ana', day(1), 8, 60);
  await addRun('ana', day(-1), 9);
  await addRun('ana', day(7), 4);
  const me = (await league('bia', day(8))).members.find((m) => m.handle === 'ana');
  expect(me?.weeks.map((w) => [w.distanceM, w.runs])).toEqual([[8000, 1], [4000, 1], [0, 0], [0, 0]]);
});

it('fecha a temporada uma vez, separa as séries, dá medalha e avisa', async () => {
  const id = await fill();
  for (const [i, name] of NAMES.slice(0, 6).entries()) await addRun(name, day(1), 12 - i);
  expect((await league('ana', day(28, 4))).status).toBe('closing');
  await ok('bia', { action: 'muteLeague', id, muted: true }, day(20));
  notes = [];
  const sent = [...await leagueNotes(query, day(28, 13)), ...await leagueNotes(query, day(28, 13))];
  expect(sent.map((n) => n.title).sort()).toEqual([
    'Você começa na Série A', 'Você começa na Série B', 'Você começa na Série B', 'Você começa na Série B', 'Você é campeão da liga',
    // A segunda execução do robô já é o lembrete da nova semana.
    ...Array(5).fill('A liga começou'),
  ].sort());
  const now = await league('ana', day(29));
  expect(now).toMatchObject({ cycle: 2, status: 'active', startsAt: '2027-02-08T03:00:00.000Z' });
  expect(now.members.map((m) => [m.handle, m.series])).toEqual([['ana', 1], ['bia', 1], ['caio', 1], ['davi', 2], ['eva', 2], ['fabi', 2]]);
  expect(now.last?.rows.map((r) => [r.person?.handle, r.place, r.to])).toEqual([['ana', 1, 1], ['bia', 2, 1], ['caio', 3, 1], ['davi', 4, 2], ['eva', 5, 2], ['fabi', 6, 2]]);
  const { results } = await ok('ana', { action: 'state' }, day(29));
  expect(results).toMatchObject([{ duel: false, outcome: 'won', place: 1, people: 6 }]);
});

it('na segunda temporada, um cai e um sobe', async () => {
  await fill();
  for (const [i, name] of NAMES.slice(0, 6).entries()) await addRun(name, day(1), 12 - i);
  await leagueNotes(query, day(28, 13));
  for (const [i, name] of NAMES.slice(0, 6).entries()) await addRun(name, day(30), 12 - i);
  const sent = await leagueNotes(query, day(56, 13));
  expect(sendTo(sent, await idOf('davi'))).toEqual(['Você subiu para a Série A']);
  expect(sendTo(sent, await idOf('caio'))).toEqual(['Você vai para a Série B']);
  expect(sendTo(sent, await idOf('ana'))).toEqual(['Você é campeão da liga']);
  expect((await league('ana', day(57))).members.filter((m) => m.series === 1).map((m) => m.handle)).toEqual(['ana', 'bia', 'davi']);
});

it('durante a temporada, a saída fica para o fim, e dá para desistir', async () => {
  const id = await fill();
  await addRun('bia', day(1), 9);
  expect((await ok('bia', { action: 'leaveLeague', id }, day(2))).leagues[0].leaving).toBe(true);
  expect((await ok('bia', { action: 'leaveLeague', id, stay: true }, day(2))).leagues[0].leaving).toBe(false);
  await ok('bia', { action: 'leaveLeague', id }, day(3));
  await leagueNotes(query, day(28, 13));
  expect((await ok('bia', { action: 'state' }, day(29))).leagues).toEqual([]);
  // Com 5 pessoas, espera completar 6; quem entra começa a próxima temporada.
  expect(await league('ana', day(29))).toMatchObject({ cycle: 2, status: 'waiting', startsAt: null });
  await ok('ana', { action: 'inviteLeague', id, handles: ['gui'] }, day(29));
  expect((await ok('gui', { action: 'answerLeague', id, accept: true }, day(29))).leagues[0]).toMatchObject({ status: 'scheduled', startsAt: '2027-02-15T03:00:00.000Z' });
});

it('quem apaga a conta deixa a linha e os pontos, sem o nome', async () => {
  const id = await fill();
  await addRun('bia', day(1), 9);
  await query('SELECT 1', []);
  await handleSocial(post('bia', { action: 'deleteProfile' }), query, day(2));
  await ok('caio', { action: 'leaveLeague', id, now: true }, day(2));
  const l = await league('ana', day(3));
  expect(l.members).toHaveLength(6);
  expect(l.members[1]).toMatchObject({ state: 'deleted', name: 'Conta excluída', handle: '' });
  expect(l.members[1].weeks[0]).toEqual({ distanceM: 9000, durationS: 3240, runs: 1 });
  expect(l.members[2]).toMatchObject({ state: 'left', name: 'Saiu da liga' });
  expect(JSON.stringify(l)).not.toMatch(/bia|caio/);
  expect((await ok('caio', { action: 'state' }, day(3))).leagues).toEqual([]);
  // Volta só na temporada seguinte.
  await ok('ana', { action: 'removeFriend', handle: 'gui' }, day(3));
  await leagueNotes(query, day(28, 13));
  expect(JSON.stringify((await league('ana', day(29))).last)).not.toMatch(/bia|caio/);
});

it('se quem criou sai, a liga continua com quem entrou primeiro', async () => {
  await fill();
  await handleSocial(post('ana', { action: 'deleteProfile' }), query, day(2));
  expect((await league('bia', day(3))).mine).toBe(true);
  expect((await league('caio', day(3))).mine).toBe(false);
});

it('quem se bloqueou continua na tabela sem o nome', async () => {
  await fill();
  await ok('bia', { action: 'block', handle: 'ana' }, day(1));
  expect((await league('bia', day(1))).members[0]).toMatchObject({ handle: '', name: 'Participante', state: 'in' });
});

it('lembra na quinta e no domingo só quem não correu e não silenciou', async () => {
  const id = await fill();
  await addRun('ana', day(1), 2);
  await ok('bia', { action: 'muteLeague', id, muted: true }, day(1));
  expect(await leagueNotes(query, day(0, 12))).toHaveLength(5);
  expect(await leagueNotes(query, day(1, 12))).toEqual([]);
  const thursday = await leagueNotes(query, day(3, 12));
  expect(thursday).toHaveLength(4);
  expect(sendTo(thursday, await idOf('ana'))).toEqual([]);
});

it('guarda o que as pessoas acharam, e só quem administra lê', async () => {
  await ok('bia', { action: 'sendOpinion', text: ' Gostei ' });
  expect(await refused('bia', { action: 'sendOpinion', text: ' ' })).toBe('invalid_body');
  expect((await handleSocial(post('bia', { action: 'administration' }), query, NOW, 'dona')).response.status).toBe(403);
  const { opinions } = (await (await handleSocial(post('dona', { action: 'administration' }), query, NOW, 'dona')).response.json()) as Administration;
  expect(opinions).toMatchObject([{ text: 'Gostei', person: { handle: 'bia' } }]);
  await ok('dona', { action: 'removeOpinion', id: opinions[0].id });
});

it('se quem lidera sai no meio da temporada, o título é do melhor que ficou', async () => {
  const id = await fill();
  for (const [i, name] of NAMES.slice(0, 6).entries()) await addRun(name, day(1), 12 - i);
  await ok('ana', { action: 'leaveLeague', id, now: true }, day(2));
  await leagueNotes(query, day(28, 13));
  const { results, leagues } = await ok('bia', { action: 'state' }, day(29));
  expect(results).toMatchObject([{ league: true, outcome: 'won', place: 1 }]);
  expect(leagues[0].status).toBe('waiting');
  expect(leagues[0].last?.rows.slice(0, 2)).toMatchObject([{ person: null, place: 1, champion: false }, { me: true, place: 2, champion: true }]);
});
