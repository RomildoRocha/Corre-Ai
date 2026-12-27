import * as Speech from 'expo-speech';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Por extenso, para a voz não ler "5:30" como hora. */
export function spokenDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const parts = [
    [Math.floor(s / 3600), 'hora', 'horas'], [Math.floor((s % 3600) / 60), 'minuto', 'minutos'], [s % 60, 'segundo', 'segundos'],
  ] as const;
  const said = parts.filter(([n]) => n > 0).map(([n, one, many]) => plural(n, one, many));
  if (said.length === 0) return '0 segundos';
  return said.length === 1 ? said[0] : `${said.slice(0, -1).join(', ')} e ${said[said.length - 1]}`;
}

export function kmMessage(km: number, splitS: number | undefined, totalS: number): string {
  const split = splitS === undefined ? '' : ` Último quilômetro em ${spokenDuration(splitS)}.`;
  return `${plural(km, 'quilômetro', 'quilômetros')}.${split} Tempo total: ${spokenDuration(totalS)}.`;
}

/** A corrida nunca pode parar por causa da voz: sem voz no aparelho, fica em silêncio. */
export function say(text: string): void {
  try {
    void Promise.resolve(Speech.stop()).catch(() => undefined);
    Speech.speak(text, { language: 'pt-BR', onError: () => undefined });
  } catch (e) {
    console.warn('Voz indisponível', e);
  }
}
