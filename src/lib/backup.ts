import type { Run, Track } from './types';

export type Backup = { app: 'corridas'; version: 1; runs: Run[]; tracks: Record<string, Track> };

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function isRun(v: unknown): v is Run {
  const r = v as Run | null;
  return (
    typeof r === 'object' && r !== null &&
    typeof r.id === 'string' && r.id !== '' &&
    typeof r.startedAt === 'string' && !Number.isNaN(Date.parse(r.startedAt)) &&
    isNumber(r.distanceM) && r.distanceM > 0 &&
    isNumber(r.durationS) && r.durationS > 0 &&
    (r.stoppedS === undefined || (isNumber(r.stoppedS) && r.stoppedS >= 0)) &&
    (r.fastestKmS === undefined || (isNumber(r.fastestKmS) && r.fastestKmS >= 0)) &&
    typeof r.note === 'string' &&
    (r.updatedAt === undefined || (Number.isSafeInteger(r.updatedAt) && r.updatedAt >= 0)) &&
    (r.source === 'manual' || r.source === 'gps')
  );
}

export function isTrack(v: unknown): v is Track {
  const t = v as Track | null;
  return (
    typeof t === 'object' && t !== null &&
    Array.isArray(t.splits) && t.splits.every(isNumber) &&
    (t.climbs === undefined || (Array.isArray(t.climbs) && t.climbs.every(isNumber))) &&
    (t.dropM === undefined || (isNumber(t.dropM) && t.dropM >= 0)) &&
    Array.isArray(t.segments) &&
    t.segments.every((s) => Array.isArray(s) &&
      s.every((p) => Array.isArray(p) && p.length === 3 && p.every(isNumber)))
  );
}

/** Lança um erro se o arquivo não for um backup deste app. */
export function parseBackup(text: string): Backup {
  let data: Partial<Backup> | null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Este arquivo não é um backup do Corre Aí.');
  }
  if (data?.app !== 'corridas' || !Array.isArray(data.runs) || !data.runs.every(isRun)) {
    throw new Error('Este arquivo não é um backup do Corre Aí.');
  }
  const tracks = Object.fromEntries(
    Object.entries(data.tracks ?? {}).filter(([, track]) => isTrack(track)),
  );
  return { app: 'corridas', version: 1, runs: data.runs, tracks };
}
