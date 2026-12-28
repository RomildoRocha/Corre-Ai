import { api } from './api';
import type { LiveReply } from './compete';
import { loadShareRuns, loadSyncCode } from './storage';

/** De quanto em quanto tempo o celular avisa que a corrida continua. O servidor espera 7 minutos sem sinal. */
const EVERY_MS = 2 * 60_000;

let sentAt = 0;
let shown = false;
let last: Promise<unknown> = Promise.resolve();

/**
 * Conta para a nuvem que a corrida continua ou que parou, e traz quem incentivou. Nunca leva a localização.
 * Sem internet não faz nada: o próximo aviso tenta de novo. Um pedido por vez, para "parou" não chegar antes de "correndo".
 */
export function pulse(running: boolean, startedAt: number | null, onCheers: (names: string[]) => void, force = false): void {
  if (startedAt === null || (!running && !shown)) return;
  const now = Date.now();
  if (running && !force && now - sentAt < EVERY_MS) return;
  sentAt = now;
  last = last.then(async () => {
    const [code, share] = await Promise.all([loadSyncCode(), loadShareRuns()]);
    if (!code || (running && !share)) return;
    if (running) shown = true;
    const reply = (await api(code, 'POST', '/social', { action: 'live', running, startedAt: new Date(startedAt).toISOString() })) as LiveReply;
    if (!running) shown = false;
    if (reply.cheers.length > 0) onCheers(reply.cheers);
  }).catch(() => undefined);
}
