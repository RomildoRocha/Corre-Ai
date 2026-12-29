import { formatMonth } from './format';
import type { Run } from './types';
import { tooFast } from './valid';

// A retrospectiva de um mês ou de um ano. Só entram períodos com corrida.

export type RecapKind = 'mes' | 'ano';
export type Recap = {
  kind: RecapKind;
  /** "Dezembro de 2026" ou "2026". */
  title: string;
  runs: number;
  distanceM: number;
  durationS: number;
  /** Dias diferentes com corrida. */
  days: number;
  longest: Run;
  /** A de melhor ritmo entre as de 1 km ou mais. */
  fastest: Run | null;
  weekday: string;
  /** Os quilômetros de cada semana do mês ou de cada mês do ano, na ordem. */
  bars: { label: string; distanceM: number }[];
  /** Metros no período anterior; null sem nada lá. */
  before: number | null;
};

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const INITIALS = [...'JFMAMJJASOND'];

/** Qualquer dia dentro do período serve de começo. */
const startOf = (kind: RecapKind, d: Date) => new Date(d.getFullYear(), kind === 'mes' ? d.getMonth() : 0, 1);
const shift = (kind: RecapKind, d: Date, by: number) => (kind === 'mes' ? new Date(d.getFullYear(), d.getMonth() + by, 1) : new Date(d.getFullYear() + by, 0, 1));

/** Do mais novo para o mais antigo. */
export function recapPeriods(runs: Run[], kind: RecapKind): Date[] {
  const starts = new Set(runs.filter((r) => !tooFast(r)).map((r) => startOf(kind, new Date(r.startedAt)).getTime()));
  return [...starts].sort((a, b) => b - a).map((t) => new Date(t));
}

/** O dia da semana com mais corridas; no empate, o de mais quilômetros. */
function favorite(runs: Run[]): string {
  const days = WEEKDAYS.map((name, i) => {
    const list = runs.filter((r) => new Date(r.startedAt).getDay() === i);
    return { name, count: list.length, distanceM: list.reduce((sum, r) => sum + r.distanceM, 0) };
  });
  return days.sort((a, b) => b.count - a.count || b.distanceM - a.distanceM)[0].name;
}

export function recapOf(runs: Run[], kind: RecapKind, period: Date): Recap | null {
  const start = startOf(kind, period);
  const inside = (from: Date) => {
    const to = shift(kind, from, 1).getTime();
    return runs.filter((r) => !tooFast(r) && Date.parse(r.startedAt) >= from.getTime() && Date.parse(r.startedAt) < to);
  };
  const sum = (list: Run[]) => list.reduce((total, r) => total + r.distanceM, 0);
  const list = inside(start);
  if (list.length === 0) return null;
  const last = inside(shift(kind, start, -1));
  const days = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  const pace = (r: Run) => r.durationS / r.distanceM;
  const slots = kind === 'ano'
    ? INITIALS.map((label, i) => ({ label, has: (d: Date) => d.getMonth() === i }))
    : Array.from({ length: Math.ceil(days / 7) }, (_, i) => ({ label: `${i * 7 + 1} a ${Math.min(days, i * 7 + 7)}`, has: (d: Date) => Math.floor((d.getDate() - 1) / 7) === i }));
  return {
    kind, title: kind === 'mes' ? formatMonth(start) : String(start.getFullYear()),
    runs: list.length, distanceM: sum(list), durationS: list.reduce((total, r) => total + r.durationS, 0),
    days: new Set(list.map((r) => new Date(r.startedAt).toDateString())).size,
    longest: list.reduce((best, r) => (r.distanceM > best.distanceM ? r : best)),
    fastest: list.filter((r) => r.distanceM >= 1000).reduce<Run | null>((best, r) => (best && pace(best) <= pace(r) ? best : r), null),
    weekday: favorite(list),
    bars: slots.map(({ label, has }) => ({ label, distanceM: sum(list.filter((r) => has(new Date(r.startedAt)))) })),
    before: last.length > 0 ? sum(last) : null,
  };
}
