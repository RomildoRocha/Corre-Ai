import { expect, it } from 'vitest';

import { parseTarget, planWeek, type PlanGoal } from './plan';
import type { Run } from './types';

const DAY = 86_400_000;
/** Segunda-feira. */
const START = new Date('2026-03-02T08:00:00');
let id = 0;
const run = (days: number, km: number, pace = 420): Run => ({ id: String(id++), startedAt: new Date(START.getTime() + days * DAY).toISOString(), distanceM: km * 1000, durationS: km * pace, note: '', source: 'gps' });
const goal = (more: Partial<PlanGoal> = {}): PlanGoal => ({ meters: 5000, targetS: null, days: 3, since: START.toISOString(), ...more });
const on = (days: number) => new Date(START.getTime() + days * DAY);
const shape = (w: ReturnType<typeof planWeek>) => w.workouts.map((x) => `${x.kind} ${x.distanceM / 1000}`);

it('quem nunca correu começa curto', () => {
  const plan = planWeek(goal(), [], START);
  expect(shape(plan)).toEqual(['leve 1', 'leve 1', 'longo 1.5']);
  expect(plan).toMatchObject({ week: 1, recovery: false, reached: null, predictedS: null });
  expect(plan.weeksLeft).toBeGreaterThan(5);
});

it('a semana seguinte cresce pouco, e só para quem correu', () => {
  const runs = [run(-3, 3)];
  expect(shape(planWeek(goal({ meters: 10000 }), runs, START)).at(-1)).toBe('longo 3.5');
  // Fez o longo: sobe de novo. Faltou: fica igual.
  expect(shape(planWeek(goal({ meters: 10000 }), [...runs, run(5, 3.5)], on(7))).at(-1)).toBe('longo 4');
  expect(shape(planWeek(goal({ meters: 10000 }), runs, on(7))).at(-1)).toBe('longo 3.5');
});

it('a quarta semana é mais leve', () => {
  const plan = planWeek(goal({ meters: 10000 }), [run(18, 6)], on(21));
  expect(plan).toMatchObject({ week: 4, recovery: true });
  expect(shape(plan).at(-1)).toBe('longo 4');
});

it('o treino do ritmo fica entre o de hoje e o da meta', () => {
  const plan = planWeek(goal({ targetS: 1500 }), [run(-2, 4, 400)], START);
  const [rhythm] = plan.workouts.filter((w) => w.kind === 'ritmo');
  expect(rhythm.paceS).toBeGreaterThan(300);
  expect(rhythm.paceS).toBeLessThan(410);
  // 4 km a 6:40 ainda está longe de 5 km em 25 minutos.
  expect(plan.workouts.at(-1)?.kind).toBe('longo');
});

it('cada corrida cumpre um treino só', () => {
  const plan = planWeek(goal({ meters: 10000 }), [run(-3, 4.5), run(0, 5)], on(1));
  expect(plan.workouts.map((w) => w.run !== null)).toEqual([false, false, true]);
});

it('a meta vale depois do começo do plano, na distância e no tempo', () => {
  const timed = goal({ targetS: 1800 });
  expect(planWeek(timed, [run(-1, 5, 350)], START).reached).toBeNull();
  expect(planWeek(timed, [run(1, 5, 370)], on(2)).reached).toBeNull();
  expect(planWeek(timed, [run(1, 4.96, 359)], on(2)).reached).not.toBeNull();
  expect(planWeek(goal(), [run(1, 5, 500)], on(2)).reached).not.toBeNull();
});

it('lê o tempo em minutos e recusa o impossível', () => {
  expect([parseTarget('60', 10000), parseTarget('25,5', 5000), parseTarget('', 5000), parseTarget('1:00', 5000), parseTarget('0', 5000)]).toEqual([3600, 1530, null, null, null]);
  expect(parseTarget('10', 5000)).toBe('rapido');
});
