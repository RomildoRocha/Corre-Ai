import { createContext, use, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import type { Backup } from './backup';
import * as storage from './storage';
import type { Run, Track } from './types';

type Store = {
  runs: Run[];
  goalM: number;
  saveRun: (run: Run, track?: Track) => Promise<void>;
  removeRun: (id: string) => Promise<void>;
  setGoal: (meters: number) => Promise<void>;
  importBackup: (backup: Backup) => Promise<number>;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children, onError }: PropsWithChildren<{ onError: () => void }>) {
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [goalM, setGoalM] = useState(storage.DEFAULT_GOAL_M);

  useEffect(() => {
    Promise.all([storage.loadRuns(), storage.loadGoal()])
      .then(([loaded, goal]) => {
        setGoalM(goal);
        setRuns(loaded);
      })
      .catch(onError);
  }, [onError]);

  const store = useMemo<Store | null>(
    () =>
      runs && {
        runs,
        goalM,
        saveRun: async (run, track) => setRuns(await storage.putRun(run, track)),
        removeRun: async (id) => setRuns(await storage.deleteRun(id)),
        setGoal: async (meters) => {
          await storage.saveGoal(meters);
          setGoalM(meters);
        },
        importBackup: async (backup) => {
          const result = await storage.mergeBackup(backup);
          setRuns(result.runs);
          return result.added;
        },
      },
    [runs, goalM],
  );

  return store && <StoreContext value={store}>{children}</StoreContext>;
}

export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error('useStore precisa estar dentro de StoreProvider');
  return store;
}
