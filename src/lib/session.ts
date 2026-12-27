import { useSyncExternalStore } from 'react';

import { computeSplits } from './geo';
import { KEEPS_RECORDING, setBackgroundHandler, startBackgroundGps, stopBackgroundGps, watchGps, type Fix, type GpsError } from './gps';
import {
  elapsedMs, emptyRecording, recordingReducer, resumeDraft, toDraft, type Recording, type RecordingAction,
} from './recorder';
import { clearDraft, loadAutoPause, loadDraft, loadVoice, saveDraft } from './storage';
import { kmMessage, say } from './voice';

// A gravação em andamento. Fica fora das telas: só para quando a pessoa toca em Parar,
// mesmo que ela volte, saia do app ou apague a tela.

const DRAFT_EVERY_MS = 5000;

type Session = {
  rec: Recording;
  /** Se a gravação guardada já foi lida. */
  ready: boolean;
  /** Se a gravação continua com a tela apagada. */
  background: boolean;
  accuracy: number | null;
  gpsError: GpsError | null;
};

let session: Session = { rec: emptyRecording, ready: false, background: false, accuracy: null, gpsError: null };
let voice = true;
let autoPause = false;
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
export function setSessionAutoPause(on: boolean): void {
  autoPause = on;
}

// Uma escrita por vez, para um rascunho atrasado não voltar depois de apagado.
let writes: Promise<unknown> = Promise.resolve();

export function keepDraft(): void {
  const { rec } = session;
  if (rec.status === 'idle') return;
  savedAt = Date.now();
  const draft = toDraft(rec, savedAt);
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
  if (voice && action.type === 'point' && !before.still !== !rec.still) say(rec.still ? 'Corrida pausada.' : 'Corrida retomada.');
  if (action.type !== 'point' || !before.still !== !rec.still) keepDraft();
}

function recordFix({ at, lat, lon, accuracy }: Fix): void {
  act({ type: 'point', now: at, lat, lon, accuracy, autoPause });
  // Mesmo parado no semáforo, para saber até quando a gravação estava viva.
  if (session.rec.status === 'running' && Date.now() - savedAt >= DRAFT_EVERY_MS) keepDraft();
}

const ready: Promise<void> = (async () => {
  voice = await loadVoice().catch(() => true);
  autoPause = await loadAutoPause().catch(() => false);
  const draft = await loadDraft().catch(() => null);
  if (!draft) return;
  // No navegador, outra aba pode ser a dona da gravação: aqui ela volta pausada.
  set({ rec: resumeDraft(draft, Date.now(), KEEPS_RECORDING) });
})().finally(() => set({ ready: true }));

setBackgroundHandler(async (fixes) => {
  await ready;
  // Sem corrida em andamento, o GPS não pode seguir ligado.
  if (session.rec.status !== 'running') return syncGps();
  fixes.forEach(recordFix);
  // O Android pode encerrar o app logo depois desta entrega.
  await writes;
});

let screens = 0;
let unwatch: (() => void) | null = null;
/** O GPS fica ligado com a tela de gravação aberta ou durante uma corrida. */
function syncWatch(): void {
  const wanted = screens > 0 || session.rec.status === 'running';
  if (wanted && !unwatch) {
    unwatch = watchGps(
      (fix) => {
        set({ gpsError: null, accuracy: fix.accuracy ?? 0 });
        recordFix(fix);
      },
      (gpsError) => set({ gpsError }),
    );
  } else if (!wanted && unwatch) {
    unwatch();
    unwatch = null;
    set({ accuracy: null, gpsError: null });
  }
}

/** Para a tela de gravação mostrar o sinal antes de começar. Devolve a função que solta. */
export function openGps(): () => void {
  screens += 1;
  // Depois de um erro, abrir a tela de novo tenta outra vez.
  if (session.gpsError && unwatch) {
    unwatch();
    unwatch = null;
  }
  syncWatch();
  return () => {
    screens -= 1;
    syncWatch();
  };
}

let gps: Promise<unknown> = Promise.resolve();
/** Liga ou desliga o GPS conforme o estado atual, um pedido por vez. */
function syncGps(): void {
  syncWatch();
  gps = gps.then(async () => {
    if (session.rec.status === 'running') {
      set({ background: await startBackgroundGps() });
    } else {
      await stopBackgroundGps();
      set({ background: false });
    }
  }).catch(() => undefined);
}

/** O app abriu: assume a corrida que seguia em andamento, ou desliga um GPS que tenha sobrado. */
export async function attach(): Promise<void> {
  await ready;
  syncGps();
}

export function start(now: number): void {
  if (voice) say(session.rec.status === 'idle' ? 'Corrida iniciada.' : 'Corrida retomada.');
  act({ type: 'start', now });
  syncGps();
}

export function stop(now: number): void {
  if (session.rec.status !== 'running') return;
  act({ type: 'pause', now });
  syncGps();
  if (voice) say('Corrida parada.');
}

/** Depois de salvar ou descartar. */
export async function finish(): Promise<void> {
  set({ rec: emptyRecording });
  syncGps();
  writes = writes.then(clearDraft).catch(() => undefined);
  await writes;
}
