import { randomUUID, getRandomBytes } from 'expo-crypto';
import {
  createContext, use, useEffect, useMemo, useState, type PropsWithChildren,
} from 'react';
import { AppState, Platform } from 'react-native';

import { ApiError } from './api';
import type { Backup } from './backup';
import { coalesce } from './coalesce';
import { CODE_LENGTH, codeFromBytes } from './records';
import * as storage from './storage';
import { deleteCloudData, syncOnce, syncTracks } from './sync';
import type { Run, Track } from './types';

export type SyncState = {
  code: string | null;
  status: 'idle' | 'syncing' | 'ok' | 'offline' | 'removed';
  lastAt: Date | null;
};

type Store = {
  runs: Run[];
  goalM: number;
  sync: SyncState;
  addRun: (run: Omit<Run, 'id'>, track?: Track) => Promise<string>;
  saveRun: (run: Run) => Promise<void>;
  removeRun: (id: string) => Promise<void>;
  setGoal: (meters: number) => Promise<void>;
  importBackup: (backup: Backup) => Promise<number>;
  syncNow: () => Promise<void>;
  /** Sem código, cria um novo. */
  startSync: (existingCode?: string) => Promise<void>;
  stopSync: (options: { deleteCloud: boolean }) => Promise<void>;
};

const RETRY_MS = 30_000;

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children, onError }: PropsWithChildren<{ onError: () => void }>) {
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [goalM, setGoalM] = useState(storage.DEFAULT_GOAL_M);
  const [sync, setSync] = useState<SyncState>({ code: null, status: 'idle', lastAt: null });
  const [syncNow] = useState(() => coalesce(async () => {
    const code = await storage.loadSyncCode();
    if (!code) return;
    setSync((s) => ({ ...s, code, status: 'syncing' }));
    try {
      const result = await syncOnce(code);
      setRuns(result.runs);
      setGoalM(result.goalM);
      await syncTracks(code, result.tracks);
      setSync((s) => (s.code === code ? { code, status: 'ok', lastAt: new Date() } : s));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'unknown_code') {
        await storage.clearSyncCode();
        setSync({ code: null, status: 'removed', lastAt: null });
      } else {
        setSync((s) => (s.code === code ? { ...s, status: 'offline' } : s));
      }
    }
  }));

  useEffect(() => {
    Promise.all([storage.loadRuns(), storage.loadGoal(), storage.loadSyncCode()])
      .then(([loaded, goal, code]) => {
        setGoalM(goal);
        setRuns(loaded);
        setSync((s) => ({ ...s, code }));
        void syncNow();
      })
      .catch(onError);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncNow();
    });
    return () => appState.remove();
  }, [onError, syncNow]);

  // Ficou sem enviar: tenta de novo sozinho, até a internet voltar.
  const waiting = sync.code !== null && sync.status === 'offline';
  useEffect(() => {
    if (!waiting) return undefined;
    const retry = () => { void syncNow(); };
    const timer = setTimeout(retry, RETRY_MS);
    if (Platform.OS === 'web') window.addEventListener('online', retry);
    return () => {
      clearTimeout(timer);
      if (Platform.OS === 'web') window.removeEventListener('online', retry);
    };
  }, [waiting, syncNow]);

  const store = useMemo<Store | null>(
    () =>
      runs && {
        runs,
        goalM,
        sync,
        syncNow,
        addRun: async (run, track) => {
          const id = randomUUID();
          setRuns(await storage.putRun({ ...run, id }, track));
          void syncNow();
          return id;
        },
        saveRun: async (run) => {
          setRuns(await storage.putRun(run));
          void syncNow();
        },
        removeRun: async (id) => {
          setRuns(await storage.deleteRun(id));
          void syncNow();
        },
        setGoal: async (meters) => {
          await storage.saveGoal(meters);
          setGoalM(meters);
          void syncNow();
        },
        importBackup: async (backup) => {
          const result = await storage.mergeBackup(backup);
          setRuns(result.runs);
          void syncNow();
          return result.added;
        },
        startSync: async (existingCode) => {
          const code = existingCode ?? codeFromBytes(getRandomBytes(CODE_LENGTH));
          await syncOnce(code, existingCode === undefined);
          await storage.saveSyncCode(code);
          await syncNow();
        },
        stopSync: async ({ deleteCloud }) => {
          if (deleteCloud && sync.code) await deleteCloudData(sync.code);
          await storage.clearSyncCode();
          setSync({ code: null, status: 'idle', lastAt: null });
        },
      },
    [runs, goalM, sync, syncNow],
  );

  return store && <StoreContext value={store}>{children}</StoreContext>;
}

export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error('useStore precisa estar dentro de StoreProvider');
  return store;
}
