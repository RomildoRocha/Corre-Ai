import { expect, it, vi } from 'vitest';

import { achievements, currentStreak } from './achievements';
import type { Run } from './types';
import { kmMessage, spokenDuration } from './voice';

vi.mock('expo-speech', () => ({ speak: () => undefined, stop: () => undefined }));

const run = (id: string, startedAt: string, distanceM = 5000, durationS = 1700): Run => ({ id, startedAt, distanceM, durationS, note: '', source: 'gps' });
const got = (runs: Run[]) => Object.fromEntries(achievements(runs).filter((a) => a.run).map((a) => [a.id, a.run?.id]));

it('dá cada conquista à corrida que a trouxe', () => {
  const runs = [run('c', '2026-12-20T12:00:00', 46000, 18000), run('a', '2026-12-01T12:00:00', 3000), run('b', '2026-12-08T12:00:00', 4960)];
  expect(got(runs)).toEqual({
    primeira: 'a', 'distancia-5000': 'b', 'distancia-10000': 'c', 'distancia-21097.5': 'c', 'distancia-42195': 'c',
    '5km-30': 'b', 'total-50': 'c',
  });
});

it('conta semanas seguidas, e a semana atual não quebra a sequência', () => {
  const weekly = ['2026-11-30', '2026-12-06', '2026-12-09', '2026-12-20', '2026-12-21'].map((d, i) => run(String(i), `${d}T12:00:00`));
  expect(currentStreak(weekly, new Date('2026-12-27T12:00:00'))).toBe(4);
  expect(currentStreak(weekly, new Date('2026-12-30T12:00:00'))).toBe(4);
  expect(currentStreak(weekly, new Date('2027-01-05T12:00:00'))).toBe(0);
  expect(got(weekly)['semanas-4']).toBe('4');
  expect(currentStreak([], new Date())).toBe(0);
});

it('fala o tempo por extenso', () => {
  expect(spokenDuration(3661)).toBe('1 hora, 1 minuto e 1 segundo');
  expect(kmMessage(1, 330, 330)).toBe('1 quilômetro. Último quilômetro em 5 minutos e 30 segundos. Tempo total: 5 minutos e 30 segundos.');
  expect(kmMessage(2, undefined, 600)).toBe('2 quilômetros. Tempo total: 10 minutos.');
});
