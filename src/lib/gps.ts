import * as Location from 'expo-location';
import { requireOptionalNativeModule } from 'expo';
import * as TaskManager from 'expo-task-manager';
import { PermissionsAndroid, Platform } from 'react-native';

import { colors } from '../theme';
import { fixClock } from './recorder';

/** `at` é a hora da leitura, no relógio do aparelho. */
export type Fix = { lat: number; lon: number; accuracy: number | null; altitude: number | null; altitudeAccuracy: number | null; at: number };
export type GpsError = 'denied' | 'unavailable';

const native = requireOptionalNativeModule<{
  updateNotice?(task: string, title: string, body: string): Promise<boolean>;
  clearNotice?(task: string): Promise<void>;
}>('CorreAiCompartilhar');

const TASK = 'gravacao';
const OPTIONS = { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 };

const clock = fixClock();
const toFix = ({ coords, timestamp }: Location.LocationObject): Fix => ({
  lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy, altitude: coords.altitude, altitudeAccuracy: coords.altitudeAccuracy, at: clock(timestamp, Date.now()),
});

/** O aviso fixo da gravação. Sem essa permissão a gravação funciona, só que ele não aparece. */
async function askNotice(): Promise<void> {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) return;
  await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS').catch(() => undefined);
}

/** Começa a ouvir o GPS. Devolve a função que para. */
export function watchGps(onFix: (fix: Fix) => void, onError: (error: GpsError) => void): () => void {
  let stopped = false;
  let subscription: Location.LocationSubscription | null = null;
  (async () => {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (stopped) return;
      if (!granted) return onError('denied');
      await askNotice();
      if (stopped) return;
      const sub = await Location.watchPositionAsync(OPTIONS, (location) => onFix(toFix(location)));
      if (stopped) sub.remove();
      else subscription = sub;
    } catch {
      if (!stopped) onError('unavailable');
    }
  })();
  return () => {
    stopped = true;
    subscription?.remove();
  };
}

/** Se a gravação segue depois que o app sai da tela ou é fechado. */
export const KEEPS_RECORDING = true;

let onBackgroundFixes: ((fixes: Fix[]) => Promise<void>) | null = null;
export function setBackgroundHandler(handler: (fixes: Fix[]) => Promise<void>): void {
  onBackgroundFixes = handler;
}

// Precisa existir assim que o app abre, fora de qualquer tela.
TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error) return console.warn('GPS em segundo plano', error.message);
  await onBackgroundFixes?.((data?.locations ?? []).map(toFix));
});

/** Troca o texto do aviso fixo, sem mexer no GPS. */
export function updateNotice(title: string, body: string): void {
  native?.updateNotice?.(TASK, title, body).catch(() => undefined);
}

/** Mantém o GPS com a tela apagada, com um aviso fixo no celular. Devolve false se o aparelho não deixar. */
export async function startBackgroundGps(): Promise<boolean> {
  try {
    await Location.startLocationUpdatesAsync(TASK, {
      ...OPTIONS,
      activityType: Location.ActivityType.Fitness,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'Gravando sua corrida',
        notificationBody: 'Continua até você tocar em Parar no Corre Aí.',
        notificationColor: colors.track,
        killServiceOnDestroy: false,
      },
    });
    return true;
  } catch (e) {
    console.warn('Sem GPS em segundo plano', e);
    return false;
  }
}

export async function stopBackgroundGps(): Promise<void> {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
    await native?.clearNotice?.(TASK);
  } catch (e) {
    console.warn('GPS em segundo plano não parou', e);
  }
}
