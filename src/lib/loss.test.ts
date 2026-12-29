import { expect, it } from 'vitest';

import { lossOf, lossText } from './loss';
import type { Run } from './types';
import { NO_HELPING } from './weekly';

const now = new Date(2026, 11, 20, 12);
const run = (id: string, km: number, day = 15): Run =>
  ({ id, startedAt: new Date(2026, 11, day, 7).toISOString(), distanceM: km * 1000, durationS: km * 400, note: '', source: 'gps' });

it('só conta o troféu que nenhuma outra corrida mantém', () => {
  const only = lossOf([run('a', 6)], 'a', NO_HELPING, now);
  expect(only).toEqual({ trophies: ['Passada I e II', 'Largada I'], xp: 4 });
  expect(lossText(only)).toBe('Entendo que vou perder os troféus Passada I e II; Largada I, junto com 4 XP, e que não dá para desfazer.');
  expect(lossText(lossOf([run('a', 4), run('b', 5, 16)], 'a', NO_HELPING, now))).toBeNull();
  expect(lossText(lossOf([run('a', 6), run('b', 2, 16)], 'a', NO_HELPING, now))).toContain('o troféu Passada II, junto com 2 XP');
});

it('avisa do troféu que veio de outra corrida, mas depende desta', () => {
  const ten = Array.from({ length: 10 }, (_, i) => run(`r${i}`, 0.5, 5 + i));
  expect(lossOf(ten, 'r3', NO_HELPING, now).trophies).toEqual(['Largada II']);
});

it('a corrida digitada não leva nada', () => {
  expect(lossOf([{ ...run('a', 6), source: 'manual' }], 'a', NO_HELPING, now)).toEqual({ trophies: [], xp: 0 });
});
