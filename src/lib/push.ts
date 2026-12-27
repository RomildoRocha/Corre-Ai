// O aplicativo instalado recebe avisos pelo serviço do Expo; o site usa o do navegador (push.web.ts).
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { Device, PushStatus } from './push.web';
import { clearPushToken, loadPushToken, savePushToken } from './storage';

export type { Device, PushStatus } from './push.web';

/** O mesmo canal que o servidor usa em server/push.ts e que está no app.json. */
const CHANNEL = 'avisos';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const toDevice = (token: string): Device => ({ endpoint: token, p256dh: '', auth: '' });

async function requestToken(): Promise<string> {
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId });
  await savePushToken(data);
  return data;
}

export async function pushStatus(): Promise<PushStatus> {
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  // A permissão também serve para o aviso da gravação: só está ligado se a pessoa ligou aqui.
  if (granted) return (await loadPushToken()) ? 'on' : 'off';
  return canAskAgain ? 'off' : 'blocked';
}

/** Pede a permissão e registra este aparelho. Null se a pessoa não permitiu. */
export async function turnOn(_publicKey: string): Promise<Device | null> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Amigos e competições', importance: AndroidImportance.HIGH,
    });
  }
  const { granted } = await Notifications.requestPermissionsAsync();
  return granted ? toDevice(await requestToken()) : null;
}

export async function currentDevice(): Promise<Device | null> {
  const saved = await loadPushToken();
  if (!saved) return null;
  // O endereço do aparelho pode mudar; sem internet, vale o último.
  return toDevice(await requestToken().catch(() => saved));
}

export async function turnOff(): Promise<void> {
  if (!(await loadPushToken())) return;
  await clearPushToken();
  await Notifications.unregisterForNotificationsAsync();
}

type Message = { type: string; url?: string };
let opened: string | null = null;

export function onMessage(handle: (message: Message) => void): () => void {
  const open = ({ notification: { request } }: Notifications.NotificationResponse) => {
    // O toque que abriu o app chega também como toque novo.
    if (request.identifier === opened) return;
    opened = request.identifier;
    Notifications.clearLastNotificationResponse();
    const url = request.content.data?.url;
    if (typeof url === 'string') handle({ type: 'abrir', url });
  };
  const received = Notifications.addNotificationReceivedListener(() => handle({ type: 'novidade' }));
  const tapped = Notifications.addNotificationResponseReceivedListener(open);
  const first = Notifications.getLastNotificationResponse();
  if (first) open(first);
  return () => {
    received.remove();
    tapped.remove();
  };
}
