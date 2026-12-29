import { saved } from './saved';
import { loadLook, saveLook } from './storage';
import type { SceneName } from '../theme';

// O visual exclusivo da Elite: as cores do app, que ficam em start-theme, e o jeito da comemoração. Vale só neste aparelho.

export type PartyName = 'papel' | 'ouro' | 'fitas';
export type Look = { party: PartyName };

export const SCENES: { value: SceneName; label: string }[] = [
  { value: 'dia', label: 'Dia' }, { value: 'amanhecer', label: 'Amanhecer' }, { value: 'noite', label: 'Noite' }, { value: 'trilha', label: 'Trilha' },
];
export const PARTIES: { value: PartyName; label: string }[] = [
  { value: 'papel', label: 'Papel picado' }, { value: 'ouro', label: 'Chuva de ouro' }, { value: 'fitas', label: 'Fitas' },
];
export const PLAIN: Look = { party: 'papel' };

const store = saved<Look>(async () => ({ party: (await loadLook())?.party ?? PLAIN.party }), saveLook);

/** O que a pessoa escolheu. Só vale enquanto ela for da Elite. */
export function useLook(elite: boolean): Look {
  const chosen = store.use();
  return elite && chosen ? chosen : PLAIN;
}
export const changeLook = store.set;
