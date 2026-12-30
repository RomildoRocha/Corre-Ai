import { colors, fonts } from '../theme';
import { achievements, eliteTrophies, families } from './achievements';
import type { Shape } from './card';
import { isEliteTrophy } from './elite';

// Os troféus são esculturas: o próprio símbolo, em ouro, sobre um pedestal com o nível. As medalhas levam o símbolo gravado.
// Tudo cabe em um quadrado de ART por ART, e cada símbolo, em um de 48 por 48.

export const ART = 164;

/** Do mais claro, onde bate a luz, ao mais escuro, dos detalhes gravados. */
type Metal = { light: string; mid: string; dark: string; deep: string };
const GOLD: Metal = { light: '#FFE68A', mid: colors.finish, dark: '#E09A00', deep: '#9C5F00' };
/** Azul esmaltado com a espessura em ouro, só dos troféus da Elite. */
const ENAMEL: Metal = { light: colors.trackEmptyOnTrack, mid: colors.track, dark: '#E09A00', deep: '#9C5F00' };
const SILVER: Metal = { light: '#F3F6FC', mid: '#B9C4D8', dark: '#8C99B3', deep: '#55617C' };
const BRONZE: Metal = { light: '#F0BE92', mid: '#CD8549', dark: '#A4602B', deep: '#6B3A15' };
/** O lugar vazio, à espera. */
const EMPTY: Metal = { light: colors.meadow, mid: colors.trackEmpty, dark: colors.trophyEmpty, deep: colors.trackSoft };
const METALS = [BRONZE, SILVER, GOLD];
export const METAL_COLORS = METALS.map((m) => m.mid);

/** Onde a peça aparece: o pedestal e a fita não podem sumir no fundo. */
export type Stage = 'light' | 'track' | 'ink';
const STANDS: Record<Stage, { front: string; side: string; block: string; ribbon: string; ribbonBack: string }> = {
  light: { front: colors.track, side: colors.trackDeep, block: colors.ink, ribbon: colors.track, ribbonBack: colors.trackDeep },
  track: { front: colors.trackSoft, side: colors.hillFar, block: colors.ink, ribbon: colors.ink, ribbonBack: colors.nightLane },
  ink: { front: colors.trackEmptyOnTrack, side: colors.track, block: colors.trackDeep, ribbon: colors.trackEmptyOnTrack, ribbonBack: colors.track },
};

type Mark = { d: string; width?: number; round?: boolean };
/** `parts` são as peças de metal, de trás para a frente; `edge` separa a que passa na frente de outra. `marks` são os detalhes gravados. */
type Symbol = { /** Onde a peça termina embaixo, para ela se apoiar no pedestal. */ foot: number; parts: { d: string; edge?: number }[]; marks: Mark[] };

const SYMBOLS = {
  tenis: {
    foot: 42,
    parts: [{ d: 'M3 17c5 3 9 1 12-4l3-4 9 7c3 5 8 8 14 9 4 1 5 4 5 8H3z' }, { d: 'M2 35h45c0 5-2 7-6 7H8c-4 0-6-2-6-7z' }],
    marks: [{ d: 'M21 19l5-5M26 23l5-5M31 26l4-4M6 27c8 1 13-1 17-4', width: 2.6 }],
  },
  coracao: {
    foot: 44,
    parts: [{ d: 'M24 44C8 32 3 24 3 16 3 3 19 1 24 12 29 1 45 3 45 16c0 8-5 16-21 28z' }],
    marks: [{ d: 'M5 23h11l4-9 7 17 4-8h12', width: 3.4, round: true }],
  },
  estrada: { foot: 45, parts: [{ d: 'M18 3h12l15 42H3z' }], marks: [{ d: 'M24 6v6M24 17v8M24 31v13', width: 4 }] },
  calendario: {
    foot: 45,
    parts: [{ d: 'M9 8h5V3h5v5h10V3h5v5h5c3 0 5 2 5 5v27c0 3-2 5-5 5H9c-3 0-5-2-5-5V13c0-3 2-5 5-5z' }],
    marks: [{ d: 'M8 18h32', width: 3 }, { d: 'M15 31l7 6 12-13', width: 4.6 }],
  },
  painel: {
    foot: 42,
    parts: [{ d: 'M2 32a22 22 0 1 1 44 0c0 4-1 7-3 10H5c-2-3-3-6-3-10z' }],
    marks: [
      { d: 'M9 31h5M12 19l4 4M24 14v5M39 31h-5', width: 3 }, { d: 'M24 33L35 19', width: 4.4, round: true },
      { d: 'M19.5 33a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0z' },
    ],
  },
  bandeira: {
    foot: 46,
    parts: [{ d: 'M6 3h5v43H6zM11 6c11-5 18 5 33 0v23c-15 5-22-5-33 0z' }],
    marks: [{ d: 'M11 6c4-2 8-2 11-1v8c-3-1-7-1-11 1zM22 13c4 1 7 2 11 3v8c-4-1-7-2-11-3zM33 8c4 0 7-1 11-2v8c-4 1-7 2-11 2zM33 24c4 0 7-1 11-2v7c-4 1-7 2-11 2zM11 22c4-2 8-2 11-1v7c-3-1-7-1-11 1z' }],
  },
  raio: { foot: 47, parts: [{ d: 'M29 1L7 27h14l-4 20 24-29H26z' }], marks: [{ d: 'M25 10L15 23', width: 3, round: true }] },
  grupo: {
    foot: 45,
    parts: [
      { d: 'M2 19a6 6 0 1 0 12 0a6 6 0 1 0 -12 0z' }, { d: 'M34 19a6 6 0 1 0 12 0a6 6 0 1 0 -12 0z' },
      { d: 'M0 43c0-11 2-16 9-16h30c7 0 9 5 9 16z' }, { d: 'M10 45c0-14 5-20 14-20s14 6 14 20z', edge: 2.5 },
      { d: 'M15 13a9 9 0 1 0 18 0a9 9 0 1 0 -18 0z', edge: 2.5 },
    ],
    marks: [],
  },
  bastoes: {
    foot: 48,
    parts: [
      { d: 'M40.62 5.26l2.12 2.12a4 4 0 0 1 0 5.66l-29.7 29.7a4 4 0 0 1-5.66 0l-2.12-2.12a4 4 0 0 1 0-5.66l29.7-29.7a4 4 0 0 1 5.66 0z' },
      { d: 'M5.26 7.38l2.12-2.12a4 4 0 0 1 5.66 0l29.7 29.7a4 4 0 0 1 0 5.66l-2.12 2.12a4 4 0 0 1-5.66 0l-29.7-29.7a4 4 0 0 1 0-5.66z', edge: 2 },
    ],
    marks: [{ d: 'M32.13 8.09l7.78 7.78M8.09 32.13l7.78 7.78M8.09 15.87l7.78-7.78M32.13 39.91l7.78-7.78', width: 3.5 }],
  },
  chama: {
    foot: 47,
    parts: [{ d: 'M26 1c1 11 15 14 15 28 0 11-8 18-17 18S7 40 7 30c0-8 5-11 7-18 4 3 5 6 5 9 6-5 8-12 7-20z' }],
    marks: [{ d: 'M24 43c-5 0-8-3-8-8 0-5 5-7 7-12 4 4 9 7 9 12s-3 8-8 8z' }],
  },
  volta: { foot: 48, parts: [{ d: 'M41.07 10.44a22 22 0 1 0 4.89 17.11l-7.92-1.1a14 14 0 1 1-3.11-10.89z' }, { d: 'M46 2v20H26z' }], marks: [] },
  coroa: {
    foot: 41,
    parts: [{ d: 'M5 41L2 12l12 10L24 5l10 17 12-10-3 29z' }],
    marks: [{ d: 'M6 34h36', width: 3.5 }, { d: 'M21 26a3 3 0 1 0 6 0a3 3 0 1 0 -6 0z' }],
  },
  taca: {
    foot: 43,
    parts: [
      { d: 'M12 6H2v6c0 7 4 11 11 11v-4c-4 0-7-2-7-7v-2h6z' }, { d: 'M36 6h10v6c0 7-4 11-11 11v-4c4 0 7-2 7-7v-2h-6z' },
      { d: 'M21 28h6v8h8v7H13v-7h8z' }, { d: 'M11 3h26v13c0 9-5 14-13 14S11 25 11 16z' },
    ],
    marks: [{ d: 'M24 8l2.200 4.600 5 .6-3.700 3.400 1 5L24 19.200l-4.500 2.400 1-5-3.700-3.400 5-.6z' }],
  },
  podio: {
    foot: 45,
    parts: [{ d: 'M16 13h16v32H16zM1 24h14v21H1zM33 30h14v15H33z' }, { d: 'M24 0l2 5 5 .5-4 3 1.5 4.5L24 10l-4.5 3L21 8.5l-4-3 5-.5z' }],
    marks: [{ d: 'M21 21l4-2v14', width: 3.4 }],
  },
  passo: {
    foot: 45,
    parts: [{ d: 'M17.25 45c-5.4 0-5.4-5.9-2.7-12.98h18.9c1.35 8.26-1.35 12.98-9.45 12.98z' }, { d: 'M15.23 28.48c-4.73-9.44-6.08-25.96 7.42-25.96 12.15 0 13.5 14.16 10.13 25.96z' }],
    marks: [{ d: 'M11.85 22.58h24.3M10.5 16.68h27M10.5 10.78h27', width: 2.2 }],
  },
  sol: {
    foot: 46,
    parts: [{ d: 'M24.0 1.0L27.8 8.0L34.5 3.8L34.3 11.7L42.2 11.5L38.0 18.2L45.0 22.0L38.0 25.8L42.2 32.5L34.3 32.3L34.5 40.2L27.8 36.0L24.0 43.0L20.2 36.0L13.5 40.2L13.7 32.3L5.8 32.5L10.0 25.8L3.0 22.0L10.0 18.2L5.8 11.5L13.7 11.7L13.5 3.8L20.2 8.0z' }, { d: 'M0 46c4-10 11-15 19-14 6 1 9 4 14 4 6 0 11 3 15 10z', edge: 2 }],
    marks: [{ d: 'M14.500 25a10 10 0 1 1 19 0', width: 2.6, round: true }, { d: 'M9 42c4-4 8-5 12-4', width: 2.4, round: true }],
  },
  degraus: {
    foot: 45,
    parts: [{ d: 'M2 32h11v-9h11v-9h11V5h11v40H2z' }],
    marks: [{ d: 'M8 40V37M19 40V28M30 40V19M41 40V10', width: 4 }],
  },
  ampulheta: {
    foot: 46,
    parts: [{ d: 'M10 8h28c0 9-4 12-10 16 6 4 10 7 10 16H10c0-9 4-12 10-16C14 20 10 17 10 8z' }, { d: 'M6 2h36v7H6zM6 39h36v7H6z', edge: 1.5 }],
    marks: [{ d: 'M15 13h18c-1 4-5 6-9 9-4-3-8-5-9-9zM24 28c4 2 7 5 8 9H16c1-4 4-7 8-9z' }],
  },
  estrela: { foot: 44, parts: [{ d: 'M24 2l6.5 14.5 15.5 1.6-11.6 10.5 3.3 15.400L24 36.1 10.3 44l3.3-15.400L2 18.100l15.5-1.600z' }], marks: [] },
} satisfies Record<string, Symbol>;

/** O símbolo de cada família de troféus e de cada medalha; `recorde` só aparece nas imagens. */
const SYMBOL_OF: Record<string, Symbol> = {
  Passada: SYMBOLS.tenis, Fôlego: SYMBOLS.coracao, Estrada: SYMBOLS.estrada, Constância: SYMBOLS.calendario,
  Rodagem: SYMBOLS.painel, Largada: SYMBOLS.bandeira, Flecha: SYMBOLS.raio, Pelotão: SYMBOLS.grupo,
  Aurora: SYMBOLS.sol, Crescente: SYMBOLS.degraus, Temporada: SYMBOLS.ampulheta,
  duelos: SYMBOLS.bastoes, seguidas: SYMBOLS.chama, revanche: SYMBOLS.volta, grupos: SYMBOLS.coroa, liga: SYMBOLS.taca, podio: SYMBOLS.podio, presenca: SYMBOLS.passo,
};
const symbolOf = (id: string): Symbol => SYMBOL_OF[id] ?? SYMBOLS.estrela;
export const hasSymbol = (id: string): boolean => id in SYMBOL_OF;

const LEVEL_NAMES = Object.fromEntries(families([...achievements([]), ...eliteTrophies([])]).map((goals) => [goals[0].family, goals.map((g) => g.level)]));

const LEAVES = 'M24 122c-7.8-0.38-12.62-6.77-10.23-13.58 6.4 0.19 11.21 6.58 10.23 13.58zM14 112c-6.56-4.23-7.54-12.17-2.07-16.87 5.45 3.36 6.42 11.3 2.07 16.87zM8 99c-4.39-6.46-2.18-14.15 4.69-16.34 3.7 5.22 1.49 12.91-4.69 16.34zM7 85c-1.92-7.57 2.79-14.04 9.99-13.75 1.7 6.17-3.01 12.64-9.99 13.75zM11 71c0.79-7.77 7.42-12.24 14.09-9.51-0.52 6.39-7.15 10.86-14.09 9.51zM116 122c7.8-0.38 12.62-6.77 10.23-13.58-6.4 0.19-11.21 6.58-10.23 13.58zM126 112c6.56-4.23 7.54-12.17 2.07-16.87-5.45 3.36-6.42 11.3-2.07 16.87zM132 99c4.39-6.46 2.18-14.15-4.69-16.34-3.7 5.22-1.49 12.91 4.69 16.34zM133 85c1.92-7.57-2.79-14.04-9.99-13.75-1.7 6.17 3.01 12.64 9.99 13.75zM129 71c-0.79-7.77-7.42-12.24-14.09-9.51 0.52 6.39 7.15 10.86 14.09 9.51z';
const LEAVES_BEHIND = 'M24 122c-4.23 6.56-12.17 7.54-16.87 2.07 3.36-5.45 11.3-6.42 16.87-2.07zM14 112c-6.95 3.57-14.31 0.44-15.65-6.64 5.64-3.04 13 0.08 15.65 6.64zM8 99c-7.79 0.57-13.35-5.18-11.81-12.23 6.38-0.59 11.93 5.16 11.81 12.23zM7 85c-7.51-2.13-10.77-9.44-6.91-15.53 6.19 1.62 9.44 8.93 6.91 15.53zM11 71c-6.33-4.57-6.89-12.55-1.19-16.96 5.27 3.64 5.83 11.62 1.19 16.96zM116 122c4.23 6.56 12.17 7.54 16.87 2.07-3.36-5.45-11.3-6.42-16.87-2.07zM126 112c6.95 3.57 14.31 0.44 15.65-6.64-5.64-3.04-13 0.08-15.65 6.64zM132 99c7.79 0.57 13.35-5.18 11.81-12.23-6.38-0.59-11.93 5.16-11.81 12.23zM133 85c7.51-2.13 10.77-9.44 6.91-15.53-6.19 1.62-9.44 8.93-6.91 15.53zM129 71c6.33-4.57 6.89-12.55 1.19-16.96-5.27 3.64-5.83 11.62-1.19 16.96z';
const starAt = (x: number, y: number, r: number): string =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.45 : r;
    return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`;
  }).join('L')}z`;
/** A borda serrilhada da medalha. */
const NOTCHES = Array.from({ length: 36 }, (_, i) => {
  const at = (r: number) => `${(70 + r * Math.cos((i * Math.PI) / 18)).toFixed(1)} ${(108 + r * Math.sin((i * Math.PI) / 18)).toFixed(1)}`;
  return `M${at(45)}L${at(48.5)}`;
}).join('');
/** O brilho cobre o lado esquerdo do símbolo. */
const LIGHT = 'M-4-10H23L-4 38z';

type Place = { x: number; y: number; size: number };
type Piece = { d: string; fill?: string; stroke?: string; width?: number; round?: boolean };
/** Do quadrado de ART, com 12 de folga à esquerda, para o lugar pedido. */
const placed = ({ x, y, size }: Place, down: number) => {
  const k = size / ART;
  return {
    k,
    piece: (p: Piece): Shape => ({ kind: 'path', ...p, x: x + 12 * k, y: y + down * k, scale: k }),
    at: (px: number, py: number) => ({ x: x + (px + 12) * k, y: y + (py + down) * k }),
  };
};

/** O símbolo com luz e detalhes, centrado em `cx`, `cy`. */
function engraved({ parts, marks }: Symbol, metal: Metal, detail: string, at: { x: number; y: number }, scale: number): Shape[] {
  const place = { x: at.x - 24 * scale, y: at.y - 24 * scale, scale };
  return [
    ...parts.flatMap(({ d, edge }): Shape[] => [
      ...(edge ? [{ kind: 'path' as const, d, ...place, stroke: detail, width: edge * 2 }] : []),
      { kind: 'path', d, ...place, fill: metal.mid },
      { kind: 'path', d: LIGHT, ...place, fill: metal.light, clip: d },
    ]),
    ...marks.map(({ d, width, round }): Shape => ({ kind: 'path', d, ...place, round, ...(width ? { stroke: detail, width } : { fill: detail }) })),
  ];
}
const flat = ({ parts }: Symbol, color: string, at: { x: number; y: number }, scale: number): Shape[] =>
  parts.map(({ d }) => ({ kind: 'path', d, x: at.x - 24 * scale, y: at.y - 24 * scale, scale, fill: color }));

/** Toda família chega ao enfeite completo no último nível, tenha ela dois ou sete. */
export const gradeOf = (step: number, steps: number): number => (step <= 1 ? step : 1 + Math.round(((step - 1) * 6) / Math.max(1, steps - 1)));

const SCULPTURE = { x: 70, scale: 88 / 48 };
/** O centro da escultura, para o pé dela encostar no pedestal. */
const centerY = ({ foot }: Symbol): number => 105 - (foot - 24) * SCULPTURE.scale;

/** `step` zero é o lugar vazio. O troféu ganha degrau, louros e estrelas conforme sobe. */
export function trophyArt(family: string, step: number, place: Place, stage: Stage = 'light'): Shape[] {
  const names = LEVEL_NAMES[family] ?? [];
  const grade = gradeOf(step, names.length);
  const won = step > 0;
  const elite = isEliteTrophy(family);
  const metal = !won ? EMPTY : elite ? ENAMEL : GOLD;
  const stand = won ? STANDS[stage] : { front: EMPTY.dark, side: EMPTY.deep, block: EMPTY.deep };
  const symbol = symbolOf(family);
  const tall = grade >= 3;
  const w = tall ? 6 : 0;
  // Sem o degrau, a peça desce para ficar rente ao chão.
  const { k, piece, at } = placed(place, tall ? 2 : 8);
  const s = SCULPTURE.scale * k;
  const spot = (by: number) => at(SCULPTURE.x + by, centerY(symbol) + by);
  const stars = [
    ...(grade >= 5 ? [starAt(24, 20, 8), starAt(116, 20, 8)] : []), ...(grade >= 6 ? [starAt(14, 42, 6), starAt(126, 42, 6)] : []), ...(grade >= 7 ? [starAt(70, 7, 9)] : []),
  ].join('');
  return [
    ...(grade >= 4 ? [piece({ d: LEAVES_BEHIND, fill: colors.trackSoft }), piece({ d: LEAVES, fill: colors.trackEmptyOnTrack })] : []),
    // A espessura da escultura.
    ...flat(symbol, metal.deep, spot(5), s), ...flat(symbol, metal.dark, spot(2.5), s),
    piece({ d: 'M52 104h36l6 13H46z', fill: metal.dark }), piece({ d: 'M52 104h20l-6 13H46z', fill: metal.mid }),
    ...engraved(symbol, metal, !won ? EMPTY.deep : elite ? colors.finish : '#8A5200', spot(0), s),
    ...(stars ? [piece({ d: stars, fill: colors.finish })] : []),
    piece({ d: `M${46 - w} 116h${48 + 2 * w}l5 13H${41 - w}z`, fill: stand.front }), piece({ d: `M70 116h${24 + w}l5 13H70z`, fill: stand.side }),
    piece({ d: `M${37 - w} 129h${66 + 2 * w}v25H${37 - w}z`, fill: stand.block }),
    ...(tall ? [piece({ d: 'M27 153h86v7H27z', fill: stand.front })] : []),
    ...(won ? [
      piece({ d: 'M50 132h40v19H50z', fill: GOLD.mid }), piece({ d: 'M50 132h36L68 151H50z', fill: GOLD.light }),
      { kind: 'text' as const, ...at(70, 147.5), color: colors.ink, anchor: 'middle' as const, parts: [{ text: names[step - 1] ?? '', size: 18 * k, font: fonts.number }] },
    ] : []),
  ];
}

/** De 0, sem medalha, a 3, ouro. */
export function medalArt(id: string, step: number, place: Place, stage: Stage = 'light'): Shape[] {
  const metal = METALS[step - 1] ?? EMPTY;
  const won = step > 0;
  const ribbon = won ? { ...STANDS[stage], stripe: colors.surface, stripeBack: colors.finish } : { ribbon: EMPTY.dark, ribbonBack: EMPTY.deep, stripe: EMPTY.light, stripeBack: EMPTY.mid };
  const { k, piece, at } = placed(place, 4);
  const symbol = symbolOf(id);
  const disc = (r: number, fill: string): Shape => ({ kind: 'circle', ...at(70, 108), r: r * k, fill });
  return [
    piece({ d: 'M92 0h30L88 62 66 54z', fill: ribbon.ribbonBack }), piece({ d: 'M103 0h9L80 60l-7-3z', fill: ribbon.stripeBack }),
    piece({ d: 'M48 0H18l34 62 22-8z', fill: ribbon.ribbon }), piece({ d: 'M37 0h-9l32 60 7-3z', fill: ribbon.stripe }),
    piece({ d: 'M64 50h12a6.5 6.5 0 0 1 0 13H64a6.5 6.5 0 0 1 0-13z', fill: metal.dark }),
    disc(48.5, metal.dark), piece({ d: NOTCHES, stroke: metal.deep, width: 3 }), disc(43, metal.mid),
    { ...piece({ d: 'M30 60h42L36 156H0zM78 60h8L50 156h-8z', fill: metal.light }), clip: 'M27 108a43 43 0 1 0 86 0a43 43 0 1 0 -86 0z' } as Shape,
    disc(35, metal.deep), disc(33.5, metal.dark),
    ...flat(symbol, metal.deep, at(71.5, 109.5), (40 / 48) * k), ...engraved(symbol, { ...metal, mid: metal.light }, metal.dark, at(70, 108), (40 / 48) * k),
  ];
}

/** Os contornos do símbolo e onde ele está no quadrado de ART, para o brilho que passa na comemoração. */
export const glintOf = (kind: 'trofeu' | 'medalha', id: string): { parts: string[]; x: number; y: number; scale: number } =>
  kind === 'trofeu'
    ? { parts: symbolOf(id).parts.map((p) => p.d), x: 12 + SCULPTURE.x - 44, y: 2 + centerY(symbolOf(id)) - 44, scale: SCULPTURE.scale }
    : { parts: ['M27 108a43 43 0 1 0 86 0a43 43 0 1 0 -86 0z'], x: 12, y: 4, scale: 1 };
