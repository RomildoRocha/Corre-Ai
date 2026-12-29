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
  /** Se a conta também abre com o Google. */
  google: boolean;
};

const NO_SYNC: SyncState = { code: null, status: 'idle', lastAt: null, google: false };

/** Sempre o mesmo código até a nuvem confirmar, para uma resposta perdida não criar duas contas. */
async function newCode(): Promise<string> {
  const code = (await storage.loadNewCode()) ?? codeFromBytes(getRandomBytes(CODE_LENGTH));
  await storage.saveNewCode(code);
  return code;
}

type Store = {
  runs: Run[];
  goalM: number;
  sync: SyncState;
  /** Vem ligada. `ask` só para quem já tinha corridas neste aparelho com a promessa de que elas ficariam aqui. */
  cloud: 'ask' | storage.CloudChoice;
  chooseCloud: (on: boolean) => Promise<void>;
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
  const [sync, setSync] = useState<SyncState>(NO_SYNC);
  const [cloud, setCloud] = useState<'ask' | storage.CloudChoice>('ask');
  const [syncNow] = useState(() => coalesce(async () => {
    const saved = await storage.loadSyncCode();
    // Escolheu a nuvem, mas ainda não tem conta: cria agora ou quando a internet voltar.
    // A conta nasce com a primeira corrida, para quem só abre o site não deixar contas vazias.
    if (!saved && ((await storage.loadCloud()) !== 'cloud' || (await storage.loadRuns()).length === 0)) return;
    const code = saved ?? (await newCode());
    setSync((s) => ({ ...s, code: saved, status: 'syncing' }));
    try {
      const result = await syncOnce(code, !saved);
      if (!saved) {
        await storage.saveSyncCode(code);
        await storage.clearNewCode();
        setSync((s) => ({ ...s, code }));
      }
      setRuns(result.runs);
      setGoalM(result.goalM);
      await syncTracks(code, result.tracks);
      setSync((s) => (s.code === code ? { code, status: 'ok', lastAt: new Date(), google: result.google } : s));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'unknown_code') {
        await storage.clearSyncCode();
        // Apagou a nuvem em outro aparelho: não é para criar outra conta sozinho.
        await storage.saveCloud('local');
        setCloud('local');
        setSync({ ...NO_SYNC, status: 'removed' });
      } else {
        setSync((s) => (s.code === saved ? { ...s, status: 'offline' } : s));
      }
    }
  }));

  useEffect(() => {
    Promise.all([storage.loadRuns(), storage.loadGoal(), storage.loadSyncCode(), storage.loadCloud()])
      .then(async ([loaded, goal, code, choice]) => {
        if (!code && !choice && loaded.length === 0) await storage.saveCloud('cloud');
        setCloud(code ? 'cloud' : choice ?? (loaded.length === 0 ? 'cloud' : 'ask'));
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
  const waiting = sync.status === 'offline';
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
        cloud,
        chooseCloud: async (on) => {
          if (on) await newCode();
          await storage.saveCloud(on ? 'cloud' : 'local');
          setCloud(on ? 'cloud' : 'local');
          void syncNow();
        },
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
          const code = existingCode ?? (await newCode());
          await syncOnce(code, existingCode === undefined);
          await storage.saveSyncCode(code);
          await storage.clearNewCode();
          await storage.saveCloud('cloud');
          setCloud('cloud');
          await syncNow();
        },
        stopSync: async ({ deleteCloud }) => {
          if (deleteCloud && sync.code) await deleteCloudData(sync.code);
          await storage.clearSyncCode();
          await storage.saveCloud('local');
          setCloud('local');
          setSync(NO_SYNC);
        },
      },
    [runs, goalM, sync, cloud, syncNow],
  );

  return store && <StoreContext value={store}>{children}</StoreContext>;
}

export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error('useStore precisa estar dentro de StoreProvider');
  return store;
}
