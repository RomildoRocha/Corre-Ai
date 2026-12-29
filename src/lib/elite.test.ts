import { expect, it } from 'vitest';

import { achievements, eliteLevels, eliteTrophies, families } from './achievements';
import { newPrizes, prizeOf, standingNow } from './celebrate';
import { ELITE_AT, isElite } from './elite';
import { lossOf, lossText } from './loss';
import type { Run } from './types';
import { NO_HELPING } from './weekly';
import { totalXp } from './xp';

const run = (date: string, km = 5): Run => ({ id: date, startedAt: new Date(date).toISOString(), distanceM: km * 1000, durationS: km * 400, note: '', source: 'gps' });
const cloud = (invited: number) => ({ handle: 'ana', results: [], invited, helping: NO_HELPING });
const month = (m: number, runs: number, km = 5) => Array.from({ length: runs }, (_, i) => run(`2026-${String(m).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}T18:00:00`, km));

it('a Elite começa junto com o Pelotão II', () => {
  const step = (invited: number) => achievements([], undefined, invited).filter((a) => a.family === 'Pelotão' && a.done).length;
  expect([step(ELITE_AT - 1), step(ELITE_AT)]).toEqual([1, 2]);
  expect([isElite(9), isElite(10)]).toEqual([false, true]);
  expect(prizeOf('trofeu', 'Pelotão', 2)?.why).toBe('Você já trouxe 10 convidados para o Corre Aí. Agora você é da Elite.');
});

it('Aurora conta quem começa entre 4h e 6h', () => {
  expect(eliteLevels([run('2026-03-01T03:59:00'), run('2026-03-02T06:00:00')]).Aurora).toBe(0);
  expect(eliteLevels([run('2026-03-01T04:00:00')]).Aurora).toBe(1);
  expect(eliteLevels(Array.from({ length: 10 }, (_, i) => run(`2026-03-${10 + i}T05:59:00`))).Aurora).toBe(2);
});

it('Crescente conta meses seguidos em alta, e um mês vazio recomeça', () => {
  expect(eliteLevels([...month(1, 2), ...month(2, 2)]).Crescente).toBe(0);
  expect(eliteLevels([...month(1, 2), ...month(2, 3)]).Crescente).toBe(1);
  expect(eliteLevels([...month(1, 1), ...month(2, 2), ...month(3, 3), ...month(4, 4)]).Crescente).toBe(3);
  expect(eliteLevels([...month(1, 1), ...month(3, 2)]).Crescente).toBe(0);
});

it('Temporada pede quatro corridas no mês, no mesmo ano', () => {
  expect(eliteLevels([...month(1, 4), ...month(5, 3)]).Temporada).toBe(0);
  expect(eliteLevels([...month(1, 4), ...month(5, 4)]).Temporada).toBe(1);
  expect(eliteLevels([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].flatMap((m) => month(m, 4))).Temporada).toBe(4);
});

it('os troféus da Elite têm prêmio e não valem XP', () => {
  for (const goals of families(eliteTrophies([]))) goals.forEach((g, i) => expect(prizeOf('trofeu', g.family, i + 1)).toMatchObject({ xp: 0, name: g.label }));
  expect(prizeOf('trofeu', 'Crescente', 2)?.why).toBe('Você correu mais do que no mês anterior por 2 meses seguidos.');
  expect(prizeOf('trofeu', 'Temporada', 1)?.why).toBe('Você já teve 2 meses ativos no mesmo ano.');
  expect(totalXp({ Largada: 1, Aurora: 4, Temporada: 4 }, {}, 0)).toBe(1);
});

it('entrar na Elite comemora o Pelotão, e os exclusivos só com corrida nova', () => {
  const runs = [run('2026-03-01T05:00:00')];
  const before = standingNow(runs, cloud(9), null);
  const after = standingNow(runs, cloud(10), before);
  expect([before.trophies.Aurora, after.trophies.Aurora]).toEqual([undefined, 1]);
  expect(newPrizes(before, after, true).map((p) => p.name)).toEqual(['Pelotão II']);
  const more = [...runs, ...Array.from({ length: 9 }, (_, i) => run(`2026-04-${10 + i}T05:00:00`))];
  expect(newPrizes(after, standingNow(more, cloud(10), after), true).map((p) => p.name)).toContain('Aurora II');
  // Sem internet, a Elite continua.
  expect(standingNow(more, null, after).trophies.Aurora).toBe(2);
});

it('apagar uma corrida avisa dos exclusivos, sem falar em XP que não existe', () => {
  const runs = [run('2026-03-01T18:00:00'), run('2026-03-02T05:00:00', 4)];
  const now = new Date('2026-03-03T12:00:00');
  expect(lossOf(runs, runs[1].id, NO_HELPING, now).trophies).toEqual([]);
  const loss = lossOf(runs, runs[1].id, NO_HELPING, now, true);
  expect(loss).toEqual({ trophies: ['Aurora I'], xp: 0 });
  expect(lossText(loss)).toBe('Entendo que vou perder o troféu Aurora I e que não dá para desfazer.');
});
