import { expect, it } from 'vitest';

import { paceByMonth, predictions, routeGroups } from './analysis';
import { buildRecapCard, FORMATS } from './card';
import { recapOf, recapPeriods } from './recap';
import type { Run, TrackPoint } from './types';

const run = (date: string, km = 5, pace = 360, id = date): Run => ({ id, startedAt: new Date(date).toISOString(), distanceM: km * 1000, durationS: km * pace, note: '', source: 'gps' });

it('o ritmo do mês pesa a distância, e mês vazio fica sem ritmo', () => {
  const months = paceByMonth([run('2026-03-01T10:00', 2, 400), run('2026-03-09T10:00', 6, 360), run('2026-01-09T10:00', 0.5, 300)], 3, new Date('2026-03-20T10:00'));
  expect(months.map((m) => m.paceS)).toEqual([null, null, 370]);
  expect(months[2]).toMatchObject({ count: 2, distanceM: 8000 });
});

it('a previsão usa os últimos 90 dias e compara com os 90 anteriores', () => {
  const now = new Date('2026-06-30T10:00');
  const [five, , half] = predictions([run('2026-06-20T10:00', 5, 360), run('2026-03-10T10:00', 5, 400), run('2025-01-01T10:00', 5, 240)], now);
  expect(five).toMatchObject({ label: '5 km', seconds: 1800, slowS: 1800, changeS: -200 });
  expect(half.slowS).toBeGreaterThan(half.seconds);
  expect(predictions([run('2026-06-20T10:00', 1)], now)).toEqual([]);
});

/** Um caminho com desvios de GPS e um ritmo próprio. */
const route = (seed: number, by = 0, points = 60): TrackPoint[][] =>
  [Array.from({ length: points }, (_, i): TrackPoint => { const k = i / (points - 1); return [-20.8 + 0.012 * Math.sin(k * 3) + by + 0.0001 * Math.sin(i * seed), -49.38 + 0.02 * k, i * 20000]; })];

it('junta as corridas no mesmo trajeto, com gravações diferentes', () => {
  const tracks = [
    { run: run('2026-03-01T10:00', 3, 400), segments: route(1) }, { run: run('2026-03-08T10:00', 3.1, 380), segments: route(5, 0, 90) },
    { run: run('2026-03-10T10:00', 3, 390), segments: route(3, 0.01) }, { run: run('2026-03-12T10:00', 3, 300), segments: [[...route(1)[0]].reverse()] },
    { run: run('2026-03-13T10:00', 3), segments: [] },
  ];
  const groups = routeGroups(tracks);
  expect(groups).toHaveLength(1);
  expect(groups[0].runs.map((r) => r.id)).toEqual(['2026-03-08T10:00', '2026-03-01T10:00']);
  expect(groups[0].best.id).toBe('2026-03-08T10:00');
});

it('a retrospectiva soma só o período e compara com o anterior', () => {
  const runs = [run('2026-02-10T10:00', 4), run('2026-03-02T10:00', 5, 400), run('2026-03-02T19:00', 0.8, 300), run('2026-03-31T10:00', 8, 380), run('2025-12-31T10:00', 3)];
  expect(recapPeriods(runs, 'mes').map((d) => d.getMonth())).toEqual([2, 1, 11]);
  const march = recapOf(runs, 'mes', new Date('2026-03-15T10:00'));
  expect(march).toMatchObject({ title: 'Março de 2026', runs: 3, days: 2, distanceM: 13800, before: 4000, weekday: 'Segunda' });
  expect(march?.fastest?.id).toBe('2026-03-31T10:00');
  expect(march?.bars.map((b) => [b.label, b.distanceM])).toEqual([['1 a 7', 5800], ['8 a 14', 0], ['15 a 21', 0], ['22 a 28', 0], ['29 a 31', 8000]]);
  expect(recapOf(runs, 'ano', new Date('2026-03-15T10:00'))).toMatchObject({ title: '2026', runs: 4, before: 3000 });
  expect(recapOf(runs, 'mes', new Date('2026-05-15T10:00'))).toBeNull();
});

it('a imagem da retrospectiva cabe na área que os botões não cobrem', () => {
  const recap = recapOf([run('2026-03-02T10:00', 5)], 'ano', new Date('2026-03-15T10:00'));
  for (const format of ['feed', 'story'] as const) {
    const texts = (recap ? buildRecapCard(recap, format, 'ouro') : []).filter((s) => s.kind === 'text');
    expect(texts.length).toBeGreaterThan(20);
    for (const t of texts) {
      expect(t.y).toBeGreaterThanOrEqual(FORMATS[format].top);
      expect(t.y).toBeLessThanOrEqual(FORMATS[format].bottom);
    }
  }
});
