import { expect, it } from 'vitest';

import { isValid, tooFast } from './valid';

const run = (km: number, pace: number, fastestKmS?: number) => ({ distanceM: km * 1000, durationS: km * pace, fastestKmS, source: 'gps' as const });

it('nunca pune corrida humana, nem de recordista', () => {
  // Recordes mundiais: 100 m, 400 m, 1 km, 5 km, 10 km, meia e maratona.
  for (const [distanceM, durationS] of [[100, 9.58], [400, 43.03], [1000, 131.96], [5000, 755.36], [10000, 1571], [21097.5, 3400], [42195, 7235]]) {
    expect(tooFast({ distanceM, durationS }), `${distanceM} m`).toBe(false);
  }
  expect(isValid(run(5, 300, 280))).toBe(true);
});

it('pega bicicleta e carro, mesmo com paradas', () => {
  expect(tooFast(run(5, 144))).toBe(true); // 25 km/h
  expect(tooFast(run(42.195, 160))).toBe(true);
  expect(tooFast(run(8, 300, 100))).toBe(true);
  expect(isValid({ ...run(5, 300), source: 'manual' })).toBe(false);
});
