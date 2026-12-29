import { predictSeconds } from './analysis';
import { startOfWeek } from './stats';
import type { Run } from './types';
import { isValid, tooFast } from './valid';
import { weekNumber } from './weekly';

// O plano não fica guardado pronto: cada semana sai do que a pessoa correu até o domingo anterior.
// Quem faltou não recebe um treino maior, e quem evoluiu não fica preso a uma conta antiga.

export type PlanGoal = {
  meters: number;
  /** Null para só completar a distância. */
  targetS: number | null;
  /** Dias de corrida por semana. */
  days: 2 | 3 | 4;
  /** Quando o plano começou. */
  since: string;
};
export const PLAN_DISTANCES = [
  { value: 3000, label: '3 km' }, { value: 5000, label: '5 km' }, { value: 10000, label: '10 km' },
  { value: 15000, label: '15 km' }, { value: 21097.5, label: 'Meia maratona' },
];

export type Workout = {
  kind: 'leve' | 'ritmo' | 'longo' | 'meta';
  distanceM: number;
  /** Ritmo pedido, em segundos por km; null para correr solto. */
  paceS: number | null;
  /** A corrida que cumpriu este treino. */
  run: Run | null;
};

/** O GPS pode medir uma prova de 5 km como 4,96 km. */
const SHORTFALL = 0.99;
const DAY_MS = 86_400_000;
/** Quem está começando, ou parou por um mês, volta daqui. */
const FIRST_LONG_M = 1500;
/** Depois de três semanas subindo, uma mais leve. */
const RECOVERY_EVERY = 4;

const paceOf = (r: Run) => r.durationS / (r.distanceM / 1000);
const roundTo = (meters: number, step = 500) => Math.floor(meters / step) * step;
const isRecovery = (week: number) => week % RECOVERY_EVERY === RECOVERY_EVERY - 1;
/** 10% a mais, ou meio quilômetro para quem corre pouco. */
const grow = (longest: number) => (longest < 1000 ? FIRST_LONG_M : roundTo(Math.max(longest + 500, longest * 1.1)));

export type PlanWeek = {
  workouts: Workout[];
  /** A partir de 1. */
  week: number;
  recovery: boolean;
  /** Semanas até a distância caber no treino, contando esta. */
  weeksLeft: number;
  /** O tempo de hoje para a distância da meta; null sem corrida que ajude a prever. */
  predictedS: number | null;
  /** A corrida que cumpriu a meta. */
  reached: Run | null;
};

export function planWeek(goal: PlanGoal, runs: Run[], now: Date): PlanWeek {
  const valid = runs.filter(isValid);
  const monday = startOfWeek(now).getTime();
  const at = (r: Run) => Date.parse(r.startedAt);
  const before = valid.filter((r) => at(r) < monday && at(r) >= monday - 28 * DAY_MS);
  const longest = Math.max(0, ...before.map((r) => r.distanceM));
  const week = Math.max(0, weekNumber(now) - weekNumber(new Date(goal.since)));
  const recovery = isRecovery(week) && longest > 0;
  const predictedS = predictSeconds(valid, goal.meters, now)?.seconds ?? null;
  const goalPace = goal.targetS === null ? null : goal.targetS / (goal.meters / 1000);
  const pace = predictedS === null ? null : predictedS / (goal.meters / 1000);

  const growing = Math.min(goal.meters, grow(longest));
  const long = recovery ? Math.max(1000, roundTo(longest * 0.7)) : growing;
  // Com tempo marcado, o dia da meta espera a previsão chegar perto.
  const near = goal.targetS === null || (predictedS !== null && predictedS <= goal.targetS * 1.02);
  const attempt = !recovery && growing >= goal.meters * SHORTFALL && near;
  const main: Workout = { kind: attempt ? 'meta' : 'longo', distanceM: attempt ? goal.meters : Math.min(long, goal.meters), paceS: attempt ? goalPace : null, run: null };

  const others: Workout[] = [];
  if (goalPace !== null && pace !== null && longest >= 2000 && !recovery) {
    // Um pouco mais rápido que hoje, sem pular direto para o ritmo da meta.
    others.push({ kind: 'ritmo', distanceM: Math.min(8000, Math.max(1000, roundTo(longest * 0.5))), paceS: Math.round(Math.max(goalPace, pace * 0.97)), run: null });
  }
  while (others.length < goal.days - 1) others.unshift({ kind: 'leve', distanceM: Math.max(1000, roundTo(long * 0.6)), paceS: null, run: null });

  // Cada corrida da semana cumpre um treino só, começando pelo mais longo.
  const free = valid.filter((r) => at(r) >= monday && at(r) <= now.getTime()).sort((a, b) => a.distanceM - b.distanceM);
  for (const w of [main, ...[...others].sort((a, b) => b.distanceM - a.distanceM)]) {
    const i = free.findIndex((r) => r.distanceM >= w.distanceM * (w.kind === 'meta' ? SHORTFALL : 0.95) && (w.paceS === null || paceOf(r) <= w.paceS * (w.kind === 'meta' ? 1 : 1.03)));
    if (i >= 0) [w.run] = free.splice(i, 1);
  }

  let weeksLeft = 1;
  for (let l = recovery ? longest : growing; l < goal.meters * SHORTFALL && weeksLeft < 60; weeksLeft++) {
    if (!isRecovery(week + weeksLeft)) l = grow(l);
  }
  const reached = valid.filter((r) => at(r) >= Date.parse(goal.since) && r.distanceM >= goal.meters * SHORTFALL && (goalPace === null || paceOf(r) <= goalPace))
    .sort((a, b) => at(a) - at(b))[0] ?? null;
  return { workouts: [...others, main], week: week + 1, recovery, weeksLeft, predictedS, reached };
}

/** O tempo chega em minutos. Null se não for um número; `rapido` se nem um recordista faria. */
export function parseTarget(text: string, meters: number): number | null | 'rapido' {
  const clean = text.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d+)?$/.test(clean) || Number(clean) <= 0) return null;
  const seconds = Math.round(Number(clean) * 60);
  return tooFast({ distanceM: meters, durationS: seconds }) ? 'rapido' : seconds;
}
