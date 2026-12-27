import { expect, it } from 'vitest';

import { compareRun, personalRecords, predictTimes } from './insights';
import type { Run } from './types';

const run = (id: string, day: number, distanceM: number, durationS: number): Run => ({
  id, startedAt: new Date(2026, 10, day, 8).toISOString(), distanceM, durationS, note: '', source: 'manual',
});

it('prevê tempos e omite a distância já corrida', () => {
  const p = predictTimes(run('a', 1, 5000, 1320));
  expect(p.map((x) => x.label)).toEqual(['10 km', 'Meia maratona', 'Maratona']);
  expect(p[0].seconds).toBe(2752); // 45:52
  expect(predictTimes(run('b', 1, 400, 90))).toEqual([]);
});

it('compara com a média das outras corridas', () => {
  const a = run('a', 1, 5000, 1320);
  expect(compareRun(a, [a])).toBeNull();
  expect(compareRun(a, [a, run('b', 2, 4000, 1200), run('c', 3, 8000, 2400)])).toMatchObject({
    count: 2, averagePaceS: 300, averageDistanceM: 6000, paceDiffS: -36, distanceDiffM: -1000,
  });
});

it('encontra os recordes', () => {
  const list = [
    run('longa', 5, 12000, 3960), run('empate', 4, 5000, 1500), run('primeira', 2, 5000, 1500), run('curta', 1, 400, 60),
  ];
  const got = Object.fromEntries(personalRecords(list).map((r) => [r.label, [r.run.id, r.value]]));
  expect(got).toEqual({
    'Maior distância': ['longa', 12000], 'Melhor ritmo': ['primeira', 300],
    '5 km': ['primeira', 1500], '10 km': ['longa', 3300],
  });
  expect(personalRecords([])).toEqual([]);
  // De carro não vale recorde nem previsão.
  const car = run('carro', 6, 30000, 1800);
  expect(personalRecords([...list, car])).toEqual(personalRecords(list));
  expect([predictTimes(car), compareRun(list[1], [...list, car])?.count]).toEqual([[], 3]);
  expect(personalRecords([run('gps', 1, 4960, 1488)]).at(-1)).toMatchObject({ label: '5 km', value: 1500 });
});
