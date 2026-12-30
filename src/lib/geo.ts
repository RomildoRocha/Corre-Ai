import { climbsOf, dropOf, type Height } from './climb';
import type { Track, TrackPoint } from './types';

const EARTH_RADIUS_M = 6371008.8;
const rad = (deg: number) => (deg * Math.PI) / 180;

type LatLon = readonly [lat: number, lon: number, ...rest: number[]];

export function distanceBetween(a: LatLon, b: LatLon): number {
  const dLat = rad(b[0] - a[0]);
  const dLon = rad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Tempo de cada quilômetro completo, interpolando entre os pontos. */
export function computeSplits(segments: TrackPoint[][]): number[] {
  const splits: number[] = [];
  let covered = 0;
  let lastMark = 0;
  for (const segment of segments) {
    for (let i = 1; i < segment.length; i++) {
      const step = distanceBetween(segment[i - 1], segment[i]);
      const [t0, t1] = [segment[i - 1][2], segment[i][2]];
      while (step > 0 && covered + step >= (splits.length + 1) * 1000) {
        const target = (splits.length + 1) * 1000;
        const mark = t0 + ((target - covered) / step) * (t1 - t0);
        splits.push((mark - lastMark) / 1000);
        lastMark = mark;
      }
      covered += step;
    }
  }
  return splits;
}

/** Reduz o trajeto para caber no armazenamento, mantendo o início e o fim de cada trecho. */
export function buildTrack(segments: TrackPoint[][], heights: Height[] = [], minGapM = 15): Track {
  const thinned = segments
    .filter((s) => s.length > 1)
    .map((segment) => {
      const kept = [segment[0]];
      for (const p of segment.slice(1, -1)) {
        if (distanceBetween(kept[kept.length - 1], p) >= minGapM) kept.push(p);
      }
      kept.push(segment[segment.length - 1]);
      return kept.map(([lat, lon, t]): TrackPoint => [
        Number(lat.toFixed(5)), Number(lon.toFixed(5)), Math.round(t),
      ]);
    });
  const distanceM = segments.reduce((sum, s) => sum + s.slice(1).reduce((m, p, i) => m + distanceBetween(s[i], p), 0), 0);
  const climbs = climbsOf(heights, distanceM);
  return { segments: thinned, splits: computeSplits(segments), ...(climbs && { climbs, dropM: dropOf(heights, distanceM) ?? 0 }) };
}

/** Projeta o trajeto numa caixa, sem distorcer a proporção. */
export function projectTrack(segments: TrackPoint[][], width: number, height: number, padding: number) {
  const all = segments.flat();
  if (all.length === 0) return [];
  const lats = all.map((p) => p[0]);
  const lons = all.map((p) => p[1]);
  const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)];
  const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)];
  const k = Math.cos(rad((minLat + maxLat) / 2));
  const w = (maxLon - minLon) * k;
  const h = maxLat - minLat;
  const scale = Math.min(
    (width - 2 * padding) / Math.max(w, 1e-6),
    (height - 2 * padding) / Math.max(h, 1e-6),
  );
  const offX = (width - w * scale) / 2;
  const offY = (height - h * scale) / 2;
  return segments.map((s) =>
    s.map(([lat, lon]) => ({ x: offX + (lon - minLon) * k * scale, y: offY + (maxLat - lat) * scale })),
  );
}
