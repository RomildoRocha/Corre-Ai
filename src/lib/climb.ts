/** Uma leitura de altitude: o trecho da gravação, a distância percorrida até ali e a altitude, em metros. */
export type Height = [segment: number, distanceM: number, altitudeM: number];

/** A altitude do GPS balança vários metros. A média dos vizinhos e uma subida mínima separam o morro do erro. */
const AVERAGE_M = 60;
const STEP_M = 20;
const MIN_CLIMB_M = 6;
/** Sem altitude em boa parte do caminho, é melhor não mostrar nada. */
const MIN_COVERAGE = 0.8;
const MAX_GAP_M = 150;

type Profile = { at: number; height: number }[];

function smooth(heights: Height[]): Profile {
  const out: Profile = [];
  const end = heights[heights.length - 1][1];
  let from = 0;
  for (let at = heights[0][1]; ; at = Math.min(end, at + STEP_M)) {
    while (heights[from][1] < at - AVERAGE_M) from += 1;
    let [sum, weight] = [0, 0];
    for (let i = from; i < heights.length && heights[i][1] <= at + AVERAGE_M; i++) {
      const w = 1 - Math.abs(heights[i][1] - at) / (AVERAGE_M + 1);
      sum += w * heights[i][2];
      weight += w;
    }
    if (weight > 0) out.push({ at, height: sum / weight });
    if (at >= end) return out;
  }
}

/**
 * Metros subidos em cada quilômetro; o último item é o pedaço que sobrou. Null sem altitude suficiente.
 * Trechos separados são medidos à parte: entre um e outro ninguém viu a pessoa subir.
 */
export function climbsOf(heights: Height[], distanceM: number): number[] | null {
  const stretches: Height[][] = [];
  for (const h of heights) {
    const last = stretches.at(-1)?.at(-1);
    if (last && last[0] === h[0] && h[1] - last[1] <= MAX_GAP_M) stretches[stretches.length - 1].push(h);
    else stretches.push([h]);
  }
  const covered = stretches.reduce((sum, s) => sum + s[s.length - 1][1] - s[0][1], 0);
  if (distanceM <= 0 || covered < distanceM * MIN_COVERAGE) return null;

  const climbs: number[] = Array.from({ length: Math.floor(distanceM / 1000) + 1 }, () => 0);
  /** Soma do vale até o topo, cada metro no quilômetro em que foi subido. */
  const add = (part: Profile) => {
    let top = part[0].height;
    for (const p of part) {
      if (p.height <= top) continue;
      climbs[Math.min(climbs.length - 1, Math.floor(p.at / 1000))] += p.height - top;
      top = p.height;
    }
  };
  for (const stretch of stretches) {
    const profile = smooth(stretch);
    let valley = 0;
    let peak = -1;
    profile.forEach((p, i) => {
      if (peak < 0) {
        if (p.height < profile[valley].height) valley = i;
        else if (p.height - profile[valley].height >= MIN_CLIMB_M) peak = i;
      } else if (p.height > profile[peak].height) peak = i;
      else if (profile[peak].height - p.height >= MIN_CLIMB_M) {
        add(profile.slice(valley, peak + 1));
        [valley, peak] = [i, -1];
      }
    });
    if (peak >= 0) add(profile.slice(valley, peak + 1));
  }
  return climbs.map(Math.round);
}

/** Metros descidos no total: é a subida do mesmo caminho de cabeça para baixo. */
export function dropOf(heights: Height[], distanceM: number): number | null {
  const climbs = climbsOf(heights.map(([segment, at, height]): Height => [segment, at, -height]), distanceM);
  return climbs && climbs.reduce((a, b) => a + b, 0);
}

export type Relief = { label: string; text: string };

/** Como a imagem mostra o relevo: "+7m", "−7m" ou os dois. Null no plano ou sem altitude. */
export function reliefOf(track: { climbs?: number[]; dropM?: number } | null | undefined): Relief | null {
  const up = track?.climbs?.reduce((a, b) => a + b, 0) ?? 0;
  const down = track?.dropM ?? 0;
  if (up > 0 && down > 0) return { label: 'Subida e descida', text: `+${up}m −${down}m` };
  if (up > 0) return { label: 'Subida', text: `+${up}m` };
  return down > 0 ? { label: 'Descida', text: `−${down}m` } : null;
}
