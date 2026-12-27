import * as Location from 'expo-location';

export type Fix = { lat: number; lon: number; accuracy: number | null };
export type GpsError = 'denied' | 'unavailable';

/** Começa a ouvir o GPS. Devolve a função que para. */
export function watchGps(onFix: (fix: Fix) => void, onError: (error: GpsError) => void): () => void {
  let stopped = false;
  let subscription: Location.LocationSubscription | null = null;
  (async () => {
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (stopped) return;
      if (!granted) return onError('denied');
      const sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
        ({ coords }) => onFix({ lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy }),
      );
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
