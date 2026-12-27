/** Latitude, longitude e tempo ativo (ms, sem contar pausas). */
export type TrackPoint = [lat: number, lon: number, activeMs: number];

export type Run = {
  id: string;
  /** Início da corrida, em ISO 8601. */
  startedAt: string;
  distanceM: number;
  durationS: number;
  note: string;
  source: 'manual' | 'gps';
};

export type Track = {
  /** Cada pausa abre um novo trecho. */
  segments: TrackPoint[][];
  /** Duração, em segundos, de cada quilômetro completo. */
  splits: number[];
};
