import type { Run } from './types';

/** Segunda-feira, 00:00, da semana que contém a data. */
export function startOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export type Week = { start: Date; distanceM: number; durationS: number; count: number };

export function weeklyTotals(runs: Run[], weeks: number, now: Date): Week[] {
  const first = startOfWeek(now);
  const result: Week[] = Array.from({ length: weeks }, (_, i) => {
    const start = new Date(first);
    start.setDate(start.getDate() - 7 * (weeks - 1 - i));
    return { start, distanceM: 0, durationS: 0, count: 0 };
  });
  const byStart = new Map(result.map((w) => [w.start.getTime(), w]));
  for (const run of runs) {
    const week = byStart.get(startOfWeek(new Date(run.startedAt)).getTime());
    if (!week) continue;
    week.distanceM += run.distanceM;
    week.durationS += run.durationS;
    week.count += 1;
  }
  return result;
}

export const newestFirst = (runs: Run[]): Run[] => [...runs].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));

export type Month = { key: string; date: Date; distanceM: number; runs: Run[] };

export function groupByMonth(runs: Run[]): Month[] {
  const months = new Map<string, Month>();
  for (const run of [...runs].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))) {
    const d = new Date(run.startedAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const month = months.get(key) ?? { key, date: d, distanceM: 0, runs: [] };
    month.distanceM += run.distanceM;
    month.runs.push(run);
    months.set(key, month);
  }
  return [...months.values()];
}
