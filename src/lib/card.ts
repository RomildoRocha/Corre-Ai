import { colors, fonts } from '../theme';
import type { Achievement } from './achievements';
import { formatDuration, formatFullDate, formatKm, formatPace } from './format';
import { projectTrack } from './geo';
import { personalRecords } from './insights';
import { FINISH, FINISH_WIDTH, LANE_WIDTH, LANES, MARK_SIZE } from './mark';
import { qrPath } from './qr';
import type { Run, TrackPoint } from './types';

/** O que a imagem tem, peça por peça. O aplicativo desenha com SVG e o site com canvas. */
export type Shape =
  | { kind: 'photo' }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; fill: string; opacity?: number; r?: number }
  /** Degradê de cima para baixo. */
  | { kind: 'gradient'; y: number; h: number; stops: { at: number; color: string; opacity: number }[] }
  | { kind: 'path'; d: string; x?: number; y?: number; scale?: number; fill?: string; stroke?: string; width?: number; round?: boolean }
  | { kind: 'circle'; x: number; y: number; r: number; fill: string }
  | { kind: 'text'; x: number; y: number; color: string; anchor?: 'start' | 'middle' | 'end'; parts: { text: string; size: number; font: string; dx?: number }[] };

export type Format = 'feed' | 'story';
export type Background = 'photo' | 'pista' | 'amanhecer' | 'noite' | 'none';
export type Layout = 'grande' | 'centro' | 'faixa' | 'destaque' | 'trajeto' | 'canto';

export const FORMATS: Record<Format, { width: number; height: number; top: number; bottom: number }> = {
  feed: { width: 1080, height: 1350, top: 84, bottom: 1266 },
  // O Instagram e o WhatsApp cobrem o começo e o fim do story com os botões deles.
  story: { width: 1080, height: 1920, top: 250, bottom: 1620 },
};
/** Modelos que mostram o desenho do trajeto. */
export const WITH_ROUTE: Layout[] = ['trajeto', 'canto'];

export type Highlight = { id: string; title: string; detail: string; level?: string };

/** O que esta corrida tem de especial: troféus novos e recordes que ainda são dela. */
export function highlights(run: Run, runs: Run[], trophies: Achievement[]): Highlight[] {
  const records = runs.length < 2 ? [] : personalRecords(runs).filter((r) => r.run.id === run.id);
  return [
    ...trophies.map((t) => ({ id: t.id, title: t.label, detail: t.short, level: t.level })),
    ...records.map((r) => ({
      id: r.label,
      title: r.kind === 'distance' ? 'Minha maior distância' : r.kind === 'pace' ? 'Meu melhor ritmo'
        : `${/maratona/i.test(r.label) ? 'Minha' : 'Meu'} melhor ${r.label.toLowerCase()}`,
      detail: r.kind === 'distance' ? `${formatKm(r.value)} km` : r.kind === 'pace' ? `${formatPace(run.distanceM, run.durationS)}/km` : formatDuration(r.value),
    })),
  ];
}

export type CardOptions = {
  run: Run;
  format: Format;
  layout: Layout;
  background: Background;
  /** Cor das letras; só muda no fundo transparente. */
  dark?: boolean;
  highlight: Highlight | null;
  segments: TrackPoint[][] | null;
  /** Endereço do convite, que vira QR code. */
  invite: string | null;
};

const W = 1080;
const MARGIN = 84;
const RIGHT = W - MARGIN;

export function buildCard(o: CardOptions): Shape[] {
  const { height: H, top, bottom } = FORMATS[o.format];
  const dark = o.background === 'none' && o.dark === true;
  const main = dark ? colors.ink : colors.surface;
  const soft = dark ? colors.ink : colors.trackEmpty;
  const { run, highlight } = o;
  const km = formatKm(run.distanceM);
  const pace = `${formatPace(run.distanceM, run.durationS)}/km`;
  const date = formatFullDate(run.startedAt) + (run.source === 'manual' ? ', corrida manual' : '');
  const out: Shape[] = background(o.background, o.format);
  // Nestes modelos as letras ficam sobre o meio da cena, que é a parte mais clara.
  if (['centro', 'destaque', 'trajeto'].includes(o.layout) && ['photo', 'amanhecer', 'noite'].includes(o.background)) {
    out.push({ kind: 'rect', x: 0, y: 0, w: W, h: H, fill: colors.ink, opacity: 0.35 });
  }

  const text = (value: string, x: number, y: number, size: number, more: { color?: string; font?: string; anchor?: 'middle' | 'end' } = {}) =>
    out.push({ kind: 'text', x, y, color: more.color ?? main, anchor: more.anchor, parts: [{ text: value, size, font: more.font ?? fonts.number }] });
  const label = (value: string, x: number, y: number, anchor?: 'middle', color = soft) => text(value, x, y, 38, { color, font: fonts.bodyMedium, anchor });
  const distance = (x: number, y: number, size: number, room: number, anchor?: 'middle') => {
    const fitted = Math.min(size, room / widthOf(km));
    out.push({
      kind: 'text', x, y, color: main, anchor,
      parts: [{ text: km, size: fitted, font: fonts.number }, { text: 'km', size: fitted * 0.34, font: fonts.number, dx: fitted * 0.07 }],
    });
  };
  const stats = (y: number) => [['Tempo', formatDuration(run.durationS)], ['Ritmo médio', pace]].forEach(([name, value], i) => {
    label(name, MARGIN + i * 440, y - 85);
    text(value, MARGIN + i * 440, y, 88);
  });
  /** O ícone e, ao lado, o título e o detalhe. O `y` é a base do ícone. */
  const badge = (h: Highlight, x: number, y: number) => {
    award(out, h, x, y - 100, 100, main);
    text(h.title, x + 124, y - 46, 60);
    label(h.detail, x + 124, y - 2);
  };
  const route = (x: number, y: number, w: number, h: number, line: number) => {
    const lines = o.segments ? projectTrack(o.segments, w, h, line * 2) : [];
    const first = lines[0]?.[0];
    const last = lines.at(-1)?.at(-1);
    if (!first || !last) return;
    for (const points of lines) {
      const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${(p.x + x).toFixed(1)} ${(p.y + y).toFixed(1)}`).join('');
      out.push({ kind: 'path', d, stroke: main, width: line, round: true });
    }
    out.push({ kind: 'circle', x: first.x + x, y: first.y + y, r: line * 1.7, fill: main });
    out.push({ kind: 'circle', x: last.x + x, y: last.y + y, r: line * 1.7, fill: colors.finish });
  };

  mark(out, MARGIN, top - 20, 70, main);
  text('Corre Aí', MARGIN + 88, top + 36, 64);
  if (o.invite) {
    out.push({ kind: 'rect', x: RIGHT - 236, y: top - 20, w: 236, h: 236, r: 16, fill: colors.surface });
    const { d, size } = qrPath(o.invite);
    out.push({ kind: 'path', d, x: RIGHT - 218, y: top - 2, scale: 200 / size, fill: colors.ink });
    text('Corre comigo', RIGHT - 118, top + 262, 38, { font: fonts.bodyMedium, anchor: 'middle' });
  }

  switch (o.layout) {
    case 'grande':
      if (highlight) badge(highlight, MARGIN, bottom - 530);
      distance(MARGIN - 6, bottom - 265, 300, 800);
      stats(bottom - 90);
      label(date, MARGIN, bottom);
      break;
    case 'canto':
      if (highlight) badge(highlight, MARGIN, bottom - 480);
      distance(MARGIN - 6, bottom - 265, 230, 460);
      route(RIGHT - 320, bottom - 620, 330, 400, 9);
      stats(bottom - 90);
      label(date, MARGIN, bottom);
      break;
    case 'trajeto': {
      if (highlight) badge(highlight, MARGIN, top + 200);
      const from = top + (o.invite ? 300 : highlight ? 230 : 90);
      route(MARGIN, from, RIGHT - MARGIN, bottom - 480 - from, 12);
      distance(MARGIN - 6, bottom - 265, 230, 700);
      stats(bottom - 90);
      label(date, MARGIN, bottom);
      break;
    }
    case 'centro': {
      const middle = (top + bottom) / 2 + (highlight ? 110 : 40);
      if (highlight) {
        award(out, highlight, W / 2 - 60, middle - 490, 120, main);
        text(highlight.title, W / 2, middle - 300, 64, { anchor: 'middle' });
      }
      distance(W / 2, middle, 330, 780, 'middle');
      [['Tempo', formatDuration(run.durationS)], ['Ritmo médio', pace]].forEach(([name, value], i) => {
        label(name, W / 2 - 210 + i * 420, middle + 100, 'middle');
        text(value, W / 2 - 210 + i * 420, middle + 190, 92, { anchor: 'middle' });
      });
      label(date, W / 2, middle + 285, 'middle');
      break;
    }
    case 'destaque': {
      const y = bottom - 90;
      if (highlight) {
        const middle = (top + y) / 2 + (o.invite ? 60 : 0);
        award(out, highlight, W / 2 - 180, middle - 330, 360, main);
        text(highlight.title, W / 2, middle + 165, Math.min(140, 900 / widthOf(highlight.title)), { anchor: 'middle' });
        text(highlight.detail, W / 2, middle + 235, 52, { font: fonts.bodyMedium, color: soft, anchor: 'middle' });
      }
      [['Distância', `${km} km`], ['Tempo', formatDuration(run.durationS)], ['Ritmo médio', pace]].forEach(([name, value], i) => {
        label(name, 224 + i * 316, y - 85, 'middle');
        text(value, 224 + i * 316, y, 80, { anchor: 'middle' });
      });
      label(date, W / 2, bottom, 'middle');
      break;
    }
    case 'faixa': {
      const h = 310;
      const y = o.format === 'feed' ? H - h : bottom - h;
      if (highlight) badge(highlight, MARGIN, y - 50);
      // No fundo azul, a faixa azul sumiria.
      out.push({ kind: 'rect', x: 0, y, w: W, h, fill: o.background === 'pista' ? colors.ink : colors.track });
      out.push({ kind: 'rect', x: 0, y, w: W, h: 14, fill: colors.finish });
      [['Distância', `${km} km`], ['Tempo', formatDuration(run.durationS)], ['Ritmo médio', pace]].forEach(([name, value], i) => {
        const x = [MARGIN, 440, 740][i];
        label(name, x, y + 85, undefined, colors.trackEmpty);
        text(value, x, y + 170, 88, { color: colors.surface });
      });
      label(date, MARGIN, y + 250, undefined, colors.trackEmpty);
    }
  }
  return out;
}

/** Largura aproximada na Barlow Condensed, em relação ao tamanho da letra. Só para não passar da margem. */
const widthOf = (text: string): number => [...text].reduce((sum, c) => sum + (/[,.: iljI]/.test(c) ? 0.25 : 0.47), 0);

function mark(out: Shape[], x: number, y: number, size: number, color: string): void {
  const at = { x, y, scale: size / MARK_SIZE };
  for (const d of LANES) out.push({ kind: 'path', d, ...at, stroke: color, width: LANE_WIDTH });
  out.push({ kind: 'path', d: FINISH, ...at, stroke: colors.finish, width: FINISH_WIDTH });
}

/** Taça com o nível para troféus; medalha para recordes. */
function award(out: Shape[], h: Highlight, x: number, y: number, size: number, line: string): void {
  const at = { x, y, scale: size / 48 };
  const inner = line === colors.ink ? colors.finish : line;
  if (h.level) {
    out.push({ kind: 'path', d: 'M12 9H4c0 9 3 13 10 14M36 9h8c0 9-3 13-10 14', ...at, stroke: inner, width: 3 });
    out.push({ kind: 'path', d: 'M24 32v7M14 43h20', ...at, stroke: inner, width: 5 });
    out.push({ kind: 'path', d: 'M11 4h26v13c0 10-5 16-13 16S11 27 11 17z', ...at, fill: colors.finish });
    out.push({
      kind: 'text', x: x + size / 2, y: y + size * 0.47, color: colors.ink, anchor: 'middle',
      parts: [{ text: h.level, size: size * (h.level.length > 2 ? 0.33 : 0.4), font: fonts.number }],
    });
  } else {
    out.push({ kind: 'path', d: 'M14 2h20l-6 18h-8z', ...at, fill: line });
    out.push({ kind: 'circle', x: x + size / 2, y: y + size * 0.65, r: size * 0.31, fill: colors.finish });
    out.push({ kind: 'path', d: 'M24 22.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z', ...at, fill: colors.ink });
  }
}

function background(kind: Background, format: Format): Shape[] {
  const { height: H } = FORMATS[format];
  const full = (color: string, opacity = 1): Shape => ({ kind: 'rect', x: 0, y: 0, w: W, h: H, fill: color, opacity });
  const horizon = H * 0.56;
  switch (kind) {
    case 'none': return [];
    case 'photo': return [
      full(colors.ink), { kind: 'photo' }, full(colors.ink, 0.22),
      { kind: 'gradient', y: 0, h: H * 0.3, stops: [{ at: 0, color: colors.ink, opacity: 0.55 }, { at: 1, color: colors.ink, opacity: 0 }] },
      { kind: 'gradient', y: H * 0.35, h: H * 0.65, stops: [{ at: 0, color: colors.ink, opacity: 0 }, { at: 0.55, color: colors.ink, opacity: 0.6 }, { at: 1, color: colors.ink, opacity: 0.8 }] },
    ];
    case 'pista': {
      const scale = 4.4;
      const at = { x: W * 0.22, y: H * 0.5 - (MARK_SIZE * scale) / 2 - 60, scale };
      return [full(colors.track), ...LANES.map((d): Shape => ({ kind: 'path', d, ...at, stroke: colors.trackEmptyOnTrack, width: LANE_WIDTH }))];
    }
    case 'amanhecer': return [
      {
        kind: 'gradient', y: 0, h: H, stops: [
          { at: 0, color: '#1B2C80', opacity: 1 }, { at: 0.3, color: '#7B3F8C', opacity: 1 },
          { at: 0.46, color: '#D8576A', opacity: 1 }, { at: 0.6, color: '#F59A52', opacity: 1 },
        ],
      },
      { kind: 'circle', x: 730, y: horizon - 70, r: 130, fill: '#FFD774' },
      { kind: 'path', d: `M0 ${horizon - 40}L190 ${horizon - 170}L360 ${horizon - 60}L560 ${horizon - 10}L800 ${horizon - 90}L960 ${horizon - 150}L1080 ${horizon - 70}V${H}H0z`, fill: '#6B3A7E' },
      { kind: 'path', d: `M0 ${horizon + 60}C200 ${horizon - 50} 380 ${horizon} 600 ${horizon + 40}S940 ${horizon + 10} 1080 ${horizon - 20}V${H}H0z`, fill: '#33286E' },
      { kind: 'path', d: `M0 ${horizon + 90}C300 ${horizon + 150} 700 ${horizon + 40} 1080 ${horizon + 110}V${H}H0z`, fill: colors.ink },
    ];
    case 'noite': {
      // Acima dos números, para as janelas não brigarem com as letras.
      const ground = H * 0.5;
      // Prédios: esquerda, largura e altura.
      const buildings = [[0, 130, 190], [130, 100, 300], [230, 150, 160], [380, 90, 380], [470, 140, 240], [610, 120, 420], [730, 160, 200], [890, 90, 320], [980, 100, 230]];
      const windows = buildings.flatMap(([x, w, h], b) =>
        Array.from({ length: Math.floor((h - 40) / 44) * 2 }, (_, i): Shape | null => ((i * 7 + b * 5) % 5 < 2
          ? { kind: 'rect', x: x + w * (i % 2 === 0 ? 0.24 : 0.58), y: ground - h + 28 + Math.floor(i / 2) * 44, w: 18, h: 22, fill: '#FFD774', opacity: 0.85 }
          : null)).filter((s) => s !== null));
      const stars = [[120, 0.17], [330, 0.21], [520, 0.14], [610, 0.24], [250, 0.29], [860, 0.34], [700, 0.18], [960, 0.31], [440, 0.27]];
      return [
        { kind: 'gradient', y: 0, h: H, stops: [{ at: 0, color: '#060D2B', opacity: 1 }, { at: 0.6, color: '#24399A', opacity: 1 }] },
        ...stars.map(([x, y]): Shape => ({ kind: 'circle', x, y: y * H, r: 4, fill: '#DCE6FF' })),
        { kind: 'path', d: 'M30 -54A62 62 0 1 0 60 14A50 50 0 0 1 30 -54z', x: 210, y: H * 0.3, fill: '#F4EED3' },
        ...buildings.map(([x, w, h]): Shape => ({ kind: 'rect', x, y: ground - h, w: w + 1, h, fill: '#101D5C' })),
        ...windows,
        { kind: 'rect', x: 0, y: ground, w: W, h: H - ground, fill: colors.ink },
      ];
    }
  }
}
