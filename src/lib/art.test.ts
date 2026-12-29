import { expect, it } from 'vitest';

import { achievements, eliteTrophies, families } from './achievements';
import { gradeOf, hasSymbol, medalArt, trophyArt } from './art';
import { medals } from './medals';

const place = { x: 0, y: 0, size: 164 };

it('todo troféu e toda medalha têm o próprio símbolo', () => {
  const ids = [...families([...achievements([]), ...eliteTrophies([])]).map((f) => f[0].family), ...medals([]).map((m) => m.id)];
  expect(ids.filter((id) => !hasSymbol(id))).toEqual([]);
});

it('o último nível de cada família vem com todos os enfeites', () => {
  expect([1, 2, 3, 4, 5, 6, 7].map((n) => gradeOf(n, 7))).toEqual([1, 2, 3, 4, 5, 6, 7]);
  expect([0, 1, 2].map((n) => gradeOf(n, 2))).toEqual([0, 1, 7]);
  expect([1, 2, 3, 4].map((n) => gradeOf(n, 4))).toEqual([1, 3, 5, 7]);
});

it('o nível vem escrito no pedestal, e o lugar vazio não tem nível nem ouro', () => {
  const words = (step: number) => trophyArt('Passada', step, place).flatMap((s) => (s.kind === 'text' ? s.parts.map((p) => p.text) : []));
  expect(words(4)).toEqual(['IV']);
  expect(words(0)).toEqual([]);
  expect(JSON.stringify([trophyArt('Passada', 0, place), medalArt('duelos', 0, place)])).not.toContain('FFC400');
});
