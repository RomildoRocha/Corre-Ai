import { formatKmShort } from './format';
import { startOfWeek } from './stats';
import type { Run } from './types';
import { isValid } from './valid';

export type Achievement = {
  id: string;
  /** Nome da família e nível, como "Passada II". */
  label: string;
  family: string;
  level: string;
  detail: string;
  /** A meta em poucas palavras, para a estante do perfil. */
  short: string;
  /** A corrida que trouxe a conquista; null se ainda não veio. */
  run: Run | null;
  done: boolean;
  /** De 0 a 1. */
  progress: number;
  /** Quanto falta, como "8,8 km"; null quando a conta não ajuda. */
  left: string | null;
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
  const weeks = new Set(runs.filter(isValid).map((r) => weekNumber(new Date(r.startedAt))));
  let week = weekNumber(now);
  if (!weeks.has(week)) week -= 1;
  let streak = 0;
  while (weeks.has(week - streak)) streak += 1;
  return streak;
}

type Goal = {
  target: number;
  detail: string;
  short: string;
  /** Recebe as corridas da mais antiga para a mais nova. */
  value: (run: Run) => number;
  /** Quanto já foi, quando não é o melhor valor até hoje. */
  current?: number;
  left?: (missing: number) => string;
};

const inKm = (meters: number) => `${formatKmShort(Math.max(100, meters))} km`;

/** `invited` é quantos convidados já correram. Só o servidor sabe. */
export function achievements(runs: Run[], now = new Date(), invited = 0): Achievement[] {
  const ordered = runs.filter(isValid).sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));

  /** Cada meta é um nível. A conquista vem na primeira corrida em que o valor chega à meta. */
  const family = (name: string, goals: Goal[]): Achievement[] => {
    const levels = goals.map(({ target, detail, short, value, current, left }, i): Achievement => {
      let best = 0;
      const run = ordered.find((r) => (best = Math.max(best, value(r))) >= target) ?? null;
      return {
        id: `${name}-${i + 1}`, family: name, level: ROMAN[i], label: `${name} ${ROMAN[i]}`, detail, short, run, done: run !== null,
        progress: run ? 1 : Math.min(1, (current ?? best) / target),
        left: run ? null : left?.(target - (current ?? best)) ?? null,
      };
    });
    // Quem chega a um nível tem os anteriores: 60 km em 4 meses pode vir sem 40 km em 3.
    for (let i = levels.length - 2; i >= 0; i--) {
      const above = levels[i + 1].run;
      const { run } = levels[i];
      if (above && (!run || Date.parse(above.startedAt) < Date.parse(run.startedAt))) levels[i] = { ...levels[i], run: above, done: true, progress: 1, left: null };
    }
    return levels;
  };

  const invites = (goals: number[]): Achievement[] => goals.map((n, i) => {
    const people = n === 1 ? '1 convidado' : `${n === 1000 ? '1.000' : n} convidados`;
    return {
      id: `Pelotão-${i + 1}`, family: 'Pelotão', level: ROMAN[i], label: `Pelotão ${ROMAN[i]}`, short: people, run: null, done: invited >= n,
      detail: `Tenha ${people} pelo seu link que já ${n === 1 ? 'gravou' : 'gravaram'} uma corrida com GPS.`, progress: Math.min(1, invited / n),
      left: invited >= n ? null : `${n - invited} ${n - invited === 1 ? 'convidado' : 'convidados'}`,
    };
  });

  const single = (short: string, meters: number, label = short): Goal =>
    ({ target: meters * SHORTFALL, detail: `Corra ${label} de uma vez.`, short, value: (r) => r.distanceM, left: (m) => inKm(m + meters * (1 - SHORTFALL)) });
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
    return { target: km * 1000, detail, short: months === 1 ? `${km} km no mês` : `${km} km em ${months} meses`, value, current, left: inKm };
  };
  const total = (km: number): Goal => {
    let sum = 0;
    return { target: km * 1000, detail: `Some ${km} km em todas as suas corridas.`, short: `${km} km somados`, value: (r) => (sum += r.distanceM), left: inKm };
  };
  const count = (n: number): Goal => {
    let registered = 0;
    return { target: n, detail: n === 1 ? 'Grave sua primeira corrida com GPS.' : `Grave ${n} corridas com GPS.`, short: n === 1 ? '1 corrida' : `${n} corridas`, value: () => ++registered, left: (k) => `${k} ${k === 1 ? 'corrida' : 'corridas'}` };
  };
  const streak = (weeks: number): Goal => {
    let last = -1;
    let length = 0;
    return {
      target: weeks, detail: `Corra pelo menos uma vez por semana, ${weeks} semanas sem falhar.`, short: `${weeks} semanas seguidas`,
      value: (r) => {
        const week = weekNumber(new Date(r.startedAt));
        if (week !== last) length = week === last + 1 ? length + 1 : 1;
        last = week;
        return length;
      },
    };
  };
  const under = (minutes: number): Goal => ({
    target: 1, detail: `Corra 5 km ou mais com ritmo melhor que ${minutes / 5}:00 por km.`, short: `5 km em ${minutes} min`,
    value: (r) => (r.distanceM >= 5000 * SHORTFALL ? Math.min(1, (minutes * 12) / (r.durationS / (r.distanceM / 1000))) : 0),
  });

  return [
    ...family('Passada', [
      single('1 km', 1000), single('5 km', 5000), single('10 km', 10000), single('15 km', 15000),
      single('meia maratona', 21097.5, 'uma meia maratona, 21,1 km,'), single('30 km', 30000), single('maratona', 42195, 'uma maratona, 42,2 km,'),
    ]),
    ...family('Fôlego', [10, 20, 30, 50, 100, 150, 200].map((km) => period(km, 1))),
    ...family('Estrada', [period(20, 2), period(40, 3), period(60, 4), period(100, 5), period(150, 6)]),
    ...family('Constância', [streak(4), streak(12), streak(26), streak(52)]),
    ...family('Rodagem', [total(50), total(100), total(500), total(1000)]),
    ...family('Largada', [count(1), count(10), count(50), count(100)]),
    ...family('Flecha', [under(30), under(25)]),
    ...invites([1, 10, 100, 1000]),
  ];
}

/** Uma lista por família, na ordem dos níveis. */
export const families = (all: Achievement[]): Achievement[][] => [...new Set(all.map((a) => a.family))].map((name) => all.filter((a) => a.family === name));

/** O nível em cada família de troféus, de 0 a quantos níveis ela tem. */
export type Levels = Record<string, number>;
export const trophyLevels = (runs: Run[], now?: Date, invited?: number): Levels =>
  Object.fromEntries(families(achievements(runs, now, invited)).map((levels) => [levels[0].family, levels.filter((a) => a.done).length]));

/** As conquistas que uma corrida trouxe, só com o nível mais alto de cada família. */
export const achievementsFrom = (runs: Run[], id: string): Achievement[] =>
  families(achievements(runs).filter((a) => a.run?.id === id)).map((levels) => levels[levels.length - 1]);
