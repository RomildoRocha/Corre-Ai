import { generateVAPIDKeys, sendNotification, WebPushError } from 'web-push';

import type { Query } from './http';

/** Um aviso para todos os aparelhos de uma pessoa. */
export type Note = { to: string; title: string; body: string; url: string; tag: string };
export type Subscription = { endpoint: string; p256dh: string; auth: string };
/** Envia e devolve o status HTTP do serviço de notificação. */
export type Send = (subscription: Subscription, payload: string) => Promise<number>;

const SITE = 'https://corre-ai-gdvc.netlify.app';
const DAY_S = 86_400;

/** O servidor só fala com os serviços dos navegadores, nunca com um endereço qualquer. */
const SERVICES = [
  /^fcm\.googleapis\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/,
];

export function parseSubscription(value: Record<string, unknown>): Subscription | null {
  const { endpoint, p256dh, auth } = value;
  if (typeof endpoint === 'string' && EXPO_TOKEN.test(endpoint)) return { endpoint, p256dh: '', auth: '' };
  if (typeof endpoint !== 'string' || typeof p256dh !== 'string' || typeof auth !== 'string') return null;
  if (endpoint.length > 1000 || !/^[\w-]{80,100}=?$/.test(p256dh) || !/^[\w-]{20,30}={0,2}$/.test(auth)) return null;
  if (!URL.canParse(endpoint)) return null;
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || url.port !== '' || !SERVICES.some((s) => s.test(url.hostname))) return null;
  return { endpoint, p256dh, auth };
}

/** Aparelhos com o aplicativo instalado são conhecidos por um código do Expo, e não por um endereço. */
const EXPO_TOKEN = /^Expo(nent)?PushToken\[[\w-]{10,100}\]$/;

type Keys = { public_key: string; private_key: string };

export async function loadKeys(query: Query): Promise<Keys> {
  const select = () => query('SELECT public_key, private_key FROM push_keys WHERE id = 1', []);
  const existing = await select();
  if (existing.rows.length > 0) return existing.rows[0] as Keys;
  const { publicKey, privateKey } = generateVAPIDKeys();
  await query(
    'INSERT INTO push_keys (id, public_key, private_key) VALUES (1, $1, $2) ON CONFLICT DO NOTHING',
    [publicKey, privateKey],
  );
  // Lê de novo: se dois pedidos chegaram juntos, vale a chave de quem gravou primeiro.
  return (await select()).rows[0] as Keys;
}

async function webPushSender(query: Query): Promise<Send> {
  const keys = await loadKeys(query);
  return async ({ endpoint, p256dh, auth }, payload) => {
    try {
      const res = await sendNotification({ endpoint, keys: { p256dh, auth } }, payload, {
        vapidDetails: { subject: SITE, publicKey: keys.public_key, privateKey: keys.private_key },
        TTL: DAY_S,
        timeout: 10_000,
      });
      return res.statusCode;
    } catch (e) {
      return e instanceof WebPushError ? e.statusCode : 0;
    }
  };
}

type Ticket = { status: 'ok' | 'error'; details?: { error?: string } };

/** Para o aplicativo instalado. Os status imitam os dos navegadores: 410 quer dizer que o aparelho saiu. */
export async function sendToApp(token: string, payload: string, request: typeof fetch = fetch): Promise<number> {
  const { title, body, url, tag } = JSON.parse(payload) as Omit<Note, 'to'>;
  try {
    const res = await request('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ to: token, title, body, tag, data: { url }, sound: 'default', channelId: 'avisos', priority: 'high', ttl: DAY_S }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return res.status;
    const { data } = (await res.json()) as { data: Ticket };
    if (data.status === 'ok') return 200;
    console.warn('Expo recusou o aviso', data.details?.error);
    return data.details?.error === 'DeviceNotRegistered' ? 410 : 502;
  } catch {
    return 0;
  }
}

/** Escolhe o caminho de cada aparelho: navegador ou aplicativo. */
export async function sender(query: Query): Promise<Send> {
  const toBrowser = await webPushSender(query);
  return (subscription, payload) =>
    EXPO_TOKEN.test(subscription.endpoint) ? sendToApp(subscription.endpoint, payload) : toBrowser(subscription, payload);
}

export type Delivery = 'sent' | 'expired' | 'failed';

/** Devolve o que aconteceu em cada aparelho. */
export async function deliver(notes: Note[], query: Query, send: Send): Promise<Delivery[]> {
  if (notes.length === 0) return [];
  const { rows } = await query(
    'SELECT endpoint, p256dh, auth, profile_id FROM push_subscriptions WHERE profile_id = ANY($1::uuid[])',
    [[...new Set(notes.map((n) => n.to))]],
  );
  return Promise.all(notes.flatMap(({ to, ...message }) =>
    rows.filter((r) => r.profile_id === to).map(async (row): Promise<Delivery> => {
      const status = await send(row as Subscription, JSON.stringify(message));
      // O aparelho cancelou ou desinstalou.
      if (status === 404 || status === 410) {
        await query('DELETE FROM push_subscriptions WHERE endpoint = $1', [row.endpoint]);
        return 'expired';
      }
      if (status >= 200 && status < 300) return 'sent';
      console.warn('Notificação não entregue', status);
      return 'failed';
    }),
  ));
}
