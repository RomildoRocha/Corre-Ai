import { useSyncExternalStore } from 'react';

/** Uma escolha guardada no aparelho e mostrada em mais de uma tela. `undefined` até ler. */
export function saved<T>(load: () => Promise<T>, save: (value: T) => Promise<void>) {
  let value: T | undefined;
  let asked = false;
  const listeners = new Set<() => void>();
  const show = (next: T) => {
    value = next;
    listeners.forEach((l) => l());
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (!asked) {
      asked = true;
      // Se a pessoa escolher antes de a leitura terminar, vale a escolha.
      load().then((read) => { if (value === undefined) show(read); }, () => undefined);
    }
    return () => { listeners.delete(listener); };
  };
  return {
    use: (): T | undefined => useSyncExternalStore(subscribe, () => value, () => undefined),
    set: (next: T) => {
      show(next);
      save(next).catch(() => undefined);
    },
  };
}
