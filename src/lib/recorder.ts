import { distanceBetween } from './geo';
import type { TrackPoint } from './types';

/** Leituras menos precisas que isto são ignoradas. */
export const MAX_ACCURACY_M = 35;
const MIN_STEP_M = 5;
/** Mais rápido que o recorde mundial dos 100 m: só pode ser salto do GPS. */
const MAX_SPEED_MS = 12.5;

/** Pausa automática: este tempo sem sair do lugar, com sinal bom. Mais devagar que isto ninguém está nem caminhando. */
const STILL_AFTER_MS = 10_000;
const STILL_SPEED_MS = 0.5;
const STILL_ACCURACY_M = 20;
/** Distância do ponto de parada que mostra que a pessoa voltou a andar. */
const MOVING_AGAIN_M = 8;

export type Recording = {
  status: 'idle' | 'running' | 'paused';
  startedAt: number | null;
  /** Tempo acumulado até a última pausa. */
  activeMs: number;
  /** Quando o trecho atual começou; null se parado. */
  runningSince: number | null;
  distanceM: number;
  segments: TrackPoint[][];
  /** Na pausa automática: desde quando está sem andar e a última leitura ainda no mesmo lugar. */
  still: { since: number; at: number } | null;
  /** Tempo total descontado pela pausa automática. */
  stillMs: number;
};

export type RecordingAction =
  | { type: 'start' | 'pause'; now: number }
  | { type: 'point'; now: number; lat: number; lon: number; accuracy: number | null; autoPause?: boolean };

export const emptyRecording: Recording = {
  status: 'idle', startedAt: null, activeMs: 0, runningSince: null, distanceM: 0, segments: [], still: null, stillMs: 0,
};

/**
 * Passa a hora da leitura do GPS para o relógio do aparelho. Com a tela apagada as leituras chegam atrasadas e
 * em blocos, então a hora da chegada não serve. O menor atraso já visto é a diferença entre os dois relógios.
 */
export function fixClock(): (timestamp: number, now: number) => number {
  let offset = Infinity;
  return (timestamp, now) => {
    offset = Math.min(offset, now - timestamp);
    return timestamp + offset;
  };
}

export function elapsedMs(r: Recording, now: number): number {
  return r.activeMs + (r.runningSince === null ? 0 : Math.max(0, now - r.runningSince));
}

export function recordingReducer(r: Recording, action: RecordingAction): Recording {
  switch (action.type) {
    case 'start':
      if (r.status === 'running') return r;
      return {
        ...r,
        status: 'running',
        startedAt: r.startedAt ?? action.now,
        runningSince: action.now,
        segments: [...r.segments, []],
        still: null,
      };
    case 'pause':
      if (r.status !== 'running') return r;
      return { ...r, status: 'paused', activeMs: elapsedMs(r, action.now), runningSince: null, still: null };
    case 'point': {
      if (r.status !== 'running') return r;
      if (r.still) return whileStill(r, r.still, action);
      // Leitura antiga, de antes do início ou da retomada.
      if (r.runningSince !== null && action.now < r.runningSince) return r;
      const accuracy = action.accuracy ?? 0;
      if (accuracy > MAX_ACCURACY_M) return r;
      const point: TrackPoint = [action.lat, action.lon, elapsedMs(r, action.now)];
      const current = r.segments[r.segments.length - 1];
      const last = current[current.length - 1];
      let step = 0;
      if (last) {
        step = distanceBetween(last, point);
        // Parado, o GPS "passeia" alguns metros; não conte isso como corrida.
        const seconds = (point[2] - last[2]) / 1000;
        if (step < Math.max(MIN_STEP_M, accuracy / 2)) {
          const stopped = action.autoPause && accuracy <= STILL_ACCURACY_M
            && seconds * 1000 >= STILL_AFTER_MS && step / seconds < STILL_SPEED_MS;
          if (!stopped) return r;
          // O relógio volta para quando a pessoa parou.
          return { ...r, activeMs: last[2], runningSince: null, still: { since: action.now - seconds * 1000, at: action.now } };
        }
        if (seconds <= 0 || step / seconds > MAX_SPEED_MS) return r;
      }
      return {
        ...r,
        distanceM: r.distanceM + step,
        segments: [...r.segments.slice(0, -1), [...current, point]],
      };
    }
  }
}

/** Uma leitura durante a pausa automática. */
function whileStill(r: Recording, still: NonNullable<Recording['still']>, action: Extract<RecordingAction, { type: 'point' }>): Recording {
  if (action.now <= still.at) return r;
  const resume = (at: number): Recording => ({ ...r, runningSince: at, still: null, stillMs: r.stillMs + at - still.since });
  if (!action.autoPause) return resume(action.now);
  const accuracy = action.accuracy ?? 0;
  if (accuracy > MAX_ACCURACY_M) return r;
  const last = r.segments[r.segments.length - 1].at(-1);
  if (!last) return resume(action.now);
  const step = distanceBetween(last, [action.lat, action.lon]);
  if (step < MIN_STEP_M) return { ...r, still: { ...still, at: action.now } };
  if (step < Math.max(MOVING_AGAIN_M, accuracy * 0.75)) return r;
  // Conta desde a última leitura no lugar da parada, para os primeiros metros terem distância e tempo.
  const moved = recordingReducer(resume(still.at), action);
  return moved.distanceM > r.distanceM ? moved : r;
}

/** Como a gravação fica guardada: parada, com a hora em que ainda corria. */
export type Draft = Recording & { runningAt?: number };

const SAME_STRETCH_MS = 60_000;
const SAME_RUN_MS = 30 * 60_000;

export function toDraft(r: Recording, now: number): Draft {
  if (r.status === 'running' && r.still) return { ...r, status: 'paused', runningAt: now };
  return r.status === 'running' ? { ...recordingReducer(r, { type: 'pause', now }), runningAt: now } : r;
}

/** O app fechou no meio de uma corrida e abriu de novo. */
export function resumeDraft({ runningAt, ...saved }: Draft, now: number, keepsRecording: boolean): Recording {
  // Gravações guardadas por uma versão anterior não têm todos os campos.
  const { still, ...rest } = { ...emptyRecording, ...saved };
  const rec: Recording = { ...rest, still: null };
  if (!keepsRecording || runningAt === undefined || now - runningAt > SAME_RUN_MS) return rec;
  // Um intervalo curto faz parte da corrida. Num longo ninguém mediu a distância, então ele também não conta no tempo.
  const short = now - runningAt <= SAME_STRETCH_MS;
  if (short && still) return { ...rec, status: 'running', still };
  return short
    ? { ...rec, status: 'running', runningSince: runningAt }
    : recordingReducer(rec, { type: 'start', now });
}
