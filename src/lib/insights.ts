import type { Run } from './types';
import { tooFast } from './valid';

export const RACES = [
  { label: '5 km', meters: 5000 },
  { label: '10 km', meters: 10000 },
  { label: 'Meia maratona', meters: 21097.5 },
  { label: 'Maratona', meters: 42195 },
];

/** O GPS pode medir uma prova de 5 km como 4,96 km. */
const SHORTFALL = 0.99;
const MIN_PACE_DISTANCE_M = 1000;
const MIN_PREDICTION_DISTANCE_M = 1500;

const pace = (r: Run) => r.durationS / (r.distanceM / 1000);

export type Comparison = {
  count: number;
  averagePaceS: number;
  averageDistanceM: number;
  /** Segundos por km; negativo é mais rápido que a média. */
  paceDiffS: number;
  /** Metros; positivo é mais longa que a média. */
  distanceDiffM: number;
};

/** Compara com a média das outras corridas. Null se não houver outra. */
export function compareRun(run: Run, runs: Run[]): Comparison | null {
  const others = runs.filter((r) => r.id !== run.id && !tooFast(r));
  if (others.length === 0) return null;
  const distance = others.reduce((sum, r) => sum + r.distanceM, 0);
  const duration = others.reduce((sum, r) => sum + r.durationS, 0);
  const averagePaceS = duration / (distance / 1000);
  const averageDistanceM = distance / others.length;
  return {
    count: others.length,
    averagePaceS,
    averageDistanceM,
    paceDiffS: Math.round(pace(run)) - Math.round(averagePaceS),
    distanceDiffM: run.distanceM - averageDistanceM,
  };
}

export type PersonalRecord = { label: string; kind: 'distance' | 'pace' | 'time'; value: number; run: Run };

/** Em caso de empate, o recorde fica com a corrida mais antiga. */
export function personalRecords(runs: Run[]): PersonalRecord[] {
  const oldestFirst = runs.filter((r) => !tooFast(r)).sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  const lowest = (list: Run[], score: (r: Run) => number) =>
    list.reduce<Run | null>((best, r) => (best && score(best) <= score(r) ? best : r), null);

  const records: PersonalRecord[] = [];
  const longest = lowest(oldestFirst, (r) => -r.distanceM);
  if (longest) records.push({ label: 'Maior distância', kind: 'distance', value: longest.distanceM, run: longest });

  const fastest = lowest(oldestFirst.filter((r) => r.distanceM >= MIN_PACE_DISTANCE_M), pace);
  if (fastest) records.push({ label: 'Melhor ritmo', kind: 'pace', value: pace(fastest), run: fastest });

  for (const { label, meters } of RACES) {
    const best = lowest(oldestFirst.filter((r) => r.distanceM >= meters * SHORTFALL), pace);
    if (best) records.push({ label, kind: 'time', value: Math.round(pace(best) * (meters / 1000)), run: best });
  }
  return records;
}

/** Fórmula de Riegel: o ritmo cai um pouco conforme a distância aumenta. */
export function predictTimes(run: Run): { label: string; seconds: number }[] {
  if (run.distanceM < MIN_PREDICTION_DISTANCE_M || tooFast(run)) return [];
  return RACES.filter(({ meters }) => Math.abs(meters / run.distanceM - 1) > 0.05).map(({ label, meters }) => ({
    label,
    seconds: Math.round(run.durationS * (meters / run.distanceM) ** 1.06),
  }));
}
