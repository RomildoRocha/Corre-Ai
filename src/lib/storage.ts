import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Backup } from './backup';
import type { Recording } from './recorder';
import type { Run, Track } from './types';

const RUNS = 'corridas:runs';
const GOAL = 'corridas:goal';
const DRAFT = 'corridas:draft';
const trackKey = (id: string) => `corridas:track:${id}`;

export const DEFAULT_GOAL_M = 20000;

async function read<T>(key: string, fallback: T): Promise<T> {
  const text = await AsyncStorage.getItem(key);
  return text === null ? fallback : (JSON.parse(text) as T);
}
const write = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value));

export const loadRuns = () => read<Run[]>(RUNS, []);
export const loadGoal = () => read<number>(GOAL, DEFAULT_GOAL_M);
export const saveGoal = (meters: number) => write(GOAL, meters);

export const loadDraft = () => read<Recording | null>(DRAFT, null);
export const saveDraft = (draft: Recording) => write(DRAFT, draft);
export const clearDraft = () => AsyncStorage.removeItem(DRAFT);

export const loadTrack = (id: string) => read<Track | null>(trackKey(id), null);

// Uma gravação por vez, sempre a partir do que está salvo: outra aba pode ter mudado a lista.
let queue: Promise<unknown> = Promise.resolve();
function updateRuns(change: (runs: Run[]) => Run[]): Promise<Run[]> {
  const result = queue.then(async () => {
    const next = change(await loadRuns());
    await write(RUNS, next);
    return next;
  });
  queue = result.catch(() => undefined);
  return result;
}

export async function putRun(run: Run, track?: Track): Promise<Run[]> {
  const runs = await updateRuns((all) => [...all.filter((r) => r.id !== run.id), run]);
  if (track) {
    // Sem espaço para o mapa, a corrida em si continua salva.
    await write(trackKey(run.id), track).catch((e) => console.warn('Mapa não salvo', e));
  }
  return runs;
}

export async function deleteRun(id: string): Promise<Run[]> {
  const runs = await updateRuns((all) => all.filter((r) => r.id !== id));
  await AsyncStorage.removeItem(trackKey(id));
  return runs;
}

export async function createBackup(): Promise<Backup> {
  const runs = await loadRuns();
  const tracks: Record<string, Track> = {};
  for (const run of runs) {
    const track = await loadTrack(run.id);
    if (track) tracks[run.id] = track;
  }
  return { app: 'corridas', version: 1, runs, tracks };
}

/** Junta o backup ao que já existe. Corridas que já estão aqui não mudam. */
export async function mergeBackup(backup: Backup): Promise<{ runs: Run[]; added: number }> {
  let added: Run[] = [];
  const runs = await updateRuns((all) => {
    const seen = new Set(all.map((r) => r.id));
    added = backup.runs.filter((r) => !seen.has(r.id) && seen.add(r.id));
    return [...all, ...added];
  });
  for (const run of added) {
    const track = backup.tracks[run.id];
    if (track) await write(trackKey(run.id), track).catch((e) => console.warn('Mapa não salvo', e));
  }
  return { runs, added: added.length };
}
