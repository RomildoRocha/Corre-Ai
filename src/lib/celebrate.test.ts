import { expect, it } from 'vitest';

import { achievements, families } from './achievements';
import { newPrizes, prizeOf, runRecorded, sizeOf, standingNow, takeRecorded, type Standing } from './celebrate';
import type { League } from './league';
import { medals, type Result } from './medals';
import type { Run } from './types';
import { NO_HELPING, weekNumber } from './weekly';

const run = (id: string, km: number, day = 1): Run => ({ id, startedAt: `2026-11-${String(day).padStart(2, '0')}T10:00:00.000Z`, distanceM: km * 1000, durationS: km * 400, note: '', source: 'gps' });
const win = (contestId: string): Result => ({ contestId, duel: true, outcome: 'won', place: 1, people: 2, endedAt: `2026-11-0${contestId}T00:00:00.000Z`, rematch: false });
const cloud = (results: Result[] = [], invited = 0, handle = 'ana') => ({ handle, results, invited, helping: NO_HELPING });
const names = (last: Standing, now: Standing, recorded = true) => newPrizes(last, now, recorded).map((p) => p.name);

it('os três últimos patamares são grandes, mas nunca o primeiro', () => {
  const sizes = (n: number) => Array.from({ length: n }, (_, i) => sizeOf(i + 1, n)[0]).join('');
  expect([7, 4, 3, 2].map(sizes)).toEqual(['ccccggm', 'cggm', 'cgm', 'cm']);
});

it('existe um prêmio com texto para cada troféu, medalha e nível', () => {
  for (const goals of families(achievements([]))) goals.forEach((_, i) => expect(prizeOf('trofeu', goals[0].family, i + 1)?.why).toMatch(/\.$/));
  for (const m of medals([])) for (const step of [1, 2, 3]) expect(prizeOf('medalha', m.id, step)?.why).toMatch(/^Medalha de .+\. .+\.$/);
  expect(prizeOf('trofeu', 'Passada', 7)).toMatchObject({ name: 'Passada VII', why: 'Você correu uma maratona de uma vez.', size: 'maxima', xp: 7 });
  expect([prizeOf('nivel', '', 10)?.size, prizeOf('nivel', '', 21), prizeOf('trofeu', 'Outra', 1), prizeOf('medalha', 'podio', 4)]).toEqual(['maxima', null, null, null]);
});

it('a corrida gravada comemora os troféus dela, com o maior primeiro e o XP de todos os patamares', () => {
  const before = standingNow([], cloud(), null);
  const after = standingNow([run('a', 10.1)], cloud(), before);
  const prizes = newPrizes(before, after, true);
  // Passada III (1 + 2 + 3), Fôlego I, Largada I e a Flecha não: 6:40/km.
  expect(prizes.map((p) => p.name)).toEqual(['Passada III', 'Fôlego I', 'Largada I', 'Nível 3']);
  expect(prizes[0].xp).toBe(6);
  expect(names(after, after)).toEqual([]);
});

it('corridas que chegam da nuvem ou de um backup não comemoram', () => {
  const empty = standingNow([], cloud(), null);
  expect(names(empty, standingNow([run('a', 10)], cloud(), empty), false)).toEqual([]);
});

it('medalhas e convidados comemoram, menos quando o perfil acabou de chegar', () => {
  const before = standingNow([], cloud(), null);
  const after = standingNow([], cloud([win('1')], 1), before);
  expect(names(before, after, false)).toEqual(['Pelotão I', 'Duelos vencidos', 'Nível 2']);
  expect(names(standingNow([], null, null), after, false)).toEqual([]);
  expect(names({ ...before, handle: 'bia' }, after, false)).toEqual([]);
});

it('sem internet, o que veio da nuvem não some nem volta como novidade', () => {
  const known = standingNow([], cloud([win('1')], 1), null);
  const offline = standingNow([], null, known);
  expect(offline).toEqual(known);
  expect(names(offline, standingNow([], cloud([win('1')], 1), offline), false)).toEqual([]);
});

it('a corrida gravada só vale uma vez, e depois de entrar na lista', () => {
  runRecorded('a');
  expect([takeRecorded([]), takeRecorded([run('a', 1)]), takeRecorded([run('a', 1)])]).toEqual([null, 'a', null]);
});

it('as três missões cumpridas têm uma festa só, e um nível novo por missão também conta', () => {
  const now = new Date(2026, 11, 30, 20);
  const week = weekNumber(now);
  const of = (km: number[], helping = NO_HELPING, last: Standing | null = null) =>
    standingNow(km.map((k, i) => ({ ...run(`m${i}`, k), startedAt: new Date(2026, 11, 28 + i, 7).toISOString() })), { ...cloud(), helping }, last, now);
  const [none, one, two] = [of([]), of([5]), of([5, 5])];
  expect([one.missions.done, two.missions.done]).toEqual([2, 3]);
  expect(names(none, one)).not.toContain('Missões cumpridas');
  expect(newPrizes(one, two, true).find((p) => p.kind === 'missoes')).toMatchObject({ size: 'comum', xp: 3 });
  expect(names(two, of([5, 5, 5]))).not.toContain('Missões cumpridas');
  // De outro aparelho, em silêncio; ao reagir, comemora sem corrida nova.
  expect(names(one, two, false)).toEqual([]);
  const friends = { friendsSince: week - 1, helped: [] };
  const [waiting, helped] = [of([5, 5], friends), of([5, 5], { ...friends, helped: [week] })];
  expect(waiting.missions.done).toBe(2);
  expect(names(waiting, helped, false)).toContain('Missões cumpridas');
});

it('a festa dos níveis cresce a partir do 8', () => {
  expect([2, 7, 8, 9, 10, 11, 15, 20].map((n) => prizeOf('nivel', '', n)?.size[0]).join('')).toBe('ccggmgmm');
});

it('comemora a temporada da liga uma vez, e o que já era de outro aparelho não', () => {
  const league = (cycle: number) => [{ id: 'l', last: { cycle, rows: [{ person: null, me: true, series: 1, place: 1, points: 20, distanceM: 1, champion: true, to: 1 }] } }] as unknown as League[];
  const before = standingNow([], cloud(), null);
  const won = standingNow([], { ...cloud(), leagues: league(2) }, before);
  expect(newPrizes(before, won, false)[0]).toMatchObject({ kind: 'liga', name: 'Campeão da liga', league: 'l', size: 'maxima' });
  expect(newPrizes(won, won, false)).toEqual([]);
  // Sem internet, continua sabendo que já comemorou.
  expect(standingNow([], null, won).leagues).toEqual(['campeao:l:2']);
  expect(newPrizes(won, standingNow([], { ...cloud(), leagues: league(3) }, won), false)).toHaveLength(1);
});

it('vencer a liga vale a medalha dela, e não a dos grupos', () => {
  const month: Result = { ...win('1'), duel: false, league: true, people: 6 };
  const got = Object.fromEntries(medals([month]).map((m) => [m.id, m.value]));
  expect(got).toMatchObject({ liga: 1, grupos: 0, podio: 0, presenca: 1 });
});
