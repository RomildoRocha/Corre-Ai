import { describe, expect, it } from 'vitest';

import { achievements } from './achievements';
import { medals, type Result } from './medals';
import { onRoad } from './road';
import { closest, latestAward, missing } from './shine';
import type { Run } from './types';

const run = (id: string, day: number, km: number): Run =>
  ({ id, startedAt: new Date(2026, 11, day, 8).toISOString(), distanceM: km * 1000, durationS: km * 400, note: '', source: 'gps' }) as Run;
const now = new Date(2026, 11, 29);
const duel = (day: number): Result => ({ contestId: 'd', duel: true, outcome: 'won', place: 1, people: 2, endedAt: new Date(2026, 11, day).toISOString(), rematch: false });

describe('destaque das conquistas', () => {
  it('sem corridas, não há conquista mais nova', () => expect(latestAward(achievements([], now), medals([]))).toBeNull());
  it('na mesma corrida, fica o nível mais alto', () => {
    expect(latestAward(achievements([run('a', 1, 5)], now), medals([]))).toMatchObject({ kind: 'trofeu', name: 'Passada II', step: 2 });
  });
  it('a medalha aparece quando é a mais nova, e só então', () => {
    const all = achievements([run('a', 10, 5)], now);
    expect(latestAward(all, medals([duel(12)]))).toMatchObject({ kind: 'medalha', id: 'duelos', step: 1 });
    expect(latestAward(all, medals([duel(5)]))).toMatchObject({ kind: 'trofeu' });
  });
  it('o Pelotão, sem data, só aparece sozinho', () => {
    expect(latestAward(achievements([], now, 1), medals([]))?.name).toBe('Pelotão I');
    expect(latestAward(achievements([run('a', 10, 2)], now, 10), medals([]))?.name).not.toMatch(/Pelotão/);
  });
  it('os próximos vêm do mais perto para o mais longe, um por família', () => {
    const next = closest(achievements([run('a', 10, 9)], now));
    expect(next).toHaveLength(3);
    expect(new Set(next.map((a) => a.family)).size).toBe(3);
    expect(next.map((a) => a.progress)).toEqual(next.map((a) => a.progress).sort((a, b) => b - a));
  });
  it('diz quanto falta no singular e no plural', () => {
    const all = achievements([run('a', 10, 9)], now);
    expect(missing(all.find((a) => a.id === 'Passada-3')!)).toBe('10 km, falta 1 km');
    expect(missing(all.find((a) => a.id === 'Largada-2')!)).toBe('10 corridas, faltam 9 corridas');
    expect(missing(achievements([], now)[0])).toBe('Corra 1 km de uma vez.');
  });
});

describe('estrada da semana', () => {
  it('o corredor sobe a cada passo e para na bandeira', () => {
    const ys = [0, 0.25, 0.5, 0.75, 1, 3].map((p) => onRoad(p).y);
    expect(ys).toEqual([...ys].sort((a, b) => b - a));
    expect(onRoad(1).y).toBeLessThan(352);
    expect(onRoad(3)).toEqual(onRoad(1));
  });
});
