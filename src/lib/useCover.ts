import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { loadCover, pickCover, removeCovers } from './cover';

/** A foto de capa de uma corrida. A tela da corrida e a de compartilhar usam a mesma. */
export function useCover(id: string) {
  const [cover, setCover] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    let current = true;
    loadCover(id).then((uri) => { if (current) setCover(uri); }, () => undefined);
    return () => { current = false; };
  }, [id]));

  async function change(task: () => Promise<string | null>): Promise<boolean> {
    setBusy(true);
    setError(null);
    let changed = false;
    try {
      setCover(await task());
      changed = true;
    } catch (e) {
      console.warn('Foto de capa', e);
      setError('Não foi possível usar essa foto. Tente outra.');
    }
    setBusy(false);
    return changed;
  }

  return {
    cover, busy, error,
    /** Fechar a galeria sem escolher mantém a foto atual. Devolve se há foto no fim. */
    pick: async () => {
      let picked = false;
      await change(async () => {
        const uri = await pickCover(id);
        picked = uri !== null;
        return uri ?? cover;
      });
      return picked;
    },
    remove: () => change(async () => { await removeCovers([id]); return null; }),
  };
}
