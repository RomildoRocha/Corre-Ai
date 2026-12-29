/// <reference types="node" />
import { PGlite } from '@electric-sql/pglite';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, expect, it } from 'vitest';

import { googleReturn, handleEnter, type Entered } from './google';
import type { Query } from './http';
import { handleSync } from './sync';

const db = new PGlite();
const query: Query = (text, params) => db.query(text, params);
const PHONE = 'ABCD1234EFGH5678JKMN';
const VERIFIER = 'a'.repeat(64);
const now = new Date('2026-12-29T15:00:00Z');
const good = generateKeyPairSync('rsa', { modulusLength: 2048 });
const bad = generateKeyPairSync('rsa', { modulusLength: 2048 });
const keys = async () => [{ ...good.publicKey.export({ format: 'jwk' }), kid: 'k1' }];

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
const token = (sub: string, claims: object = {}, { key = good.privateKey, head = {} } = {}) => {
  const text = `${b64({ alg: 'RS256', kid: 'k1', ...head })}.${b64({
    iss: 'https://accounts.google.com', aud: 'app', exp: now.getTime() / 1000 + 600, sub,
    nonce: createHash('sha256').update(VERIFIER).digest('hex'), ...claims,
  })}`;
  return `${text}.${sign('RSA-SHA256', Buffer.from(text), key).toString('base64url')}`;
};
const auth = (code: string | null) => (code ? { authorization: `Bearer ${code}` } : undefined);
const enter = (body: object, code: string | null = null) =>
  handleEnter(new Request('https://x', { method: 'POST', headers: auth(code), body: JSON.stringify({ verifier: VERIFIER, ...body }) }), query, 'app', keys, now);
const entered = async (body: object, code: string | null = null) => {
  const res = await enter(body, code);
  expect(res.status).toBe(200);
  return ((await res.json()) as Entered).code;
};
const reason = async (res: Response) => [res.status, ((await res.json()) as { error: string }).error];
const sync = async (code: string, ids: string[] = [], create = false) => {
  const records = ids.map((id) => ({ id, updatedAt: 1, run: { id, startedAt: now.toISOString(), distanceM: 5000, durationS: 1500, note: '', source: 'gps' } }));
  const res = await handleSync(new Request('https://x', { method: 'POST', headers: auth(code), body: JSON.stringify({ create, records, goal: null }) }), undefined, query);
  return res.ok ? ((await res.json()) as { records: { id: string }[]; google: boolean }) : res.status;
};
const ids = (r: Awaited<ReturnType<typeof sync>>) => (typeof r === 'number' ? r : r.records.map((x) => x.id).sort());

beforeAll(async () => {
  for (const name of ['20261227150000_create_sync', '20261227180000_create_social', '20261229010000_google']) await db.exec(readFileSync(`netlify/database/migrations/${name}.sql`, 'utf8'));
}, 30000);
beforeEach(async () => { await db.exec('DELETE FROM sync_accounts'); });

it('perde o celular e recupera tudo entrando com o Google', async () => {
  await sync(PHONE, ['a', 'b'], true);
  expect(await entered({ token: token('ana') }, PHONE)).toBeNull();
  expect(await sync(PHONE)).toMatchObject({ google: true });
  const other = await entered({ token: token('ana') });
  expect(other).not.toBe(PHONE);
  expect(ids(await sync(other!, ['c']))).toEqual(['a', 'b', 'c']);
  expect(ids(await sync(PHONE))).toEqual(['a', 'b', 'c']);
  // Apagar da nuvem por um aparelho apaga para os dois, e o Google deixa de conhecer a conta.
  await handleSync(new Request('https://x', { method: 'DELETE', headers: auth(other) }), undefined, query);
  expect([await sync(PHONE), await sync(other!)]).toEqual([404, 404]);
  expect(ids(await sync((await entered({ token: token('ana') }))!))).toEqual([]);
});

it('cria a conta de quem chega pelo Google, sem misturar pessoas', async () => {
  const ana = await entered({ token: token('ana') });
  const bia = await entered({ token: token('bia') });
  await sync(ana!, ['a']);
  expect(ids(await sync(bia!))).toEqual([]);
  expect(await entered({ token: token('ana') }, ana)).toBeNull();
});

it('só junta duas contas com o sim da pessoa', async () => {
  await sync(PHONE, ['local'], true);
  await sync((await entered({ token: token('ana') }))!, ['a']);
  expect(await reason(await enter({ token: token('ana') }, PHONE))).toEqual([409, 'other_account']);
  expect(await entered({ token: token('ana'), join: true }, PHONE)).toBeNull();
  expect(ids(await sync(PHONE))).toEqual(['a', 'local']);
});

it('ao juntar, fica a conta que tem o perfil', async () => {
  await sync(PHONE, ['velha'], true);
  await db.query(`INSERT INTO profiles (key_hash, handle, name) VALUES ($1, 'ana', 'Ana')`, [createHash('sha256').update(PHONE).digest('hex')]);
  const app = (await entered({ token: token('ana') }))!;
  const other = (await entered({ token: token('ana') }))!;
  // Conta Google ainda vazia: não há o que perguntar.
  expect(await entered({ token: token('ana') }, PHONE)).toBeNull();
  for (const code of [PHONE, app, other]) expect(ids(await sync(code))).toEqual(['velha']);
  // Conta Google já com corridas e sem perfil.
  await handleEnter(new Request('https://x', { method: 'DELETE', headers: auth(PHONE) }), query, 'app', keys, now);
  const third = (await entered({ token: token('ana') }))!;
  await sync(third, ['nova', 'velha']);
  expect(await reason(await enter({ token: token('ana') }, PHONE))).toEqual([409, 'other_account']);
  expect(await entered({ token: token('ana'), join: true }, PHONE)).toBeNull();
  for (const code of [PHONE, app, third]) expect(await sync(code)).toMatchObject({ google: true, records: [{}, {}] });
  expect((await db.query('SELECT handle FROM profiles')).rows).toEqual([{ handle: 'ana' }]);
  expect((await db.query('SELECT 1 FROM sync_accounts')).rows).toHaveLength(1);
});

it('reúne quem deixou o perfil para trás na versão 1.4.0, sem mexer em mais ninguém', async () => {
  const hash = (code: string) => createHash('sha256').update(code).digest('hex');
  const profile = (code: string, handle: string) => db.query('INSERT INTO profiles (key_hash, handle, name) VALUES ($1, $2, $2)', [hash(code), handle]);
  const BIA = 'ZZZZ1234EFGH5678JKMN';
  await sync(PHONE, ['velha'], true);
  await profile(PHONE, 'ana');
  await sync(BIA, ['da-bia'], true);
  await profile(BIA, 'bia');
  const app = (await entered({ token: token('ana') }))!;
  const site = (await entered({ token: token('ana') }))!;
  await sync(site, ['velha', 'nova']);
  const alone = (await entered({ token: token('caio') }))!;
  await sync(alone, ['do-caio']);
  const repair = readFileSync('netlify/database/migrations/20261229150000_reunite_accounts.sql', 'utf8');
  await db.exec(repair);
  await db.exec(repair);
  for (const code of [PHONE, app, site]) expect(ids(await sync(code))).toEqual(['nova', 'velha']);
  expect(await entered({ token: token('ana') }, app)).toBeNull();
  expect([ids(await sync(BIA)), ids(await sync(alone))]).toEqual([['da-bia'], ['do-caio']]);
  const { rows } = await db.query('SELECT handle, key_hash FROM profiles ORDER BY handle');
  expect(rows).toEqual([{ handle: 'ana', key_hash: hash(PHONE) }, { handle: 'bia', key_hash: hash(BIA) }]);
});

it('não pergunta nada quando a conta do aparelho está vazia', async () => {
  await sync(PHONE, [], true);
  await sync((await entered({ token: token('ana') }))!, ['a']);
  expect(ids(await sync((await entered({ token: token('ana') }, PHONE))!))).toEqual(['a']);
  expect(await sync(PHONE)).toBe(404);
});

it('uma conta só abre com um Google, até ser desligada', async () => {
  await sync(PHONE, ['a'], true);
  await entered({ token: token('ana') }, PHONE);
  expect(await reason(await enter({ token: token('bia') }, PHONE))).toEqual([409, 'other_google']);
  await handleEnter(new Request('https://x', { method: 'DELETE', headers: auth(PHONE) }), query, 'app', keys, now);
  expect(await sync(PHONE)).toMatchObject({ google: false });
  expect(await entered({ token: token('bia') }, PHONE)).toBeNull();
});

it('recusa respostas que o Google não deu para este app e este pedido', async () => {
  await sync(PHONE, ['a'], true);
  await entered({ token: token('ana') }, PHONE);
  const forged = [
    token('ana', {}, { key: bad.privateKey }), token('ana', { aud: 'outro' }), token('ana', { iss: 'https://golpe.example' }),
    token('ana', { exp: now.getTime() / 1000 - 1 }), token('ana', { nonce: 'x' }), token('ana', { nonce: undefined }), token('', {}),
    token('ana', {}, { head: { alg: 'none' } }), token('ana', {}, { head: { alg: 'HS256' } }), token('ana', {}, { head: { kid: 'k2' } }),
    'x.y.z', 'x', '', null, 5,
  ];
  for (const t of forged) expect(await reason(await enter({ token: t }))).toEqual([401, 'google_failed']);
  for (const verifier of ['b'.repeat(64), '', null]) expect((await enter({ token: token('ana'), verifier })).status).toBe(401);
  expect((await handleEnter(new Request('https://x', { method: 'POST', body: JSON.stringify({ token: token('ana', { aud: '' }), verifier: VERIFIER }) }), query, '', keys, now)).status).toBe(401);
});

it('devolve a resposta para o aplicativo ou para o site, e nada além dela', async () => {
  const back = async (form: Record<string, string>) => {
    const res = await googleReturn(new Request('https://x', { method: 'POST', body: new URLSearchParams(form) }));
    return res.headers.get('location') ?? /href="([^"]*)"/.exec(await res.text())?.[1];
  };
  const t = token('ana');
  expect(await back({ id_token: t, state: 'app' })).toBe(`corridas://entrar?token=${t}`);
  expect(await back({ id_token: t, state: 'web' })).toBe(`/entrar#token=${t}`);
  expect(await back({ error: 'access_denied', state: 'app' })).toBe('corridas://entrar?erro=1');
  expect(await back({ id_token: 'a.b.c"><script>', state: 'app' })).toBe('corridas://entrar?erro=1');
  expect(await back({ id_token: 'a.b.c&x=1\r\nset-cookie: y', state: 'https://golpe.example' })).toBe('/entrar#erro=1');
});
