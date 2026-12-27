import { useSyncExternalStore } from 'react';

import { computeSplits } from './geo';
import { startBackgroundGps, stopBackgroundGps, type Fix } from './gps';
import { elapsedMs, emptyRecording, recordingReducer, type Recording, type RecordingAction } from './recorder';
import { clearDraft, loadDraft, saveDraft } from './storage';
import { kmMessage, say } from './voice';

// A gravação em andamento. Fica fora da tela porque, com o celular bloqueado, as telas não atualizam.

const DRAFT_EVERY_MS = 5000;

type Session = { rec: Recording; /** Se a gravação continua com a tela apagada. */ background: boolean };

let session: Session = { rec: emptyRecording, background: false };
let voice = true;
let savedAt = 0;
const listeners = new Set<() => void>();

function set(next: Partial<Session>): void {
  session = { ...session, ...next };
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const get = () => session;
export const useSession = (): Session => useSyncExternalStore(subscribe, get, get);

export function setSessionVoice(on: boolean): void {
  voice = on;
}

// Uma escrita por vez, para um rascunho atrasado não voltar depois de apagado.
let writes: Promise<unknown> = Promise.resolve();

/** Guarda a gravação como pausada: é assim que ela volta se o app fechar no meio. */
export function keepDraft(): void {
  const { rec } = session;
  if (rec.status === 'idle') return;
  savedAt = Date.now();
  const draft = recordingReducer(rec, { type: 'pause', now: savedAt });
  writes = writes.then(() => saveDraft(draft)).catch(() => undefined);
}

function act(action: RecordingAction): void {
  const before = session.rec;
  const rec = recordingReducer(before, action);
  if (rec === before) return;
  set({ rec });
  const km = Math.floor(rec.distanceM / 1000);
  if (action.type === 'point' && voice && km > Math.floor(before.distanceM / 1000)) {
    say(kmMessage(km, computeSplits(rec.segments)[km - 1], elapsedMs(rec, action.now) / 1000));
  }
  if (action.type !== 'point' || Date.now() - savedAt >= DRAFT_EVERY_MS) keepDraft();
}

export const recordFix = ({ at, lat, lon, accuracy }: Fix): void => act({ type: 'point', now: at, lat, lon, accuracy });

let gps: Promise<unknown> = Promise.resolve();
/** Liga ou desliga o GPS conforme o estado atual, um pedido por vez. */
function syncGps(): void {
  gps = gps.then(async () => {
    if (session.rec.status === 'running') {
      set({ background: await startBackgroundGps(recordFix) });
    } else {
      await stopBackgroundGps();
      set({ background: false });
    }
  }).catch(() => undefined);
}

export function start(now: number): void {
  if (voice) say(session.rec.status === 'idle' ? 'Corrida iniciada.' : 'Corrida retomada.');
  act({ type: 'start', now });
  syncGps();
}

export function pause(now: number): void {
  if (session.rec.status !== 'running') return;
  act({ type: 'pause', now });
  syncGps();
}

/** Uma gravação interrompida (app fechado, página recarregada) volta pausada. */
export async function restore(): Promise<void> {
  if (session.rec.status === 'running') return;
  await writes;
  const draft = await loadDraft().catch(() => null);
  set({ rec: draft ?? emptyRecording });
}

/** Depois de salvar ou descartar. */
export async function finish(): Promise<void> {
  set({ rec: emptyRecording });
  syncGps();
  writes = writes.then(clearDraft).catch(() => undefined);
  await writes;
}
