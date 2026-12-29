import { distanceBetween } from './geo';
import { RACES } from './insights';
import type { Run, TrackPoint } from './types';
import { isValid } from './valid';

const DAY_MS = 86_400_000;
const at = (r: Run) => Date.parse(r.startedAt);
export const paceOf = (r: Pick<Run, 'distanceM' | 'durationS'>): number => r.durationS / (r.distanceM / 1000);

export type MonthPace = {
  date: Date;
  /** Null sem corrida no mês. */
  paceS: number | null;
  distanceM: number;
  count: number;
};

/** O ritmo de cada mês, do mais antigo para o atual. Corridas com menos de 1 km ficam de fora. */
export function paceByMonth(runs: Run[], months: number, now: Date): MonthPace[] {
  const valid = runs.filter((r) => isValid(r) && r.distanceM >= 1000);
  return Array.from({ length: months }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - months + 1 + i, 1);
    const list = valid.filter((r) => {
      const d = new Date(r.startedAt);
      return d.getFullYear() === date.getFullYear() && d.getMonth() === date.getMonth();
    });
    const distanceM = list.reduce((sum, r) => sum + r.distanceM, 0);
    const durationS = list.reduce((sum, r) => sum + r.durationS, 0);
    return { date, distanceM, count: list.length, paceS: list.length === 0 ? null : durationS / (distanceM / 1000) };
  });
}

/** Corridas de até 90 dias mostram a forma de hoje. */
const FORM_DAYS = 90;
const MIN_BASE_M = 1500;

export type Prediction = {
  label: string;
  meters: number;
  seconds: number;
  /** O tempo se a pessoa cansar mais do que o normal até o fim; igual a `seconds` quando já correu a distância. */
  slowS: number;
  /** Quanto mudou em 90 dias; negativo é mais rápido, null sem corridas antes. */
  changeS: number | null;
  base: Run;
};

/** Riegel a partir da corrida que dá o melhor tempo. O expoente maior é para quem ainda não treinou a distância. */
export function predictSeconds(runs: Run[], meters: number, now: Date): { seconds: number; slowS: number; base: Run } | null {
  const recent = runs.filter((r) => isValid(r) && r.distanceM >= MIN_BASE_M && at(r) <= now.getTime() && at(r) > now.getTime() - FORM_DAYS * DAY_MS);
  const time = (r: Run, power: number) => r.durationS * (meters / r.distanceM) ** power;
  const base = recent.reduce<Run | null>((best, r) => (best && time(best, 1.06) <= time(r, 1.06) ? best : r), null);
  if (!base) return null;
  return { base, seconds: Math.round(time(base, 1.06)), slowS: Math.round(time(base, meters > base.distanceM * 1.05 ? 1.12 : 1.06)) };
}

export function predictions(runs: Run[], now: Date): Prediction[] {
  const before = new Date(now.getTime() - FORM_DAYS * DAY_MS);
  return RACES.flatMap(({ label, meters }) => {
    const today = predictSeconds(runs, meters, now);
    if (!today) return [];
    const past = predictSeconds(runs, meters, before);
    return { label, meters, ...today, changeS: past && today.seconds - past.seconds };
  });
}

const SAMPLES = 32;
/** O GPS erra alguns metros, e a pessoa pode trocar de calçada. */
const NEAR_M = 60;
/** Trajeto muito curto passaria por igual a qualquer outro do mesmo quarteirão. */
const MIN_ROUTE_M = 800;

/** Pontos a distâncias iguais ao longo do trajeto, para comparar trajetos gravados em ritmos diferentes. */
export function sampleRoute(segments: TrackPoint[][], count = SAMPLES): TrackPoint[] {
  const points = segments.flat();
  const covered = [0];
  for (let i = 1; i < points.length; i++) covered.push(covered[i - 1] + distanceBetween(points[i - 1], points[i]));
  const total = covered.at(-1) ?? 0;
  if (total < MIN_ROUTE_M) return [];
  let i = 0;
  return Array.from({ length: count }, (_, n) => {
    const target = (total * n) / (count - 1);
    while (i < points.length - 1 && covered[i + 1] < target) i++;
    const [a, b] = [points[i], points[Math.min(i + 1, points.length - 1)]];
    const step = covered[Math.min(i + 1, points.length - 1)] - covered[i];
    const k = step > 0 ? (target - covered[i]) / step : 0;
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  });
}

/** O mesmo caminho, no mesmo sentido: cada pedaço de um passa perto do mesmo pedaço do outro. */
export function sameRoute(a: TrackPoint[], b: TrackPoint[]): boolean {
  if (a.length === 0 || a.length !== b.length) return false;
  // Um pequeno desvio no começo desloca todos os pontos: vale o mais perto entre os vizinhos.
  const close = a.filter((p, i) => b.slice(Math.max(0, i - 3), i + 4).some((q) => distanceBetween(p, q) <= NEAR_M)).length;
  return close >= a.length * 0.85;
}

export type RouteGroup = { runs: Run[]; best: Run; segments: TrackPoint[][] };

/** Os trajetos feitos mais de uma vez, do mais repetido para o menos. As corridas vêm da mais nova para a mais antiga. */
export function routeGroups(tracks: { run: Run; segments: TrackPoint[][] }[]): RouteGroup[] {
  const groups: { route: TrackPoint[]; meters: number; runs: Run[]; segments: TrackPoint[][] }[] = [];
  for (const { run, segments } of [...tracks].sort((a, b) => at(b.run) - at(a.run))) {
    if (!isValid(run)) continue;
    const route = sampleRoute(segments);
    if (route.length === 0) continue;
    const group = groups.find((g) => Math.abs(run.distanceM / g.meters - 1) <= 0.12 && sameRoute(g.route, route));
    if (group) group.runs.push(run);
    else groups.push({ route, meters: run.distanceM, runs: [run], segments });
  }
  return groups.filter((g) => g.runs.length > 1).sort((a, b) => b.runs.length - a.runs.length)
    .map(({ runs, segments }) => ({ runs, segments, best: runs.reduce((best, r) => (paceOf(r) < paceOf(best) ? r : best)) }));
}
