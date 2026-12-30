import { expect, it } from 'vitest';

import { earnedCount, medals, medalsFrom, type Result } from './medals';

const result = (day: number, more: Partial<Result> = {}): Result => ({
  contestId: `c${day}`, duel: true, outcome: 'won', place: 1, people: 2, rematch: false,
  endedAt: new Date(Date.UTC(2026, 0, day)).toISOString(), ...more,
});
const levels = (results: Result[]) => Object.fromEntries(medals(results).map((m) => [m.id, m.earned.length]));

it('dá bronze, prata e ouro à competição que trouxe cada um', () => {
  const ten = Array.from({ length: 10 }, (_, i) => result(i + 1)).reverse();
  expect(levels(ten)).toEqual({ duelos: 2, seguidas: 3, revanche: 0, grupos: 0, liga: 0, podio: 0, presenca: 1 });
  expect(medalsFrom(ten, 'c5')).toEqual(['Vitórias seguidas (prata)', 'Presença (bronze)']);
  expect(medalsFrom(ten, 'c10')).toEqual(['Duelos vencidos (prata)', 'Vitórias seguidas (ouro)']);
  expect(earnedCount(medals([]))).toBe(0);
});

it('empate e derrota quebram a sequência; grupo não', () => {
  const lost = { outcome: 'lost', place: 2 } as const;
  const group = { duel: false, people: 5, ...lost };
  expect(levels([result(1), result(2), result(3, lost), result(4)]).seguidas).toBe(0);
  expect(levels([result(1), result(2), result(3, { outcome: 'tied' }), result(4)]).seguidas).toBe(0);
  expect(levels([result(1), result(2), result(3, group), result(4)])).toMatchObject({ seguidas: 1, podio: 1, grupos: 0 });
});

it('grupo pequeno não vale, e quem não correu não tem presença', () => {
  expect(levels([result(1, { duel: false, people: 2 })])).toMatchObject({ grupos: 0, podio: 0, duelos: 0 });
  expect(levels([result(1, { duel: false, people: 3 })])).toMatchObject({ grupos: 1, podio: 0 });
  expect(medals([result(1, { outcome: 'lost', place: null })]).find((m) => m.id === 'presenca')?.value).toBe(0);
});
