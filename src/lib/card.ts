import { colors, fonts } from '../theme';
import type { Achievement } from './achievements';
import type { Prize } from './celebrate';
import { formatDuration, formatFullDate, formatKm, formatPace } from './format';
import { projectTrack } from './geo';
import { personalRecords } from './insights';
import { checkPath, CHECKS, FINISH, FINISH_WIDTH, LANE_WIDTH, LANES, MARK_SIZE } from './mark';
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
export type Background = 'photo' | 'pista' | 'chegada' | 'amanhecer' | 'praia' | 'parque' | 'noite' | 'none';
export type Layout =
  | 'grande' | 'topo' | 'centro' | 'lateral' | 'blocos' | 'faixa' | 'placar' | 'moldura' | 'discreto' | 'destaque'
  | 'trajeto' | 'canto' | 'contorno' | 'ficha';

export const FORMATS: Record<Format, { width: number; height: number; top: number; bottom: number }> = {
  feed: { width: 1080, height: 1350, top: 84, bottom: 1266 },
  // O Instagram e o WhatsApp cobrem o começo e o fim do story com os botões deles.
  story: { width: 1080, height: 1920, top: 250, bottom: 1620 },
};
export const LAYOUTS: { value: Layout; label: string }[] = [
  { value: 'grande', label: 'Número grande' }, { value: 'topo', label: 'No topo' }, { value: 'centro', label: 'No centro' },
  { value: 'lateral', label: 'Coluna' }, { value: 'blocos', label: 'Blocos' }, { value: 'faixa', label: 'Faixa' },
  { value: 'placar', label: 'Placar' }, { value: 'moldura', label: 'Moldura' }, { value: 'discreto', label: 'Discreto' },
  { value: 'destaque', label: 'Conquista' }, { value: 'trajeto', label: 'Trajeto grande' }, { value: 'canto', label: 'Trajeto no canto' },
  { value: 'contorno', label: 'Trajeto ao fundo' }, { value: 'ficha', label: 'Ficha com trajeto' },
];
/** Modelos que mostram o desenho do trajeto. */
export const WITH_ROUTE: Layout[] = ['trajeto', 'canto', 'contorno', 'ficha'];
/** Modelos com as letras sobre o meio da cena, que é a parte mais clara. */
const OVER_SCENE: Layout[] = ['centro', 'destaque', 'trajeto', 'topo', 'lateral', 'contorno'];
/** Modelos com os números em um quadro próprio: a foto não precisa escurecer tanto. */
const ON_PANEL: Layout[] = ['faixa', 'placar', 'moldura', 'ficha'];

export type Highlight = {
  id: string; title: string; detail: string;
  /** O nível na taça. */
  level?: string;
  /** No lugar da taça, um disco com este número. */
  number?: string;
  /** Cor da medalha. */
  color?: string;
  /** Os três certos das missões da semana. */
  checks?: boolean;
};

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
  const out: Shape[] = background(o.background, o.format, ON_PANEL.includes(o.layout) ? 0.45 : 1);
  const scene = o.background !== 'pista' && o.background !== 'none';
  if (scene && OVER_SCENE.includes(o.layout)) out.push({ kind: 'rect', x: 0, y: 0, w: W, h: H, fill: colors.ink, opacity: 0.35 });

  const text = (value: string, x: number, y: number, size: number, more: { color?: string; font?: string; anchor?: 'middle' | 'end' } = {}) =>
    out.push({ kind: 'text', x, y, color: more.color ?? main, anchor: more.anchor, parts: [{ text: value, size, font: more.font ?? fonts.number }] });
  const label = (value: string, x: number, y: number, anchor?: 'middle', color = soft) => text(value, x, y, 38, { color, font: fonts.bodyMedium, anchor });
  const distance = (x: number, y: number, size: number, room: number, anchor?: 'middle', color = main) => {
    const fitted = Math.min(size, room / widthOf(km));
    out.push({
      kind: 'text', x, y, color, anchor,
      parts: [{ text: km, size: fitted, font: fonts.number }, { text: 'km', size: fitted * 0.34, font: fonts.number, dx: fitted * 0.07 }],
    });
  };
  const stats = (y: number) => [['Tempo', formatDuration(run.durationS)], ['Ritmo médio', pace]].forEach(([name, value], i) => {
    label(name, MARGIN + i * 440, y - 85);
    text(value, MARGIN + i * 440, y, 88);
  });
  const badgeWidth = (h: Highlight) => 124 + Math.max(widthOf(h.title) * 60, h.detail.length * 21);
  /**
   * O ícone e, ao lado, o título e o detalhe, sobre um fundo escuro translúcido. O `y` é a base do ícone.
   * Sem fundo na imagem, só as informações.
   */
  const badge = (h: Highlight, x: number, y: number) => {
    if (o.background !== 'none') out.push({ kind: 'rect', x: x - 16, y: y - 112, w: badgeWidth(h) + 48, h: 128, r: 20, fill: colors.ink, opacity: 0.65 });
    drawAward(out, h, x, y - 100, 100, main);
    text(h.title, x + 124, y - 46, 60);
    label(h.detail, x + 124, y - 2);
  };
  const route = (x: number, y: number, w: number, h: number, line: number, color = main) => {
    const lines = o.segments ? projectTrack(o.segments, w, h, line * 2) : [];
    const first = lines[0]?.[0];
    const last = lines.at(-1)?.at(-1);
    if (!first || !last) return;
    for (const points of lines) {
      const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${(p.x + x).toFixed(1)} ${(p.y + y).toFixed(1)}`).join('');
      out.push({ kind: 'path', d, stroke: color, width: line, round: true });
    }
    out.push({ kind: 'circle', x: first.x + x, y: first.y + y, r: Math.min(line * 1.7, 28), fill: color });
    out.push({ kind: 'circle', x: last.x + x, y: last.y + y, r: Math.min(line * 1.7, 28), fill: colors.finish });
  };

  const centered = () => {
    const middle = (top + bottom) / 2 + (highlight ? 60 : 20);
    if (highlight) badge(highlight, (W - badgeWidth(highlight)) / 2, middle - 290);
    distance(W / 2, middle, 330, 780, 'middle');
    [['Tempo', formatDuration(run.durationS)], ['Ritmo médio', pace]].forEach(([name, value], i) => {
      label(name, W / 2 - 210 + i * 420, middle + 100, 'middle');
      text(value, W / 2 - 210 + i * 420, middle + 190, 92, { anchor: 'middle' });
    });
    label(date, W / 2, middle + 285, 'middle');
  };
  /** Quadro branco de ponta a ponta das margens; devolve onde ele começa. */
  const panel = (h: number) => {
    out.push({ kind: 'rect', x: 44, y: bottom - h, w: W - 88, h, r: 36, fill: colors.surface });
    return bottom - h;
  };
  const onPanel = (name: string, value: string, x: number, y: number, size: number) => {
    label(name, x, y - size, undefined, colors.inkSoft);
    text(value, x, y, size, { color: colors.ink });
  };

  // Atrás de tudo: o trajeto do modelo "contorno" e a borda da moldura.
  if (o.layout === 'contorno') {
    route(MARGIN, top + (o.invite ? 290 : 90), RIGHT - MARGIN, bottom - top - (o.invite ? 290 : 90), 26, o.background === 'pista' ? colors.trackSoft : colors.track);
  }
  const frameTop = o.format === 'story' ? top - 60 : 40;
  if (o.layout === 'moldura') {
    const y = bottom - 250;
    for (const r of [{ x: 0, y: 0, w: W, h: frameTop }, { x: 0, y: frameTop, w: 40, h: y - frameTop }, { x: W - 40, y: frameTop, w: 40, h: y - frameTop }, { x: 0, y, w: W, h: H - y }]) {
      out.push({ kind: 'rect', ...r, fill: colors.surface });
    }
  }

  mark(out, MARGIN, top - 20, 70, main);
  text('Corre Aí', MARGIN + 88, top + 36, 64);
  if (o.invite) {
    const y = o.layout === 'topo' ? bottom - 282 : top - 20;
    out.push({ kind: 'rect', x: RIGHT - 236, y, w: 236, h: 236, r: 16, fill: colors.surface });
    const { d, size } = qrPath(o.invite);
    out.push({ kind: 'path', d, x: RIGHT - 218, y: y + 18, scale: 200 / size, fill: colors.ink });
    text('Corre comigo', RIGHT - 118, y + 282, 38, { font: fonts.bodyMedium, anchor: 'middle' });
  }

  switch (o.layout) {
    case 'grande':
      if (highlight) badge(highlight, MARGIN, bottom - 530);
      distance(MARGIN - 6, bottom - 265, 300, 800);
      stats(bottom - 90);
      label(date, MARGIN, bottom);
      break;
    case 'canto':
      if (highlight) badge(highlight, MARGIN, bottom - (badgeWidth(highlight) > 540 ? 670 : 480)); // Largo demais, sobe para não cobrir o trajeto.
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
    case 'centro':
    case 'contorno':
      centered();
      break;
    case 'topo':
      distance(MARGIN - 6, top + 350, 300, 800);
      stats(top + 540);
      label(date, MARGIN, top + 625);
      if (highlight) badge(highlight, MARGIN, top + 800);
      break;
    case 'lateral':
      if (highlight) badge(highlight, MARGIN, bottom - 760);
      out.push({ kind: 'rect', x: MARGIN, y: bottom - 700, w: 12, h: 700, fill: colors.finish });
      label('Distância', MARGIN + 50, bottom - 655);
      distance(MARGIN + 46, bottom - 470, 220, 560);
      label('Tempo', MARGIN + 50, bottom - 380);
      text(formatDuration(run.durationS), MARGIN + 50, bottom - 265, 130);
      label('Ritmo médio', MARGIN + 50, bottom - 190);
      text(pace, MARGIN + 50, bottom - 75, 130);
      label(date, MARGIN + 50, bottom);
      break;
    case 'blocos': {
      // Blocos retos, um por número: nada que lembre o desenho de um percurso.
      const y = bottom - 640;
      if (highlight) badge(highlight, MARGIN, y - 40);
      out.push({ kind: 'rect', x: 0, y, w: 860, h: 250, fill: o.background === 'pista' ? colors.ink : colors.track });
      label('Distância', MARGIN, y + 60, undefined, colors.trackEmpty);
      distance(MARGIN - 4, y + 210, 190, 640, undefined, colors.surface);
      out.push({ kind: 'rect', x: 0, y: y + 250, w: 700, h: 160, fill: colors.surface });
      onPanel('Tempo', formatDuration(run.durationS), MARGIN, y + 385, 88);
      out.push({ kind: 'rect', x: 0, y: y + 410, w: 580, h: 160, fill: colors.finish });
      label('Ritmo médio', MARGIN, y + 457, undefined, colors.ink);
      text(pace, MARGIN, y + 545, 88, { color: colors.ink });
      label(date, MARGIN, bottom);
      break;
    }
    case 'placar': {
      const y = panel(390);
      if (highlight) badge(highlight, 60, y - 40);
      label('Distância', 94, y + 72, undefined, colors.inkSoft);
      distance(88, y + 290, 250, 400, undefined, colors.ink);
      out.push({ kind: 'rect', x: 610, y: y + 44, w: 3, h: 250, fill: colors.line });
      onPanel('Tempo', formatDuration(run.durationS), 660, y + 150, 92);
      onPanel('Ritmo médio', pace, 660, y + 290, 92);
      label(date, 94, y + 354, undefined, colors.inkSoft);
      break;
    }
    case 'ficha': {
      const y = panel(480);
      if (highlight) badge(highlight, 60, y - 40);
      route(94, y + 44, 380, 330, 10, colors.track);
      distance(536, y + 175, 170, 400, undefined, colors.ink);
      onPanel('Tempo', formatDuration(run.durationS), 540, y + 362, 76);
      onPanel('Ritmo médio', pace, 770, y + 362, 76);
      label(date, 94, y + 440, undefined, colors.inkSoft);
      break;
    }
    case 'moldura':
      if (highlight) badge(highlight, MARGIN, bottom - 290);
      distance(MARGIN - 4, bottom - 75, 170, 370, undefined, colors.ink);
      onPanel('Tempo', formatDuration(run.durationS), 540, bottom - 75, 76);
      onPanel('Ritmo médio', pace, 770, bottom - 75, 76);
      label(date, MARGIN, bottom, undefined, colors.inkSoft);
      break;
    case 'discreto':
      if (highlight) badge(highlight, MARGIN, bottom - 220);
      out.push({ kind: 'rect', x: MARGIN, y: bottom - 180, w: 96, h: 12, fill: colors.finish });
      [`${km} km`, formatDuration(run.durationS), pace].forEach((value, i) => text(value, [MARGIN, 440, 740][i], bottom - 70, 88));
      label(date, MARGIN, bottom);
      break;
    case 'destaque': {
      const y = bottom - 90;
      if (highlight) {
        const middle = (top + y) / 2 + (o.invite ? 60 : 0);
        drawAward(out, highlight, W / 2 - 180, middle - 330, 360, main);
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

/** Uma conquista sem corrida: medalha, nível ou convidados. */
export function buildPrizeCard(prize: Prize, format: Format): Shape[] {
  const { height: H, top, bottom } = FORMATS[format];
  const gold = prize.size === 'maxima';
  const line = gold ? colors.ink : colors.surface;
  const middle = (top + bottom) / 2;
  const out: Shape[] = [{ kind: 'rect', x: 0, y: 0, w: W, h: H, fill: gold ? colors.finish : prize.size === 'grande' ? colors.ink : colors.track }];
  // Os mesmos raios da comemoração.
  const edge = (a: number) => `${(W / 2 + 1500 * Math.cos(a)).toFixed(0)} ${(middle - 150 + 1500 * Math.sin(a)).toFixed(0)}`;
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7;
    out.push({ kind: 'path', d: `M${W / 2} ${middle - 150}L${edge(a - 0.11)}L${edge(a + 0.11)}z`, fill: gold ? '#FFD755' : prize.size === 'grande' ? '#0D2C8A' : '#2C62F6' });
  }
  mark(out, MARGIN, top - 20, 70, line);
  out.push({ kind: 'text', x: MARGIN + 88, y: top + 36, color: line, parts: [{ text: 'Corre Aí', size: 64, font: fonts.number }] });
  const label = prize.steps[prize.step - 1];
  const award: Partial<Highlight> = prize.kind === 'trofeu' ? { level: label } : prize.kind === 'nivel' ? { number: label } : prize.kind === 'missoes' ? { checks: true } : { color: [colors.bronze, colors.silver, colors.finish][prize.step - 1] };
  drawAward(out, { id: prize.id, title: prize.name, detail: prize.why, ...award }, W / 2 - 230, middle - 400, 460, line, gold);
  // A frase da medalha tem duas partes.
  const lines = prize.kind === 'medalha' ? prize.why.split(/(?<=\.) /) : [prize.why];
  out.push({ kind: 'text', x: W / 2, y: middle + 240, color: line, anchor: 'middle', parts: [{ text: prize.name, size: Math.min(160, 900 / widthOf(prize.name)), font: fonts.number }] });
  lines.forEach((text, i) => out.push({ kind: 'text', x: W / 2, y: middle + 330 + i * 64, color: line, anchor: 'middle', parts: [{ text, size: 48, font: fonts.bodyMedium }] }));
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
function drawAward(out: Shape[], h: Highlight, x: number, y: number, size: number, line: string, onGold = false): void {
  const at = { x, y, scale: size / 48 };
  const inner = line === colors.ink && !onGold ? colors.finish : line;
  const disc = onGold ? colors.surface : colors.finish;
  if (h.level) {
    out.push({ kind: 'path', d: 'M12 9H4c0 9 3 13 10 14M36 9h8c0 9-3 13-10 14', ...at, stroke: inner, width: 3 });
    out.push({ kind: 'path', d: 'M24 32v7M14 43h20', ...at, stroke: inner, width: 5 });
    out.push({ kind: 'path', d: 'M11 4h26v13c0 10-5 16-13 16S11 27 11 17z', ...at, fill: disc, stroke: onGold ? line : undefined, width: onGold ? 3 : undefined });
    out.push({
      kind: 'text', x: x + size / 2, y: y + size * 0.47, color: colors.ink, anchor: 'middle',
      parts: [{ text: h.level, size: size * (h.level.length > 2 ? 0.33 : 0.4), font: fonts.number }],
    });
  } else if (h.number) {
    out.push({ kind: 'circle', x: x + size / 2, y: y + size / 2, r: size * 0.46, fill: line });
    out.push({ kind: 'circle', x: x + size / 2, y: y + size / 2, r: size * 0.41, fill: disc });
    out.push({ kind: 'text', x: x + size / 2, y: y + size * 0.72, color: colors.ink, anchor: 'middle', parts: [{ text: h.number, size: size * 0.65, font: fonts.number }] });
  } else if (h.checks) {
    for (const c of CHECKS) {
      out.push({ kind: 'circle', x: x + c.x * at.scale, y: y + c.y * at.scale, r: 7.6 * at.scale, fill: line });
      out.push({ kind: 'circle', x: x + c.x * at.scale, y: y + c.y * at.scale, r: 6.4 * at.scale, fill: disc });
      out.push({ kind: 'path', d: checkPath(c.x, c.y), ...at, stroke: colors.ink, width: 1.8 });
    }
  } else {
    if (h.color) out.push({ kind: 'circle', x: x + size / 2, y: y + size * 0.65, r: size * 0.35, fill: line });
    out.push({ kind: 'path', d: 'M14 2h20l-6 18h-8z', ...at, fill: line });
    out.push({ kind: 'circle', x: x + size / 2, y: y + size * 0.65, r: size * 0.31, fill: h.color ?? colors.finish });
    out.push({ kind: 'path', d: 'M24 22.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z', ...at, fill: colors.ink });
  }
}

/** Escurece em cima e embaixo, para as letras brancas aparecerem sobre cenas claras. */
const shade = (H: number, strength: number): Shape[] => [
  { kind: 'gradient', y: 0, h: H * 0.32, stops: [{ at: 0, color: colors.ink, opacity: 0.6 }, { at: 1, color: colors.ink, opacity: 0 }] },
  { kind: 'gradient', y: H * 0.35, h: H * 0.65, stops: [{ at: 0, color: colors.ink, opacity: 0 }, { at: 0.55, color: colors.ink, opacity: 0.6 * strength }, { at: 1, color: colors.ink, opacity: 0.8 * strength }] },
];

function background(kind: Background, format: Format, strength: number): Shape[] {
  const { height: H } = FORMATS[format];
  const full = (color: string, opacity = 1): Shape => ({ kind: 'rect', x: 0, y: 0, w: W, h: H, fill: color, opacity });
  const horizon = H * 0.56;
  switch (kind) {
    case 'none': return [];
    case 'photo': return [
      full(colors.ink), { kind: 'photo' }, full(colors.ink, 0.22 * strength), ...shade(H, strength),
    ];
    case 'chegada': {
      // Raias em perspectiva até a linha de chegada.
      const from = H * 0.42;
      const at = (x: number, y: number) => W / 2 + (x * (y - from + 60)) / (H - from + 60);
      const line = H * 0.47;
      // As raias de fora passam das bordas: a pista ocupa o chão todo.
      const edges = [-7500, -5700, -3900, -2100, -300, 1500, 3300, 5100, 6900].map((x) => x / 3);
      return [
        { kind: 'gradient', y: 0, h: from, stops: [{ at: 0, color: '#2F6BFF', opacity: 1 }, { at: 1, color: '#BFD6FF', opacity: 1 }] },
        { kind: 'path', d: `M${at(-9000, from)} ${from}L${at(9000, from)} ${from}L${at(9000, H)} ${H}L${at(-9000, H)} ${H}z`, fill: '#D9583B' },
        ...edges.map((x): Shape => ({ kind: 'path', d: `M${at(x, from) - 1} ${from}h2L${at(x, H) + 9} ${H}h-18z`, fill: colors.surface })),
        { kind: 'path', d: `M${at(-9000, line)} ${line}L${at(9000, line)} ${line}L${at(9000, line + 46)} ${line + 46}L${at(-9000, line + 46)} ${line + 46}z`, fill: colors.finish },
        ...shade(H, strength * 0.7),
      ];
    }
    case 'praia': return [
      { kind: 'gradient', y: 0, h: H * 0.5, stops: [{ at: 0, color: '#2E9BD6', opacity: 1 }, { at: 1, color: '#CBEFF5', opacity: 1 }] },
      { kind: 'circle', x: 250, y: H * 0.36, r: 84, fill: '#FFE28A' },
      { kind: 'rect', x: 0, y: H * 0.5, w: W, h: H * 0.5, fill: '#1583B5' },
      { kind: 'path', d: `M700 ${H * 0.5}C800 ${H * 0.5 - 130} 930 ${H * 0.5 - 150} 1080 ${H * 0.5 - 90}V${H * 0.5}z`, fill: '#1F6E5C' },
      { kind: 'path', d: `M0 ${H * 0.6}C260 ${H * 0.57} 420 ${H * 0.66} 700 ${H * 0.62}S980 ${H * 0.56} 1080 ${H * 0.57}V${H}H0z`, fill: colors.surface },
      { kind: 'path', d: `M0 ${H * 0.62}C260 ${H * 0.59} 420 ${H * 0.68} 700 ${H * 0.64}S980 ${H * 0.58} 1080 ${H * 0.59}V${H}H0z`, fill: '#F0C98A' },
      ...shade(H, strength),
    ];
    case 'parque': {
      const tree = (x: number, y: number, r: number, color: string): Shape[] => [
        { kind: 'rect', x: x - r * 0.12, y, w: r * 0.24, h: r * 1.5, fill: '#5B3F2E' }, { kind: 'circle', x, y, r, fill: color },
      ];
      return [
        { kind: 'gradient', y: 0, h: H * 0.6, stops: [{ at: 0, color: '#4FB4E8', opacity: 1 }, { at: 1, color: '#E4F6E6', opacity: 1 }] },
        { kind: 'path', d: `M0 ${H * 0.47}C250 ${H * 0.38} 430 ${H * 0.44} 620 ${H * 0.48}S960 ${H * 0.4} 1080 ${H * 0.43}V${H}H0z`, fill: '#79C08A' },
        ...tree(150, H * 0.4, 88, '#2F8F57'), ...tree(300, H * 0.44, 60, '#3DA368'), ...tree(930, H * 0.38, 104, '#2F8F57'),
        { kind: 'path', d: `M0 ${H * 0.53}C300 ${H * 0.47} 700 ${H * 0.5} 1080 ${H * 0.51}V${H}H0z`, fill: '#3E9E60' },
        { kind: 'path', d: `M600 ${H * 0.495}C760 ${H * 0.56} 420 ${H * 0.6} 200 ${H}H880C800 ${H * 0.68} 900 ${H * 0.56} 624 ${H * 0.495}z`, fill: '#EAD7B0' },
        ...shade(H, strength),
      ];
    }
    // Raias retas que atravessam a imagem. Em curva, pareceriam o trajeto da corrida.
    case 'pista': return [
      full(colors.track),
      ...[0, 1, 2, 3].map((n): Shape => {
        const x = W * 0.42 + n * 260;
        return { kind: 'path', d: `M${x} ${H}L${x + H * 0.42} 0h130L${x + 130} ${H}z`, fill: colors.trackEmptyOnTrack };
      }),
    ];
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
