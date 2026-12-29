import { formatDuration, formatKm, formatPace } from './format';
import { elapsedMs, type Recording } from './recorder';

/** Título e texto do aviso fixo, que aparece também na tela bloqueada. */
export function noticeOf(rec: Recording, now: number): [title: string, body: string] {
  const seconds = elapsedMs(rec, now) / 1000;
  const pace = rec.distanceM < 50 ? '' : `, ritmo ${formatPace(rec.distanceM, seconds)}/km`;
  return [rec.still ? 'Pausa automática' : 'Gravando sua corrida', `${formatKm(rec.distanceM)} km em ${formatDuration(seconds)}${pace}`];
}
