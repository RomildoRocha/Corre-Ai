import { expect, it, vi } from 'vitest';

import { achievements, achievementsFrom, trophyLevels } from './achievements';
import type { Run } from './types';
import { streakOf } from './weekly';
import { kmMessage, spokenDuration } from './voice';

vi.mock('expo-speech', () => ({ speak: () => undefined, stop: () => undefined }));

const run = (id: string, startedAt: string, distanceM = 5000, durationS = distanceM * 0.34): Run => ({ id, startedAt, distanceM, durationS, note: '', source: 'gps' });
const got = (runs: Run[]) => Object.fromEntries(achievements(runs).filter((a) => a.run).map((a) => [a.id, a.run?.id]));

it('dá cada conquista à corrida que a trouxe', () => {
  const runs = [run('c', '2026-12-20T12:00:00', 46000, 18000), run('a', '2026-12-01T12:00:00', 3000), run('b', '2026-12-08T12:00:00', 4960)];
  expect(got(runs)).toMatchObject({
    'Largada-1': 'a', 'Passada-1': 'a', 'Passada-2': 'b', 'Passada-3': 'c', 'Passada-5': 'c', 'Passada-7': 'c',
    'Flecha-1': 'b', 'Rodagem-1': 'c', 'Fôlego-1': 'c', 'Fôlego-3': 'c',
  });
  expect(achievementsFrom(runs, 'c').map((a) => a.label)).toEqual(['Passada VII', 'Fôlego IV', 'Estrada II', 'Rodagem I']);
});

it('por período: soma meses seguidos, atravessa o ano e mostra o andamento de agora', () => {
  const runs = [run('a', '2026-11-30T12:00:00', 9000), run('b', '2026-12-01T12:00:00', 9000), run('c', '2027-01-31T12:00:00', 2000), run('d', '2027-02-02T12:00:00', 21000)];
  const wins = got(runs);
  expect([wins['Fôlego-1'], wins['Fôlego-2'], wins['Fôlego-3']]).toEqual(['d', 'd', undefined]);
  // Novembro e dezembro somam 18; dezembro e janeiro, 11; janeiro e fevereiro, 23.
  expect([wins['Estrada-1'], wins['Estrada-2'], wins['Estrada-3']]).toEqual(['d', undefined, undefined]);
  const progress = (now: string) => achievements(runs, new Date(now)).find((a) => a.id === 'Fôlego-3')?.progress;
  expect(progress('2027-02-10T12:00:00')).toBeCloseTo(0.7);
  expect(progress('2027-03-10T12:00:00')).toBe(0);
});

it('conta semanas seguidas, e a semana atual não quebra a sequência', () => {
  const weekly = ['2026-11-30', '2026-12-06', '2026-12-09', '2026-12-20', '2026-12-21'].map((d, i) => run(String(i), `${d}T12:00:00`));
  expect(streakOf(weekly, new Date('2026-12-27T12:00:00')).count).toBe(4);
  expect(streakOf(weekly, new Date('2026-12-30T12:00:00')).count).toBe(4);
  expect(streakOf(weekly, new Date('2027-01-12T12:00:00')).count).toBe(0);
  expect(got(weekly)['Constância-1']).toBe('4');
  expect(streakOf([], new Date()).count).toBe(0);
});

it('fala o tempo por extenso', () => {
  expect(spokenDuration(3661)).toBe('1 hora, 1 minuto e 1 segundo');
  expect(kmMessage(1, 330, 330)).toBe('1 quilômetro. Último quilômetro em 5 minutos e 30 segundos. Tempo total: 5 minutos e 30 segundos.');
  expect(kmMessage(2, undefined, 600)).toBe('2 quilômetros. Tempo total: 10 minutos.');
});

it('um nível traz os anteriores', () => {
  const runs = [run('a', '2026-01-10T12:00:00', 30000), run('b', '2026-04-10T12:00:00', 30000)];
  expect(got(runs)).toMatchObject({ 'Estrada-1': 'a', 'Estrada-2': 'b', 'Estrada-3': 'b' });
  expect(trophyLevels(runs)).toMatchObject({ Estrada: 3, Passada: 6 });
});

it('corrida manual não vale troféu nem sequência', () => {
  const runs: Run[] = [run('a', '2026-01-10T12:00:00', 5000), { ...run('b', '2026-01-11T12:00:00', 42195), source: 'manual' }];
  expect(trophyLevels(runs)).toMatchObject({ Passada: 2, Largada: 1 });
  expect(streakOf([{ ...runs[1] }], new Date('2026-01-11T13:00:00')).count).toBe(0);
});
