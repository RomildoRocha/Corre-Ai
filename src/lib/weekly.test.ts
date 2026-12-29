import { expect, it } from 'vitest';

import type { Run } from './types';
import { daysLeft, missionsOf, missionXp, MISSIONS_FROM, NO_HELPING, streakOf, weekNumber } from './weekly';

/** Quarta-feira da semana `n`, contada a partir da primeira com missões. */
const day = (n: number, plus = 0) => new Date(2026, 11, 30 + n * 7 + plus, 12);
const run = (n: number, km = 5, more: Partial<Run> = {}): Run =>
  ({ id: `${n}-${km}`, startedAt: day(n).toISOString(), distanceM: km * 1000, durationS: km * 400, note: '', source: 'gps', ...more });
const weeks = (...n: number[]) => n.map((i) => run(i));

it('a sequência soma semanas, e a atual só quebra quando acaba', () => {
  expect(streakOf([], day(0))).toMatchObject({ count: 0, best: 0, shields: 0, safe: false, toShield: 4 });
  expect(streakOf(weeks(-2, -1), day(0))).toMatchObject({ count: 2, safe: false });
  expect(streakOf(weeks(-2, -1, 0), day(0))).toMatchObject({ count: 3, safe: true, toShield: 1 });
  expect(streakOf(weeks(-3, -2), day(0))).toMatchObject({ count: 0, best: 2 });
  // Corrida digitada em versões antigas ou rápida demais não segura a sequência.
  expect(streakOf([run(0, 5, { source: 'manual' }), run(0, 5, { durationS: 300 })], day(0)).count).toBe(0);
});

it('quatro semanas dão uma proteção, que é usada sozinha e não soma', () => {
  expect(streakOf(weeks(-4, -3, -2, -1), day(0))).toMatchObject({ count: 4, shields: 1, toShield: 4 });
  const held = streakOf(weeks(-6, -5, -4, -3, -1), day(0), 8);
  expect(held).toMatchObject({ count: 5, shields: 0, toShield: 3 });
  expect(held.weeks).toEqual(['missed', 'ran', 'ran', 'ran', 'ran', 'shield', 'ran', 'open']);
  // Duas semanas paradas com uma só proteção.
  expect(streakOf(weeks(-6, -5, -4, -3), day(0))).toMatchObject({ count: 0, best: 4, shields: 0 });
  // No máximo duas guardadas, que cobrem duas semanas seguidas.
  const twelve = Array.from({ length: 12 }, (_, i) => run(i - 14));
  expect(streakOf(twelve, day(-3))).toMatchObject({ count: 12, shields: 2, toShield: null });
  expect(streakOf(twelve, day(0))).toMatchObject({ count: 12, shields: 0 });
  expect(streakOf(twelve, day(1)).count).toBe(0);
});

it('os dias que faltam vão de segunda a domingo', () => {
  expect([-2, 0, 4].map((d) => daysLeft(day(0, d)))).toEqual([7, 5, 1]);
  expect([-2, 4, 5].map((d) => weekNumber(day(0, d)) - MISSIONS_FROM)).toEqual([0, 0, 1]);
});

it('as missões mudam a cada semana e seguem o costume da pessoa', () => {
  const kinds = [0, 1, 2, 3, 4].map((n) => missionsOf([], NO_HELPING, day(n)).map((m) => m.kind).join());
  expect(new Set(kinds.slice(0, 4)).size).toBe(4);
  expect(kinds[4]).toBe(kinds[0]);
  const titles = (runs: Run[]) => new Set([0, 1, 2, 3].flatMap((n) => missionsOf(runs.map((r) => ({ ...r, startedAt: new Date(Date.parse(r.startedAt) + n * 6048e5).toISOString() })), NO_HELPING, day(n)).map((m) => m.title)));
  expect(titles([])).toEqual(new Set(['Corra 2 vezes', 'Some 3 km', 'Corra 2 km de uma vez', 'Some 20 minutos correndo']));
  expect(titles([run(-1, 10), run(-1, 5), run(-1, 5.5), run(-2, 8)])).toEqual(new Set(['Corra 2 vezes', 'Some 14 km', 'Corra 9 km de uma vez', 'Some 95 minutos correndo']));
});

it('a missão com amigos começa na semana seguinte à do primeiro amigo', () => {
  const last = (n: number, friendsSince: number | null, helped: number[] = []) => missionsOf([], { friendsSince, helped }, day(n))[2];
  expect(last(0, MISSIONS_FROM).kind).not.toBe('amigo');
  expect(last(1, MISSIONS_FROM)).toMatchObject({ kind: 'amigo', done: false });
  expect(last(1, MISSIONS_FROM, [MISSIONS_FROM + 1])).toMatchObject({ done: true, detail: 'Feito' });
  // Quem perdeu os amigos não perde o que já fez.
  expect(last(1, null, [MISSIONS_FROM + 1]).done).toBe(true);
});

it('cada missão vale 1 XP, e as semanas antes delas não contam', () => {
  const many = [run(-1), run(-2), run(-3)];
  expect(missionXp(many, NO_HELPING, day(0))).toBe(0);
  const full = [...many, run(0), run(0, 6), run(0, 7)];
  expect(missionXp(full, NO_HELPING, day(0))).toBe(3);
  expect(missionXp(full, NO_HELPING, day(3))).toBe(3);
  expect(missionXp(full, { friendsSince: MISSIONS_FROM - 1, helped: [] }, day(0))).toBe(2);
});
