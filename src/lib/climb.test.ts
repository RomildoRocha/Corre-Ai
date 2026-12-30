import { expect, it } from 'vitest';

import { climbsOf, dropOf, reliefOf, type Height } from './climb';

/** O erro do GPS: deriva devagar e treme a cada leitura. Sempre o mesmo, para o teste não variar. */
const noise = (seed: number) => {
  let s = seed;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  let drift = 0;
  return () => (drift = drift * 0.995 + random() * 0.45) + random() * 4;
};
const path = (km: number, height: (m: number) => number, error = () => 0): Height[] =>
  Array.from({ length: km * 200 + 1 }, (_, i) => [0, i * 5, 700 + height(i * 5) + error()]);
const total = (climbs: number[] | null) => climbs?.reduce((a, b) => a + b, 0);

it('coloca a subida no quilômetro em que ela aconteceu', () => {
  // 2,6 km: plano até 2 km, depois 30 m de subida.
  const climbs = climbsOf(path(2.6, (m) => Math.max(0, m - 2000) * 0.05), 2600);
  expect(climbs).toHaveLength(3);
  expect(climbs?.slice(0, 2)).toEqual([0, 0]);
  expect(climbs?.[2]).toBeGreaterThan(26);
  expect(total(climbsOf(path(2, (m) => -m * 0.03), 2000))).toBe(0);
  // Dois morros de 20 m contam os dois.
  expect(total(climbsOf(path(4, (m) => 10 - 10 * Math.cos((m / 2000) * 2 * Math.PI)), 4000))).toBeGreaterThan(36);
});

it('o erro do GPS não vira morro no plano, nem estraga a medida de uma subida', () => {
  const seeds = Array.from({ length: 40 }, (_, i) => 1000 + i * 7919);
  const flat = seeds.map((s) => total(climbsOf(path(5, () => 0, noise(s)), 5000)) ?? 99);
  expect(flat.reduce((a, b) => a + b, 0) / flat.length).toBeLessThan(5);
  const hill = seeds.map((s) => total(climbsOf(path(3, (m) => Math.min(40, m * 0.02), noise(s)), 3000)) ?? 0);
  expect(Math.min(...hill)).toBeGreaterThan(30);
  expect(Math.max(...hill)).toBeLessThan(60);
});

it('sem altitude suficiente não inventa, e a diferença entre dois trechos não é subida', () => {
  const flat = path(2, () => 0);
  expect(climbsOf([], 2000)).toBeNull();
  expect(climbsOf(flat.slice(0, 200), 2000)).toBeNull();
  expect(climbsOf(flat.map(([, m, h]): Height => (m < 1000 ? [0, m, h] : [1, m, h + 80])), 2000)).toEqual([0, 0, 0]);
});

it('mede a descida e escreve o relevo com sinal', () => {
  const down = dropOf(path(2, (m) => -m * 0.03), 2000);
  expect(down).toBeGreaterThan(54);
  expect(dropOf(path(2, (m) => m * 0.03), 2000)).toBe(0);
  expect(dropOf([], 2000)).toBeNull();
  // Corridas antigas só guardaram a subida.
  expect(reliefOf({ climbs: [3, 4] })?.text).toBe('+7m');
  expect(reliefOf({ climbs: [0, 0], dropM: 7 })).toEqual({ label: 'Descida', text: '−7m' });
  expect(reliefOf({ climbs: [3, 4], dropM: 5 })?.text).toBe('+7m −5m');
  expect(reliefOf({ climbs: [0], dropM: 0 })).toBeNull();
  expect(reliefOf(null)).toBeNull();
});
