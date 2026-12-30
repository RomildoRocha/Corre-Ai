/** Latitude, longitude e tempo ativo (ms, sem contar pausas). */
export type TrackPoint = [lat: number, lon: number, activeMs: number];

export type Run = {
  id: string;
  /** Início da corrida, em ISO 8601. */
  startedAt: string;
  distanceM: number;
  durationS: number;
  /** Segundos parados que a pausa automática descontou de `durationS`. */
  stoppedS?: number;
  /** Duração do quilômetro mais rápido da gravação. */
  fastestKmS?: number;
  note: string;
  source: 'manual' | 'gps';
  /** Versão para a sincronização, em ms. Corridas antigas não têm. */
  updatedAt?: number;
};

export type Track = {
  /** Cada pausa abre um novo trecho. */
  segments: TrackPoint[][];
  /** Duração, em segundos, de cada quilômetro completo. */
  splits: number[];
  /** Metros subidos em cada quilômetro; o último item é o pedaço final. Só quando o GPS informa a altitude. */
  climbs?: number[];
  /** Metros descidos no total. As corridas de antes da versão 1.7.0 não têm. */
  dropM?: number;
};
