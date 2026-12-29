import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Backup } from './backup';
import { removeCovers } from './cover';
import { mergeRecords, nextVersion, type Goal, type RunRecord } from './records';
import type { Standing } from './celebrate';
import type { Look } from './look';
import type { PlanGoal } from './plan';
import type { Draft } from './recorder';
import type { Reminder } from './reminder';
import type { Run, Track } from './types';

const RUNS = 'corridas:runs';
const GOAL = 'corridas:goal';
const DRAFT = 'corridas:draft';
const GOAL_AT = 'corridas:goal-at';
/** Corridas apagadas, para que a exclusão chegue aos outros aparelhos: { id: versão }. */
const DELETED = 'corridas:deleted';
const VOICE = 'corridas:voice';
const AUTO_PAUSE = 'corridas:auto-pause';
/** Cópia da escolha guardada na nuvem, para a gravação consultar sem abrir as telas. */
const SHARE_RUNS = 'corridas:share-runs';
/** O endereço deste aparelho no serviço de avisos, enquanto a pessoa quiser receber. */
const PUSH_TOKEN = 'corridas:push-token';
const INVITE = 'corridas:invite';
const CELEBRATED = 'corridas:celebrated';
const CELEBRATION_SOUND = 'corridas:celebration-sound';
const LOOK = 'corridas:look';
const PLAN = 'corridas:plan';
/** Quantos convidados já somaram 1 km, para a Elite valer sem internet. */
const INVITED = 'corridas:invited';
const REMINDER = 'corridas:reminder';
const SYNC_CODE = 'corridas:sync-code';
/** Onde guardar as corridas. A nuvem vem ligada; só quem já tinha corridas de antes dela responde a uma pergunta. */
const CLOUD = 'corridas:cloud';
/** O código de uma conta que ainda não foi confirmada pela nuvem, para tentar de novo com o mesmo. */
const NEW_CODE = 'corridas:new-code';
const CLOUD_SEEN = 'corridas:cloud-seen';
const GOOGLE_TRY = 'corridas:google-try';
const TRACK_PREFIX = 'corridas:track:';
const trackKey = (id: string) => TRACK_PREFIX + id;

export const DEFAULT_GOAL_M = 20000;

async function read<T>(key: string, fallback: T): Promise<T> {
  const text = await AsyncStorage.getItem(key);
  return text === null ? fallback : (JSON.parse(text) as T);
}
const write = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value));

export const loadRuns = () => read<Run[]>(RUNS, []);
export const loadGoal = () => read<number>(GOAL, DEFAULT_GOAL_M);
export async function saveGoal(meters: number): Promise<void> {
  const version = nextVersion(Date.now(), await read(GOAL_AT, 0));
  await write(GOAL, meters);
  await write(GOAL_AT, version);
}

export const loadSyncCode = () => read<string | null>(SYNC_CODE, null);
export const saveSyncCode = (code: string) => write(SYNC_CODE, code);
export const clearSyncCode = () => AsyncStorage.removeItem(SYNC_CODE);

export type CloudChoice = 'cloud' | 'local';
export const loadCloud = () => read<CloudChoice | null>(CLOUD, null);
export const saveCloud = (choice: CloudChoice) => write(CLOUD, choice);
export const loadCloudSeen = () => read(CLOUD_SEEN, false);
export const saveCloudSeen = () => write(CLOUD_SEEN, true);
export const loadNewCode = () => read<string | null>(NEW_CODE, null);
export const saveNewCode = (code: string) => write(NEW_CODE, code);
export const clearNewCode = () => AsyncStorage.removeItem(NEW_CODE);

/** O segredo do login com o Google que está aberto. */
export const loadGoogleTry = () => read<string | null>(GOOGLE_TRY, null);
export const saveGoogleTry = (verifier: string) => write(GOOGLE_TRY, verifier);
export const clearGoogleTry = () => AsyncStorage.removeItem(GOOGLE_TRY);

export const loadPushToken = () => read<string | null>(PUSH_TOKEN, null);
export const savePushToken = (token: string) => write(PUSH_TOKEN, token);
export const clearPushToken = () => AsyncStorage.removeItem(PUSH_TOKEN);

/** O convite por onde a pessoa chegou, guardado até ela criar o perfil. */
export type PendingInvite = { handle: string; code: string; at: number };
const INVITE_LASTS_MS = 30 * 86_400_000;
export async function loadInvite(): Promise<PendingInvite | null> {
  const invite = await read<PendingInvite | null>(INVITE, null);
  return invite && Date.now() - invite.at < INVITE_LASTS_MS ? invite : null;
}
export const saveInvite = (handle: string, code: string) => write(INVITE, { handle, code, at: Date.now() } satisfies PendingInvite);
export const clearInvite = () => AsyncStorage.removeItem(INVITE);

export const loadVoice = () => read<boolean>(VOICE, true);
export const saveVoice = (on: boolean) => write(VOICE, on);
export const loadAutoPause = () => read<boolean>(AUTO_PAUSE, false);
export const saveAutoPause = (on: boolean) => write(AUTO_PAUSE, on);

export const loadShareRuns = () => read<boolean>(SHARE_RUNS, false);
export const saveShareRuns = (on: boolean) => write(SHARE_RUNS, on);

/** O que já foi comemorado neste aparelho. Null na primeira vez. */
export const loadCelebrated = () => read<Standing | null>(CELEBRATED, null);
export const saveCelebrated = (standing: Standing) => write(CELEBRATED, standing);
export const loadCelebrationSound = () => read(CELEBRATION_SOUND, true);
export const saveCelebrationSound = (on: boolean) => write(CELEBRATION_SOUND, on);

export const loadReminder = () => read<Reminder | null>(REMINDER, null);
export const saveReminder = (reminder: Reminder | null) => write(REMINDER, reminder);

export const loadLook = () => read<Partial<Look> | null>(LOOK, null);
export const saveLook = (look: Look) => write(LOOK, look);

export const loadPlan = () => read<PlanGoal | null>(PLAN, null);
export const savePlan = (goal: PlanGoal | null) => write(PLAN, goal);

/** Vale só para a conta deste código. */
/** O que dá direito à Elite, como a nuvem disse da última vez. */
export type Invited = { code: string; ran: number; until?: string | null };
export const loadInvited = () => read<Invited | null>(INVITED, null);
export const saveInvited = (invited: Invited) => write(INVITED, invited);

export const loadDraft = () => read<Draft | null>(DRAFT, null);
export const saveDraft = (draft: Draft) => write(DRAFT, draft);
export const clearDraft = () => AsyncStorage.removeItem(DRAFT);

export const loadTrack = (id: string) => read<Track | null>(trackKey(id), null);

type Deleted = Record<string, number>;
const loadDeleted = () => read<Deleted>(DELETED, {});

// Uma gravação por vez, sempre a partir do que está salvo: outra aba pode ter mudado a lista.
let queue: Promise<unknown> = Promise.resolve();
function updateRuns(change: (runs: Run[], deleted: Deleted) => { runs: Run[]; deleted: Deleted }): Promise<Run[]> {
  const result = queue.then(async () => {
    const next = change(await loadRuns(), await loadDeleted());
    await write(DELETED, next.deleted);
    await write(RUNS, next.runs);
    return next.runs;
  });
  queue = result.catch(() => undefined);
  return result;
}

/** Uma foto que não saiu não pode impedir a corrida de ser apagada. */
const dropCovers = (ids: string[]) => removeCovers(ids).catch((e) => console.warn('Foto não apagada', e));

const without = (deleted: Deleted, ids: Set<string>): Deleted =>
  Object.fromEntries(Object.entries(deleted).filter(([id]) => !ids.has(id)));

export async function putRun(run: Run, track?: Track): Promise<Run[]> {
  const runs = await updateRuns((all, deleted) => {
    const updatedAt = nextVersion(Date.now(), all.find((r) => r.id === run.id)?.updatedAt, deleted[run.id]);
    return {
      runs: [...all.filter((r) => r.id !== run.id), { ...run, updatedAt }],
      deleted: without(deleted, new Set([run.id])),
    };
  });
  // Sem espaço para o mapa, a corrida em si continua salva.
  if (track) await saveTrack(run.id, track).catch((e) => console.warn('Mapa não salvo', e));
  return runs;
}

export async function deleteRun(id: string): Promise<Run[]> {
  const runs = await updateRuns((all, deleted) => ({
    runs: all.filter((r) => r.id !== id),
    deleted: { ...deleted, [id]: nextVersion(Date.now(), all.find((r) => r.id === id)?.updatedAt, deleted[id]) },
  }));
  await AsyncStorage.removeItem(trackKey(id));
  await dropCovers([id]);
  return runs;
}

const toRecords = (runs: Run[], deleted: Deleted): RunRecord[] => [
  ...runs.map((run) => ({ id: run.id, updatedAt: run.updatedAt ?? 0, run })),
  ...Object.entries(deleted).map(([id, updatedAt]) => ({ id, updatedAt, run: null })),
];

export async function loadRecords(): Promise<RunRecord[]> {
  return toRecords(await loadRuns(), await loadDeleted());
}

/** Junta o que veio da nuvem com o que está aqui, inclusive o que mudou enquanto a resposta não chegava. */
export async function applyRecords(remote: RunRecord[]): Promise<Run[]> {
  const removed: string[] = [];
  const runs = await updateRuns((all, deleted) => {
    const merged = mergeRecords(toRecords(all, deleted), remote);
    const next = {
      runs: merged.flatMap((r) => (r.run ? [{ ...r.run, updatedAt: r.updatedAt }] : [])),
      deleted: Object.fromEntries(merged.filter((r) => !r.run).map((r) => [r.id, r.updatedAt])),
    };
    removed.push(...all.filter((r) => r.id in next.deleted).map((r) => r.id));
    return next;
  });
  if (removed.length > 0) {
    await AsyncStorage.multiRemove(removed.map(trackKey));
    await dropCovers(removed);
  }
  return runs;
}

export async function loadSyncGoal(): Promise<Goal | null> {
  const updatedAt = await read(GOAL_AT, 0);
  const meters = await loadGoal();
  // Uma meta escolhida antes da sincronização existir conta, mas perde para qualquer outra.
  return updatedAt > 0 || meters !== DEFAULT_GOAL_M ? { meters, updatedAt: Math.max(1, updatedAt) } : null;
}

export async function applyGoal(goal: Goal | null): Promise<number> {
  if (goal && goal.updatedAt > (await read(GOAL_AT, 0))) {
    await write(GOAL, goal.meters);
    await write(GOAL_AT, goal.updatedAt);
  }
  return loadGoal();
}

export const saveTrack = (id: string, track: Track) => write(trackKey(id), track);

export async function listTrackIds(): Promise<string[]> {
  const keys = await AsyncStorage.getAllKeys();
  return keys.filter((k) => k.startsWith(TRACK_PREFIX)).map((k) => k.slice(TRACK_PREFIX.length));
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
  const runs = await updateRuns((all, deleted) => {
    const seen = new Set(all.map((r) => r.id));
    added = backup.runs
      .filter((r) => !seen.has(r.id) && seen.add(r.id))
      // Quem importa uma corrida apagada quer ela de volta, em todos os aparelhos.
      .map((r) => (r.id in deleted ? { ...r, updatedAt: nextVersion(Date.now(), deleted[r.id]) } : r));
    return { runs: [...all, ...added], deleted: without(deleted, new Set(added.map((r) => r.id))) };
  });
  for (const run of added) {
    const track = backup.tracks[run.id];
    if (track) await saveTrack(run.id, track).catch((e) => console.warn('Mapa não salvo', e));
  }
  return { runs, added: added.length };
}
