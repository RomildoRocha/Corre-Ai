import type { Fix, GpsError } from './gps';

export type { Fix, GpsError };

// O expo-location não repassa enableHighAccuracy na web, e sem isso o celular
// pode responder com a posição da rede em vez do GPS.
export function watchGps(onFix: (fix: Fix) => void, onError: (error: GpsError) => void): () => void {
  if (!('geolocation' in navigator)) {
    onError('unavailable');
    return () => {};
  }
  const id = navigator.geolocation.watchPosition(
    ({ coords }) => onFix({
      lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy,
      altitude: coords.altitude, altitudeAccuracy: coords.altitudeAccuracy, at: Date.now(),
    }),
    (e) => onError(e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable'),
    { enableHighAccuracy: true, maximumAge: 0 },
  );
  return () => navigator.geolocation.clearWatch(id);
}

// O navegador para o GPS quando a tela apaga; só o aplicativo instalado continua.
export const KEEPS_RECORDING = false;
export const updateNotice = (_title: string, _body: string): void => undefined;
export const setBackgroundHandler = (_handler: (fixes: Fix[]) => Promise<void>): void => undefined;
export const startBackgroundGps = async (): Promise<boolean> => false;
export const stopBackgroundGps = async (): Promise<void> => undefined;
