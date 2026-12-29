/// <reference types="node" />
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, expect, it } from 'vitest';

import { formatCode, mergeRecords, nextVersion, normalizeCode, type RunRecord, type SyncResponse } from '../src/lib/records';
import { handleSync } from './sync';

const db = new PGlite();
const CODE = 'ABCD1234EFGH5678JKMN';
const OTHER = 'ZZZZ1234EFGH5678JKMN';

beforeAll(async () => {
  for (const name of ['20261227150000_create_sync', '20261229010000_google']) await db.exec(readFileSync(`netlify/database/migrations/${name}.sql`, 'utf8'));
}, 30000);
beforeEach(async () => { await db.exec('DELETE FROM sync_accounts'); });

const call = (method: string, body?: unknown, track?: string, code = CODE) =>
  handleSync(
    new Request('https://x/api/sync', {
      method, headers: { authorization: `Bearer ${code}` }, body: body === undefined ? undefined : JSON.stringify(body),
    }),
    track, (text, params) => db.query(text, params),
  );
const rec = (id: string, updatedAt: number, km: number | null = 5): RunRecord => ({
  id, updatedAt,
  run: km === null ? null : { id, startedAt: '2026-11-25T10:00:00.000Z', distanceM: km * 1000, durationS: 1500, note: "d'água", source: 'gps' },
});
const sync = async (records: RunRecord[], extra: object = {}, code = CODE): Promise<SyncResponse> => {
  const res = await call('POST', { create: false, records, goal: null, ...extra }, undefined, code);
  expect(res.status).toBe(200);
  return res.json();
};
const byId = (r: SyncResponse) => Object.fromEntries(r.records.map((x) => [x.id, x.run && x.run.distanceM / 1000]));

it('só cria a conta quando pedido', async () => {
  expect((await call('POST', { create: false, records: [], goal: null })).status).toBe(404);
  await sync([], { create: true });
  expect((await call('POST', { create: false, records: [], goal: null })).status).toBe(200);
});

it('junta os aparelhos, e a mudança mais nova vence', async () => {
  await sync([rec('pc', 1), rec('dup', 10, 6)], { create: true });
  expect(byId(await sync([rec('cel', 1), rec('dup', 5, 9)]))).toEqual({ pc: 5, cel: 5, dup: 6 });
  expect(byId(await sync([rec('dup', 11, 7)]))).toMatchObject({ dup: 7 });
});

it('propaga a exclusão e apaga o trajeto', async () => {
  await sync([rec('a', 1)], { create: true });
  const track = { segments: [[[-23.5, -46.6, 0], [-23.6, -46.6, 9]]], splits: [] };
  expect((await call('PUT', track, 'a')).status).toBe(200);
  expect(await (await call('GET', undefined, 'a')).json()).toEqual(track);
  expect((await sync([])).tracks).toEqual(['a']);
  const after = await sync([rec('a', 2, null)]);
  expect(after).toMatchObject({ records: [{ id: 'a', updatedAt: 2, run: null }], tracks: [] });
  expect(byId(await sync([rec('a', 1)]))).toEqual({ a: null });
  expect((await call('PUT', track, 'a')).status).toBe(404);
});

it('separa os códigos e apaga tudo de um só', async () => {
  await sync([rec('a', 1)], { create: true });
  expect((await sync([], { create: true }, OTHER)).records).toEqual([]);
  expect((await call('GET', undefined, 'a', OTHER)).status).toBe(404);
  await call('DELETE');
  expect((await db.query('SELECT * FROM sync_runs')).rows).toEqual([]);
  expect((await call('POST', { records: [] })).status).toBe(404);
  await sync([], {}, OTHER);
});

it('mantém a meta mais nova', async () => {
  await sync([], { create: true, goal: { meters: 30000, updatedAt: 5 } });
  expect((await sync([], { goal: { meters: 10000, updatedAt: 4 } })).goal).toEqual({ meters: 30000, updatedAt: 5 });
});

it('recusa código e dados inválidos', async () => {
  expect((await call('POST', { records: [] }, undefined, 'curto')).status).toBe(401);
  await sync([], { create: true });
  for (const body of [null, {}, { records: 'x' }, { records: [{ id: 'a' }] }, { records: [{ ...rec('a', 1), id: 'b' }] }]) {
    expect((await call('POST', body)).status).toBe(400);
  }
  expect((await call('PUT', { segments: 1 }, 'a')).status).toBe(400);
});

it('lida com código digitado e relógio adiantado', () => {
  expect(formatCode(CODE)).toBe('ABCD-1234-EFGH-5678-JKMN');
  expect(normalizeCode(' abcd-i234 efgh-5678-jkmn')).toBe(CODE);
  expect(normalizeCode('ABCD')).toBeNull();
  expect(nextVersion(100, 500, undefined)).toBe(501);
  expect(mergeRecords([rec('a', 3)], [rec('a', 3, null)])[0].run).toBeNull();
});
