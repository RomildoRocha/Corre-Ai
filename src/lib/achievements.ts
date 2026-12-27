import { startOfWeek } from './stats';
import type { Run } from './types';

export type Achievement = {
  id: string;
  /** Nome da família e nível, como "Passada II". */
  label: string;
  family: string;
  level: string;
  detail: string;
  /** A corrida que trouxe a conquista; null se ainda não veio. */
  run: Run | null;
  /** De 0 a 1. */
  progress: number;
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const monthNumber = (date: Date) => date.getFullYear() * 12 + date.getMonth();

/** O GPS pode medir uma prova de 5 km como 4,96 km. */
const SHORTFALL = 0.99;

/** Conta semanas de calendário, e não milissegundos, para o horário de verão não atrapalhar. */
const weekNumber = (date: Date) => {
  const monday = startOfWeek(date);
  return Math.round(Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate()) / 604_800_000);
};

/** Semanas seguidas com corrida até agora. A semana atual ainda pode ser salva, então não quebra a sequência. */
export function currentStreak(runs: Run[], now: Date): number {
  const weeks = new Set(runs.map((r) => weekNumber(new Date(r.startedAt))));
  let week = weekNumber(now);
  if (!weeks.has(week)) week -= 1;
  let streak = 0;
  while (weeks.has(week - streak)) streak += 1;
  return streak;
}

type Goal = {
  target: number;
  detail: string;
  /** Recebe as corridas da mais antiga para a mais nova. */
  value: (run: Run) => number;
  /** Quanto já foi, quando não é o melhor valor até hoje. */
  current?: number;
};

export function achievements(runs: Run[], now = new Date()): Achievement[] {
  const ordered = [...runs].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));

  /** Cada meta é um nível. A conquista vem na primeira corrida em que o valor chega à meta. */
  const family = (name: string, goals: Goal[]): Achievement[] => goals.map(({ target, detail, value, current }, i) => {
    let best = 0;
    const run = ordered.find((r) => (best = Math.max(best, value(r))) >= target) ?? null;
    return {
      id: `${name}-${i + 1}`, family: name, level: ROMAN[i], label: `${name} ${ROMAN[i]}`, detail, run,
      progress: run ? 1 : Math.min(1, (current ?? best) / target),
    };
  });

  const single = (label: string, meters: number): Goal =>
    ({ target: meters * SHORTFALL, detail: `Corra ${label} de uma vez.`, value: (r) => r.distanceM });
  /** Meses de calendário seguidos, terminando no mês da corrida. */
  const period = (km: number, months: number): Goal => {
    const sums = new Map<number, number>();
    const upTo = (month: number) => Array.from({ length: months }, (_, i) => sums.get(month - i) ?? 0).reduce((a, b) => a + b, 0);
    const value = (r: Run) => {
      const month = monthNumber(new Date(r.startedAt));
      sums.set(month, (sums.get(month) ?? 0) + r.distanceM);
      return upTo(month);
    };
    const first = monthNumber(now) - months + 1;
    const current = ordered.reduce((sum, r) => {
      const month = monthNumber(new Date(r.startedAt));
      return month >= first && month <= monthNumber(now) ? sum + r.distanceM : sum;
    }, 0);
    const detail = months === 1 ? `Corra ${km} km no mesmo mês.` : `Corra ${km} km em ${months} meses seguidos.`;
    return { target: km * 1000, detail, value, current };
  };
  const total = (km: number): Goal => {
    let sum = 0;
    return { target: km * 1000, detail: `Some ${km} km em todas as suas corridas.`, value: (r) => (sum += r.distanceM) };
  };
  const count = (n: number): Goal => {
    let registered = 0;
    return { target: n, detail: n === 1 ? 'Registre sua primeira corrida.' : `Registre ${n} corridas.`, value: () => ++registered };
  };
  const streak = (weeks: number): Goal => {
    let last = -1;
    let length = 0;
    return {
      target: weeks, detail: `Corra pelo menos uma vez por semana, ${weeks} semanas sem falhar.`,
      value: (r) => {
        const week = weekNumber(new Date(r.startedAt));
        if (week !== last) length = week === last + 1 ? length + 1 : 1;
        last = week;
        return length;
      },
    };
  };
  const under = (minutes: number): Goal => ({
    target: 1, detail: `Corra 5 km ou mais com ritmo melhor que ${minutes / 5}:00 por km.`,
    value: (r) => (r.distanceM >= 5000 * SHORTFALL ? Math.min(1, (minutes * 12) / (r.durationS / (r.distanceM / 1000))) : 0),
  });

  return [
    ...family('Passada', [
      single('1 km', 1000), single('5 km', 5000), single('10 km', 10000), single('15 km', 15000),
      single('uma meia maratona, 21,1 km,', 21097.5), single('30 km', 30000), single('uma maratona, 42,2 km,', 42195),
    ]),
    ...family('Fôlego', [period(10, 1), period(20, 1), period(30, 1)]),
    ...family('Estrada', [period(20, 2), period(40, 3), period(60, 4)]),
    ...family('Constância', [streak(4), streak(12), streak(26), streak(52)]),
    ...family('Rodagem', [total(50), total(100), total(500), total(1000)]),
    ...family('Largada', [count(1), count(10), count(50), count(100)]),
    ...family('Flecha', [under(30), under(25)]),
  ];
}

/** Uma lista por família, na ordem dos níveis. */
export const families = (all: Achievement[]): Achievement[][] => [...new Set(all.map((a) => a.family))].map((name) => all.filter((a) => a.family === name));

/** As conquistas que uma corrida trouxe, só com o nível mais alto de cada família. */
export const achievementsFrom = (runs: Run[], id: string): Achievement[] =>
  families(achievements(runs).filter((a) => a.run?.id === id)).map((levels) => levels[levels.length - 1]);
