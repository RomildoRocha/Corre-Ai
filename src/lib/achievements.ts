import { startOfWeek } from './stats';
import type { Run } from './types';

export type Achievement = {
  id: string;
  label: string;
  detail: string;
  /** A corrida que trouxe a conquista; null se ainda não veio. */
  run: Run | null;
  /** De 0 a 1. */
  progress: number;
};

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

export function achievements(runs: Run[]): Achievement[] {
  const ordered = [...runs].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));

  /** Percorre as corridas em ordem; a conquista vem na primeira em que o valor chega à meta. */
  const reach = (id: string, label: string, detail: string, target: number, value: (run: Run) => number): Achievement => {
    let best = 0;
    for (const run of ordered) {
      best = Math.max(best, value(run));
      if (best >= target) return { id, label, detail, run, progress: 1 };
    }
    return { id, label, detail, run: null, progress: best / target };
  };
  const single = (label: string, meters: number) =>
    reach(`distancia-${meters}`, label, `Corra ${label.toLowerCase()} de uma vez.`, meters * SHORTFALL, (r) => r.distanceM);
  const total = (km: number) => {
    let sum = 0;
    return reach(`total-${km}`, `${km} km somados`, `Some ${km} km em todas as suas corridas.`, km * 1000, (r) => (sum += r.distanceM));
  };
  const count = (n: number) => {
    let runs = 0;
    return reach(`corridas-${n}`, `${n} corridas`, `Registre ${n} corridas.`, n, () => ++runs);
  };
  const streak = (weeks: number) => {
    let last = -1;
    let length = 0;
    return reach(`semanas-${weeks}`, `${weeks} semanas seguidas`, `Corra pelo menos uma vez por semana, ${weeks} semanas sem falhar.`, weeks, (r) => {
      const week = weekNumber(new Date(r.startedAt));
      if (week !== last) length = week === last + 1 ? length + 1 : 1;
      last = week;
      return length;
    });
  };
  const under = (minutes: number) =>
    reach(`5km-${minutes}`, `5 km abaixo de ${minutes} minutos`, `Corra 5 km ou mais com ritmo melhor que ${minutes / 5}:00 por km.`, 1, (r) =>
      r.distanceM >= 5000 * SHORTFALL ? Math.min(1, (minutes * 12) / (r.durationS / (r.distanceM / 1000)) ) : 0);

  return [
    reach('primeira', 'Primeira corrida', 'Registre sua primeira corrida.', 1, () => 1),
    single('5 km', 5000),
    single('10 km', 10000),
    single('Meia maratona', 21097.5),
    single('Maratona', 42195),
    under(30),
    under(25),
    count(10), count(50), count(100),
    streak(4), streak(12), streak(26), streak(52),
    total(50), total(100), total(500), total(1000),
  ];
}
