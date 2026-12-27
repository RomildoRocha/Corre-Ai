export type Device = { endpoint: string; p256dh: string; auth: string };
export type PushStatus = 'hidden' | 'unsupported' | 'install' | 'blocked' | 'off' | 'on';

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1);

function toDevice(subscription: PushSubscription | null | undefined): Device | null {
  const { endpoint, keys } = subscription?.toJSON() ?? {};
  return endpoint && keys ? { endpoint, p256dh: keys.p256dh, auth: keys.auth } : null;
}

export async function currentDevice(): Promise<Device | null> {
  if (!supported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return toDevice(await registration?.pushManager.getSubscription());
}

export async function pushStatus(): Promise<PushStatus> {
  // No iPhone, só o app instalado na Tela de Início pode notificar.
  if (!supported()) return isApple() ? 'install' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && (await currentDevice()) ? 'on' : 'off';
}

/** Pede a permissão e registra este aparelho. Null se a pessoa não permitiu. */
export async function turnOn(publicKey: string): Promise<Device | null> {
  if ((await Notification.requestPermission()) !== 'granted') return null;
  await navigator.serviceWorker.register('/sw.js');
  const registration = await navigator.serviceWorker.ready;
  return toDevice(await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey }));
}

export async function turnOff(): Promise<void> {
  if (!supported()) return;
  const registration = await navigator.serviceWorker.getRegistration();
  await (await registration?.pushManager.getSubscription())?.unsubscribe();
}

export function onMessage(handle: (message: { type: string; url?: string }) => void): () => void {
  if (!('serviceWorker' in navigator)) return () => undefined;
  const listener = (e: MessageEvent) => handle(e.data);
  navigator.serviceWorker.addEventListener('message', listener);
  return () => navigator.serviceWorker.removeEventListener('message', listener);
}
