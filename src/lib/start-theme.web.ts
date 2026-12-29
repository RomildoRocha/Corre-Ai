const KEY = 'corridas:visual';

try {
  (globalThis as { correAiTheme?: string | null }).correAiTheme = window.localStorage.getItem(KEY);
} catch {
  // O navegador não deixa guardar nada: valem as cores de sempre.
}

export function saveTheme(name: string): void {
  window.localStorage.setItem(KEY, name);
}

/** Abre o site de novo, já com as cores escolhidas. */
export const restart = async (): Promise<void> => window.location.assign('/');
