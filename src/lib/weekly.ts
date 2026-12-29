import { formatKmShort } from './format';
import { startOfWeek } from './stats';
import type { Run } from './types';
import { isValid } from './valid';

// A sequência e as missões. As duas contam por semana, de segunda a domingo, e só com corridas que valem.

/** Conta semanas de calendário, e não milissegundos, para o horário de verão não atrapalhar. */
export const weekNumber = (date: Date): number => {
  const monday = startOfWeek(date);
  return Math.round(Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate()) / 604_800_000);
};

/** Dias até a semana virar, contando hoje: 7 na segunda, 1 no domingo. */
export const daysLeft = (now: Date): number => 7 - ((now.getDay() + 6) % 7);

export const MAX_SHIELDS = 2;
/** Semanas corridas para ganhar uma proteção. */
export const SHIELD_EVERY = 4;

export type WeekMark = 'ran' | 'shield' | 'missed' | 'open';
export type Streak = {
  count: number;
  best: number;
  shields: number;
  /** Quantas semanas faltam para a próxima proteção; null com o máximo guardado. */
  toShield: number | null;
  /** Se já houve corrida nesta semana. */
  safe: boolean;
  /** Da mais antiga para a atual, que fica `open` enquanto não tem corrida. */
  weeks: WeekMark[];
};

/** Semana sem corrida gasta uma proteção: a sequência continua, mas aquela semana não soma. */
export function streakOf(runs: Run[], now: Date, show = 12): Streak {
  const ran = new Set(runs.filter(isValid).map((r) => weekNumber(new Date(r.startedAt))));
  const current = weekNumber(now);
  let count = 0;
  let best = 0;
  let shields = 0;
  const marks = new Map<number, WeekMark>();
  for (let week = Math.min(current, ...ran); week <= current; week++) {
    if (ran.has(week)) {
      count += 1;
      best = Math.max(best, count);
      if (count % SHIELD_EVERY === 0) shields = Math.min(MAX_SHIELDS, shields + 1);
      marks.set(week, 'ran');
    } else if (week === current) marks.set(week, 'open');
    else if (shields > 0) {
      shields -= 1;
      marks.set(week, 'shield');
    } else count = 0;
  }
  return {
    count, best, shields, safe: ran.has(current),
    toShield: shields === MAX_SHIELDS ? null : SHIELD_EVERY - (count % SHIELD_EVERY),
    weeks: Array.from({ length: show }, (_, i) => marks.get(current - show + 1 + i) ?? 'missed'),
  };
}

/** A primeira semana que vale XP, a de 28 de dezembro de 2026: as anteriores não tinham missões. */
export const MISSIONS_FROM = weekNumber(new Date(2026, 11, 28));

/** O que só o servidor sabe sobre as missões. */
export type Helping = {
  /** Em que semana apareceu um amigo que mostra as corridas. A missão com amigos começa na semana seguinte; null sem nenhum. */
  friendsSince: number | null;
  /** As semanas em que a pessoa reagiu ou incentivou. */
  helped: number[];
};
export const NO_HELPING: Helping = { friendsSince: null, helped: [] };

export type Mission = {
  kind: 'vezes' | 'km' | 'longa' | 'tempo' | 'amigo';
  title: string;
  detail: string;
  /** A meta em poucas letras, para dentro do anel. */
  goal: string;
  done: boolean;
  /** De 0 a 1. */
  progress: number;
};

const KINDS = ['vezes', 'km', 'longa', 'tempo'] as const;
/** O GPS pode medir 5 km como 4,96 km. */
const SHORTFALL = 0.99;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

type Sums = { count: number; distanceM: number; durationS: number; longestM: number };
const NOTHING: Sums = { count: 0, distanceM: 0, durationS: 0, longestM: 0 };

function byWeek(runs: Run[]): Map<number, Sums> {
  const weeks = new Map<number, Sums>();
  for (const r of runs.filter(isValid)) {
    const key = weekNumber(new Date(r.startedAt));
    const w = weeks.get(key) ?? NOTHING;
    weeks.set(key, {
      count: w.count + 1, distanceM: w.distanceM + r.distanceM, durationS: w.durationS + r.durationS, longestM: Math.max(w.longestM, r.distanceM),
    });
  }
  return weeks;
}

/** As três de uma semana. As metas são o costume da pessoa nas quatro anteriores: nunca pedem mais do que ela já faz. */
function missionsIn(weeks: Map<number, Sums>, week: number, { friendsSince, helped }: Helping): Mission[] {
  const now = weeks.get(week) ?? NOTHING;
  const before = [1, 2, 3, 4].map((n) => weeks.get(week - n)).filter((w) => w !== undefined);
  const usual = (value: (w: Sums) => number) => (before.length === 0 ? 0 : before.reduce((sum, w) => sum + value(w), 0) / before.length);
  const mission = (kind: Mission['kind'], title: string, value: number, target: number, detail: string, goal: string): Mission =>
    ({ kind, title, goal, done: value >= target, progress: Math.min(1, value / target), detail: value >= target ? 'Feito' : detail });

  const run = (kind: (typeof KINDS)[number]): Mission => {
    if (kind === 'vezes') {
      const n = clamp(Math.round(usual((w) => w.count)), 2, 4);
      return mission(kind, `Corra ${n} vezes`, now.count, n, `${now.count} de ${n}`, `${n}x`);
    }
    if (kind === 'tempo') {
      const min = clamp(Math.floor(usual((w) => w.durationS) / 300) * 5, 20, 300);
      return mission(kind, `Some ${min} minutos correndo`, now.durationS, min * 60, `${Math.floor(now.durationS / 60)} de ${min} minutos`, `${min}`);
    }
    const total = kind === 'km';
    const km = total ? clamp(Math.floor(usual((w) => w.distanceM) / 1000), 3, 60) : clamp(Math.floor(usual((w) => w.longestM) / 1000), 2, 21);
    const value = total ? now.distanceM : now.longestM;
    return mission(kind, total ? `Some ${km} km` : `Corra ${km} km de uma vez`, value, km * 1000 * SHORTFALL, `${formatKmShort(value)} de ${km} km`, `${km} km`);
  };

  const [first, second, spare] = [0, 1, 2].map((i) => KINDS[(week + i) % KINDS.length]);
  const social = helped.includes(week) || (friendsSince !== null && week > friendsSince);
  return [
    run(first), run(second),
    social ? mission('amigo', 'Reaja à corrida de um amigo', helped.includes(week) ? 1 : 0, 1, 'Incentivar também vale', '') : run(spare),
  ];
}

export const missionsOf = (runs: Run[], helping: Helping, now: Date): Mission[] => missionsIn(byWeek(runs), weekNumber(now), helping);

/** Um XP por missão cumprida, desde que elas existem. */
export function missionXp(runs: Run[], helping: Helping, now: Date): number {
  const weeks = byWeek(runs);
  let xp = 0;
  for (let week = MISSIONS_FROM; week <= weekNumber(now); week++) xp += missionsIn(weeks, week, helping).filter((m) => m.done).length;
  return xp;
}
