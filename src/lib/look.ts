import { saved } from './saved';
import { loadLook, saveLook } from './storage';

// O visual exclusivo da Elite: a cena do Início e o jeito da comemoração. Fica neste aparelho.

export type SceneName = 'dia' | 'amanhecer' | 'noite' | 'trilha';
export type PartyName = 'papel' | 'ouro' | 'fitas';
export type Look = { scene: SceneName; party: PartyName };

export const SCENES: { value: SceneName; label: string }[] = [
  { value: 'dia', label: 'Dia' }, { value: 'amanhecer', label: 'Amanhecer' }, { value: 'noite', label: 'Noite' }, { value: 'trilha', label: 'Trilha' },
];
export const PARTIES: { value: PartyName; label: string }[] = [
  { value: 'papel', label: 'Papel picado' }, { value: 'ouro', label: 'Chuva de ouro' }, { value: 'fitas', label: 'Fitas' },
];
export const PLAIN: Look = { scene: 'dia', party: 'papel' };

const store = saved<Look>(async () => ({ ...PLAIN, ...(await loadLook()) }), saveLook);

/** O que a pessoa escolheu. Só vale enquanto ela for da Elite. */
export function useLook(elite: boolean): Look {
  const chosen = store.use();
  return elite && chosen ? chosen : PLAIN;
}
export const changeLook = store.set;
