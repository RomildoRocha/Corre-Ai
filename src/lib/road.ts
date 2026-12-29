// A estrada da cena do Início, em uma tela de 390 por 520.

type Point = [number, number];
const CURVES: [Point, Point, Point, Point][] = [
  [[84, 520], [110, 470], [200, 474], [236, 446]],
  [[236, 446], [272, 418], [322, 410], [316, 380]],
  [[316, 380], [310, 350], [244, 350], [257, 322]],
];
const STEPS = 24;
/** O começo fica atrás do cartão que cobre o pé da cena. */
const TOP_OF_CARD = 484;
/** Quem cumpre a meta para logo abaixo da bandeira, sem cobri-la. */
const ARRIVAL = 344;

const points: Point[] = CURVES.flatMap(([a, b, c, d]) => Array.from({ length: STEPS + 1 }, (_, i): Point => {
  const t = i / STEPS;
  const u = 1 - t;
  const at = (k: 0 | 1) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
  return [at(0), at(1)];
})).filter(([, y]) => y <= TOP_OF_CARD && y >= ARRIVAL);

export const ROAD_LINE = `M84 520C110 470 200 474 236 446S322 410 316 380 244 350 257 322`;
export const FLAG: Point = [258, 324];

/** Onde o corredor pisa, de 0 a 1 da meta. Mais longe, ele fica menor. */
export function onRoad(progress: number): { x: number; y: number; scale: number } {
  const lengths = points.map((p, i) => (i === 0 ? 0 : Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1])));
  const total = lengths.reduce((a, b) => a + b, 0);
  const target = Math.max(0, Math.min(1, progress)) * total;
  let walked = 0;
  let i = 0;
  while (i < points.length - 1 && walked + lengths[i + 1] <= target + 1e-6) walked += lengths[++i];
  const [x, y] = points[i];
  return { x, y, scale: 0.6 + ((y - FLAG[1]) / (TOP_OF_CARD - FLAG[1])) * 0.65 };
}
