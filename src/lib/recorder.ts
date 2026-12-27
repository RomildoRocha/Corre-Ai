import { distanceBetween } from './geo';
import type { TrackPoint } from './types';

/** Leituras menos precisas que isto são ignoradas. */
export const MAX_ACCURACY_M = 35;
const MIN_STEP_M = 5;
/** Mais rápido que o recorde mundial dos 100 m: só pode ser salto do GPS. */
const MAX_SPEED_MS = 12.5;

export type Recording = {
  status: 'idle' | 'running' | 'paused';
  startedAt: number | null;
  /** Tempo acumulado até a última pausa. */
  activeMs: number;
  /** Quando o trecho atual começou; null se parado. */
  runningSince: number | null;
  distanceM: number;
  segments: TrackPoint[][];
};

export type RecordingAction =
  | { type: 'start' | 'pause'; now: number }
  | { type: 'point'; now: number; lat: number; lon: number; accuracy: number | null };

export const emptyRecording: Recording = {
  status: 'idle', startedAt: null, activeMs: 0, runningSince: null, distanceM: 0, segments: [],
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
      };
    case 'pause':
      if (r.status !== 'running') return r;
      return { ...r, status: 'paused', activeMs: elapsedMs(r, action.now), runningSince: null };
    case 'point': {
      if (r.status !== 'running') return r;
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
        if (step < Math.max(MIN_STEP_M, accuracy / 2)) return r;
        const seconds = (point[2] - last[2]) / 1000;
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

/** Como a gravação fica guardada: parada, com a hora em que ainda corria. */
export type Draft = Recording & { runningAt?: number };

const SAME_STRETCH_MS = 60_000;
const SAME_RUN_MS = 30 * 60_000;

export function toDraft(r: Recording, now: number): Draft {
  return r.status === 'running' ? { ...recordingReducer(r, { type: 'pause', now }), runningAt: now } : r;
}

/** O app fechou no meio de uma corrida e abriu de novo. */
export function resumeDraft({ runningAt, ...rec }: Draft, now: number, keepsRecording: boolean): Recording {
  if (!keepsRecording || runningAt === undefined || now - runningAt > SAME_RUN_MS) return rec;
  // Um intervalo curto faz parte da corrida. Num longo ninguém mediu a distância, então ele também não conta no tempo.
  return now - runningAt <= SAME_STRETCH_MS
    ? { ...rec, status: 'running', runningSince: runningAt }
    : recordingReducer(rec, { type: 'start', now });
}
