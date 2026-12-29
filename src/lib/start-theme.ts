import { reloadAppAsync } from 'expo';
import { File, Paths } from 'expo-file-system';

// O visual fica em um arquivo, e não junto das outras escolhas, porque precisa ser lido antes de as telas serem montadas.
const file = () => new File(Paths.document, 'visual.txt');

try {
  (globalThis as { correAiTheme?: string }).correAiTheme = file().textSync().trim();
} catch {
  // Ninguém escolheu ainda: valem as cores de sempre.
}

export function saveTheme(name: string): void {
  file().writeSync(name);
}

/** Abre o app de novo, já com as cores escolhidas. */
export const restart = (): Promise<void> => reloadAppAsync('Trocar o visual');
