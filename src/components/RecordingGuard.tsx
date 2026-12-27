import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { attach, keepDraft, useSession } from '../lib/session';

const KEEP_AWAKE = 'gravacao';
const DRAFT_EVERY_MS = 5000;

/** Cuida da corrida em andamento em qualquer tela do app. */
export function RecordingGuard() {
  const { rec, background } = useSession();
  const running = rec.status === 'running';

  useEffect(() => { void attach(); }, []);

  useEffect(() => {
    if (!running) return;
    const saver = setInterval(keepDraft, DRAFT_EVERY_MS);
    const appState = AppState.addEventListener('change', (state) => { if (state !== 'active') keepDraft(); });
    return () => {
      clearInterval(saver);
      appState.remove();
    };
  }, [running]);

  // Se a gravação não continua com a tela apagada, a tela precisa ficar ligada.
  const stayAwake = running && !background;
  useEffect(() => {
    if (!stayAwake) return;
    const keepAwake = () => { activateKeepAwakeAsync(KEEP_AWAKE).catch(() => undefined); };
    keepAwake();
    // O navegador solta o bloqueio de tela quando a página sai de vista.
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') keepAwake(); });
    return () => {
      appState.remove();
      deactivateKeepAwake(KEEP_AWAKE).catch(() => undefined);
    };
  }, [stayAwake]);

  return null;
}
