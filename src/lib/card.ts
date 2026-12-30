import { colors, fonts } from '../theme';
import type { Achievement } from './achievements';
import { medalArt, trophyArt, type Stage } from './art';
import type { Prize } from './celebrate';
import type { Relief } from './climb';
import { formatDuration, formatFullDate, formatKm, formatPace } from './format';
import { projectTrack } from './geo';
import { personalRecords } from './insights';
import { checkPath, CHECKS, CLIMB, CROWN, CUP, FINISH, FINISH_WIDTH, LANE_WIDTH, LANES, MARK_SIZE } from './mark';
import { qrPath } from './qr';
import type { Recap } from './recap';
import type { Run, TrackPoint } from './types';

/** O que a imagem tem, peça por peça. O aplicativo desenha com SVG e o site com canvas. */
export type Shape =
  | { kind: 'photo' }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; fill: string; opacity?: number; r?: number }
  /** Degradê de cima para baixo. */
  | { kind: 'gradient'; y: number; h: number; stops: { at: number; color: string; opacity: number }[] }
  | { kind: 'path'; d: string; x?: number; y?: number; scale?: number; fill?: string; stroke?: string; width?: number; round?: boolean; /** Só aparece dentro deste contorno. */ clip?: string }
  | { kind: 'circle'; x: number; y: number; r: number; fill: string }
  | { kind: 'text'; x: number; y: number; color: string; anchor?: 'start' | 'middle' | 'end'; parts: { text: string; size: number; font: string; dx?: number }[] };

export type Format = 'feed' | 'story';
export type Background = 'photo' | 'pista' | 'chegada' | 'amanhecer' | 'praia' | 'parque' | 'noite' | 'ouro' | 'montanha' | 'estadio' | 'none';
export type Layout =
  | 'grande' | 'topo' | 'centro' | 'lateral' | 'blocos' | 'faixa' | 'placar' | 'moldura' | 'discreto' | 'destaque'
  | 'trajeto' | 'canto' | 'contorno' | 'ficha' | 'peito';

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
  { value: 'contorno', label: 'Trajeto ao fundo' }, { value: 'ficha', label: 'Ficha com trajeto' }, { value: 'peito', label: 'Número de peito' },
];
/** Só para quem é da Elite. */
export const ELITE_LAYOUTS: Layout[] = ['peito'];
export const ELITE_BACKGROUNDS: Background[] = ['ouro', 'montanha', 'estadio'];
/** Modelos que mostram o desenho do trajeto. */
export const WITH_ROUTE: Layout[] = ['trajeto', 'canto', 'contorno', 'ficha'];
/** Modelos com as letras sobre o meio da cena, que é a parte mais clara. */
const OVER_SCENE: Layout[] = ['centro', 'destaque', 'trajeto', 'topo', 'lateral', 'contorno'];
/** Modelos com os números em um quadro próprio: a foto não precisa escurecer tanto. */
const ON_PANEL: Layout[] = ['faixa', 'placar', 'moldura', 'ficha', 'peito'];

export type Highlight = {
  id: string; title: string; detail: string;
  /** A família e o nível do troféu. */
  trophy?: { id: string; step: number };
  /** No lugar do troféu, um disco com este número. */
  number?: string;
  medal?: { id: string; step: number };
  /** Os três certos das missões da semana. */
  checks?: boolean;
  /** Um desenho sobre um disco: a coroa da Elite, a taça da liga ou a seta de quem subiu. */
  emblem?: string;
};

/** O que esta corrida tem de especial: troféus novos e recordes que ainda são dela. */
export function highlights(run: Run, runs: Run[], trophies: Achievement[]): Highlight[] {
  const records = runs.length < 2 ? [] : personalRecords(runs).filter((r) => r.run.id === run.id);
  return [
    ...trophies.map((t) => ({ id: t.id, title: t.label, detail: t.short, trophy: { id: t.family, step: t.step } })),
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
  /** Os metros de subida e de descida, quando o GPS mediu a altitude. */
  relief?: Relief | null;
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
  const relief = o.relief ?? null;
  const km = formatKm(run.distanceM);
  const pace = `${formatPace(run.distanceM, run.durationS)}/km`;
  const date = formatFullDate(run.startedAt) + (run.source === 'manual' ? ', corrida manual' : '');
  const out: Shape[] = background(o.background, o.format, ON_PANEL.includes(o.layout) ? 0.45 : 1);
  const scene = !['pista', 'ouro', 'none'].includes(o.background);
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
  const numbers = [['Tempo', formatDuration(run.durationS)], ['Ritmo médio', pace], ...(relief ? [[relief.label, relief.text]] : [])];
  const fit = (value: string, size: number, room: number) => Math.min(size, room / widthOf(value));
  const stats = (y: number) => numbers.forEach(([name, value], i) => {
    const x = MARGIN + (relief ? [0, 275, 612][i] : i * 440);
    label(name, x, y - 85);
    text(value, x, y, relief ? fit(value, 88, 300) : 88);
  });
  /** Nos modelos sem lugar para mais um número grande, o relevo fica na linha da data. */
  const beside = (x: number, y: number, color = soft) => { if (relief) label(relief.label.includes(' ') ? relief.text : `${relief.label}: ${relief.text}`, x, y, undefined, color); };
  const badgeWidth = (h: Highlight) => 124 + Math.max(widthOf(h.title) * 60, h.detail.length * 21);
  /**
   * O ícone e, ao lado, o título e o detalhe, sobre um fundo escuro translúcido. O `y` é a base do ícone.
   * Sem fundo na imagem, só as informações.
   */
  const badge = (h: Highlight, x: number, y: number) => {
    if (o.background !== 'none') out.push({ kind: 'rect', x: x - 16, y: y - 112, w: badgeWidth(h) + 48, h: 128, r: 20, fill: colors.ink, opacity: 0.65 });
    drawAward(out, h, x - 4, y - 106, 116, main);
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
    numbers.forEach(([name, value], i) => {
      const x = relief ? W / 2 + (i - 1) * 320 : W / 2 - 210 + i * 420;
      label(name, x, middle + 100, 'middle');
      text(value, x, middle + 190, relief ? fit(value, 92, 290) : 92, { anchor: 'middle' });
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
      if (relief) {
        label(relief.label, 620, bottom - 380);
        text(relief.text, 620, bottom - 265, fit(relief.text, 130, RIGHT - 620));
      }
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
      if (relief) {
        label(relief.label, 400, y + 297, undefined, colors.inkSoft);
        text(relief.text, 400, y + 385, fit(relief.text, 88, 280), { color: colors.ink });
      }
      out.push({ kind: 'rect', x: 0, y: y + 410, w: 580, h: 160, fill: colors.finish });
      label('Ritmo médio', MARGIN, y + 457, undefined, colors.ink);
      text(pace, MARGIN, y + 545, 88, { color: colors.ink });
      label(date, MARGIN, bottom);
      break;
    }
    case 'placar': {
      const more = relief ? 140 : 0;
      const y = panel(390 + more);
      if (highlight) badge(highlight, 60, y - 40);
      label('Distância', 94, y + 72, undefined, colors.inkSoft);
      distance(88, y + 290 + more / 2, 250, 400, undefined, colors.ink);
      out.push({ kind: 'rect', x: 610, y: y + 44, w: 3, h: 250 + more, fill: colors.line });
      onPanel('Tempo', formatDuration(run.durationS), 660, y + 150, 92);
      onPanel('Ritmo médio', pace, 660, y + 290, 92);
      if (relief) {
        label(relief.label, 660, y + 338, undefined, colors.inkSoft);
        text(relief.text, 660, y + 430, fit(relief.text, 92, 330), { color: colors.ink });
      }
      label(date, 94, y + 354 + more, undefined, colors.inkSoft);
      break;
    }
    case 'ficha': {
      const more = relief ? 145 : 0;
      const y = panel(480 + more);
      if (highlight) badge(highlight, 60, y - 40);
      route(94, y + 44, 380, 330 + more, 10, colors.track);
      distance(536, y + 175, 170, 400, undefined, colors.ink);
      onPanel('Tempo', formatDuration(run.durationS), 540, y + 362, 76);
      onPanel('Ritmo médio', pace, 770, y + 362, 76);
      if (relief) {
        label(relief.label, 540, y + 430, undefined, colors.inkSoft);
        text(relief.text, 540, y + 506, fit(relief.text, 76, 450), { color: colors.ink });
      }
      label(date, 94, y + 440 + more, undefined, colors.inkSoft);
      break;
    }
    case 'peito': {
      // O número que o corredor prende na camiseta, com os quatro furos dos alfinetes.
      const y = panel(relief ? 625 : 560);
      if (highlight) badge(highlight, 60, y - 40);
      out.push({ kind: 'path', d: `M44 ${y + 118}V${y + 36}a36 36 0 0 1 36-36H1000a36 36 0 0 1 36 36V${y + 118}z`, fill: colors.finish });
      for (const [x, at] of [[94, y + 50], [W - 94, y + 50], [94, bottom - 50], [W - 94, bottom - 50]]) out.push({ kind: 'circle', x, y: at, r: 15, fill: colors.ink });
      text('Elite', W / 2, y + 82, 66, { color: colors.ink, anchor: 'middle' });
      distance(W / 2, y + 355, 270, 720, 'middle', colors.ink);
      [['Tempo', formatDuration(run.durationS)], ['Ritmo médio', pace]].forEach(([name, value], i) => text(`${name}: ${value}`, W / 2 - 200 + i * 400, y + 445, 52, { color: colors.ink, anchor: 'middle' }));
      if (relief) text(`${relief.label}: ${relief.text}`, W / 2, y + 515, 52, { color: colors.ink, anchor: 'middle' });
      label(date, W / 2, bottom - 38, 'middle', colors.inkSoft);
      break;
    }
    case 'moldura':
      if (highlight) badge(highlight, MARGIN, bottom - 290);
      distance(MARGIN - 4, bottom - 75, 170, 370, undefined, colors.ink);
      onPanel('Tempo', formatDuration(run.durationS), 540, bottom - 75, 76);
      onPanel('Ritmo médio', pace, 770, bottom - 75, 76);
      beside(770, bottom, colors.inkSoft);
      label(date, MARGIN, bottom, undefined, colors.inkSoft);
      break;
    case 'discreto':
      if (highlight) badge(highlight, MARGIN, bottom - 220);
      out.push({ kind: 'rect', x: MARGIN, y: bottom - 180, w: 96, h: 12, fill: colors.finish });
      [`${km} km`, formatDuration(run.durationS), pace].forEach((value, i) => text(value, [MARGIN, 440, 740][i], bottom - 70, 88));
      beside(740, bottom);
      label(date, MARGIN, bottom);
      break;
    case 'destaque': {
      const y = bottom - 90;
      if (highlight) {
        const middle = (top + y) / 2 + (o.invite ? 60 : 0);
        drawAward(out, highlight, W / 2 - 225, middle - 420, 450, main);
        text(highlight.title, W / 2, middle + 165, Math.min(140, 900 / widthOf(highlight.title)), { anchor: 'middle' });
        text(highlight.detail, W / 2, middle + 235, 52, { font: fonts.bodyMedium, color: soft, anchor: 'middle' });
      }
      [['Distância', `${km} km`], ['Tempo', formatDuration(run.durationS)], ['Ritmo médio', pace]].forEach(([name, value], i) => {
        label(name, 224 + i * 316, y - 85, 'middle');
        text(value, 224 + i * 316, y, 80, { anchor: 'middle' });
      });
      if (relief) label(`${relief.label}: ${relief.text}`, W / 2, y - 165, 'middle');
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
      beside(740, y + 250, colors.trackEmpty);
    }
  }
  return out;
}

/** A retrospectiva de um mês ou de um ano. */
export function buildRecapCard(recap: Recap, format: Format, kind: Background): Shape[] {
  const { height: H, top, bottom } = FORMATS[format];
  const main = colors.surface;
  const out: Shape[] = background(kind, format, 1);
  if (kind !== 'pista' && kind !== 'ouro') out.push({ kind: 'rect', x: 0, y: 0, w: W, h: H, fill: colors.ink, opacity: 0.5 });
  // A raia dourada passaria por trás dos números de baixo.
  if (kind === 'ouro') out.push({ kind: 'gradient', y: H * 0.45, h: H * 0.55, stops: [{ at: 0, color: colors.ink, opacity: 0 }, { at: 0.35, color: colors.ink, opacity: 0.8 }, { at: 1, color: colors.ink, opacity: 0.9 }] });
  const text = (value: string, x: number, y: number, size: number, more: { font?: string; anchor?: 'middle'; color?: string } = {}) =>
    out.push({ kind: 'text', x, y, color: more.color ?? main, anchor: more.anchor, parts: [{ text: value, size, font: more.font ?? fonts.number }] });
  mark(out, MARGIN, top - 20, 70, main);
  text('Corre Aí', MARGIN + 88, top + 36, 64);
  // No story sobra altura, e o miolo desce para o meio dela.
  const down = Math.max(0, (bottom - top - 1182) / 2);
  text(`Minha retrospectiva ${recap.kind === 'mes' ? 'do mês' : 'do ano'}`, MARGIN, top + 170 + down / 2, 46, { font: fonts.bodyMedium });
  text(recap.title, MARGIN, top + 262 + down / 2, Math.min(104, 900 / widthOf(recap.title)));
  const km = formatKm(recap.distanceM, recap.distanceM >= 100_000 ? 0 : 1);
  const size = Math.min(270, 760 / widthOf(km));
  out.push({ kind: 'text', x: MARGIN - 6, y: top + 500 + down, color: colors.finish, parts: [{ text: km, size, font: fonts.number }, { text: 'km', size: size * 0.34, font: fonts.number, dx: size * 0.07 }] });

  const floor = top + 775 + down;
  const highest = Math.max(...recap.bars.map((b) => b.distanceM));
  const slot = (RIGHT - MARGIN) / recap.bars.length;
  recap.bars.forEach(({ label, distanceM }, i) => {
    const h = distanceM > 0 ? Math.max(10, (distanceM / highest) * 190) : 4;
    const w = slot - (recap.kind === 'mes' ? 28 : 18);
    out.push({ kind: 'rect', x: MARGIN + i * slot, y: floor - h, w, h, r: Math.min(8, h / 2), fill: distanceM === highest ? colors.finish : colors.surface, opacity: distanceM === highest ? 1 : 0.75 });
    text(label, MARGIN + i * slot + w / 2, floor + 44, 34, { font: fonts.bodyMedium, anchor: 'middle' });
  });

  const { longest, fastest } = recap;
  const facts = [
    ['Corridas', String(recap.runs)], ['Tempo', formatDuration(recap.durationS)], ['Dias ativos', String(recap.days)],
    ['Mais longa', `${formatKm(longest.distanceM, 1)} km`], ['Melhor ritmo', fastest ? `${formatPace(fastest.distanceM, fastest.durationS)}/km` : '–'], ['Dia preferido', recap.weekday],
  ];
  facts.forEach(([name, value], i) => {
    const x = MARGIN + (i % 3) * 316;
    const y = bottom - (i < 3 ? 160 : 0);
    text(name, x, y - 76, 36, { font: fonts.bodyMedium });
    text(value, x, y, Math.min(78, 290 / widthOf(value)));
  });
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
    out.push({ kind: 'path', d: `M${W / 2} ${middle - 150}L${edge(a - 0.11)}L${edge(a + 0.11)}z`, fill: gold ? '#FFD755' : prize.size === 'grande' ? colors.rayNight : colors.ray });
  }
  mark(out, MARGIN, top - 20, 70, line);
  out.push({ kind: 'text', x: MARGIN + 88, y: top + 36, color: line, parts: [{ text: 'Corre Aí', size: 64, font: fonts.number }] });
  const label = prize.steps[prize.step - 1];
  const award: Partial<Highlight> = prize.kind === 'trofeu' ? { trophy: prize } : prize.kind === 'nivel' ? { number: label } : prize.kind === 'missoes' ? { checks: true } : prize.kind === 'elite' ? { emblem: CROWN } : prize.kind === 'liga' ? { emblem: prize.id === 'campeao' ? CUP : CLIMB } : { medal: prize };
  // Ouro sobre o amarelo não aparece: no maior nível, a peça vem diante de um disco escuro.
  const piece = prize.kind === 'trofeu' || prize.kind === 'medalha';
  if (gold && piece) out.push({ kind: 'circle', x: W / 2, y: middle - 205, r: 285, fill: colors.ink });
  const size = piece ? 480 : 460;
  drawAward(out, { id: prize.id, title: prize.name, detail: prize.why, ...award }, W / 2 - size / 2, middle - (piece ? 445 : 400), size, line, gold, gold || prize.size === 'grande' ? 'ink' : 'track');
  // A frase da medalha tem duas partes.
  const lines = ['medalha', 'elite', 'liga'].includes(prize.kind) ? prize.why.split(/(?<=\.) /) : [prize.why];
  out.push({ kind: 'text', x: W / 2, y: middle + 240, color: line, anchor: 'middle', parts: [{ text: prize.name, size: Math.min(160, 900 / widthOf(prize.name)), font: fonts.number }] });
  lines.forEach((text, i) => out.push({ kind: 'text', x: W / 2, y: middle + 330 + i * 64, color: line, anchor: 'middle', parts: [{ text, size: 48, font: fonts.bodyMedium }] }));
  return out;
}

export type TableRow = { place: number; name: string; points: number; distanceM: number; elite: boolean };

/** A tabela de uma liga, para mostrar fora do app. */
export function buildTableCard(o: { title: string; detail: string; rows: TableRow[]; format: Format }): Shape[] {
  const { height: H, top, bottom } = FORMATS[o.format];
  const out = background('pista', o.format, 1);
  const text = (value: string, x: number, y: number, size: number, color: string, anchor?: 'middle' | 'end', font = fonts.number) =>
    out.push({ kind: 'text', x, y, color, anchor, parts: [{ text: value, size, font }] });
  out.push({ kind: 'rect', x: 0, y: 0, w: W, h: H, fill: colors.ink, opacity: 0.35 });
  mark(out, MARGIN, top - 10, 60, colors.surface);
  text('Corre Aí', MARGIN + 76, top + 38, 54, colors.surface);
  text(o.title, MARGIN, top + 170, Math.min(104, (RIGHT - MARGIN) / widthOf(o.title)), colors.surface);
  text(o.detail, MARGIN, top + 232, 38, colors.trackEmpty, undefined, fonts.bodyMedium);
  const from = top + 270;
  const step = Math.min(104, (bottom - from) / o.rows.length);
  o.rows.forEach((r, i) => {
    const y = from + i * step;
    const base = y + step / 2 + 10;
    const color = r.elite ? colors.surface : colors.ink;
    out.push({ kind: 'rect', x: MARGIN - 24, y, w: RIGHT - MARGIN + 48, h: step - 10, r: 18, fill: r.elite ? colors.ink : colors.surface });
    text(`${r.place}`, MARGIN + 30, base, 50, color, 'middle');
    const room = 480;
    const size = Math.min(46, room / widthOf(r.name));
    text(r.name, MARGIN + 90, base, size, color);
    if (r.elite) out.push({ kind: 'path', d: CROWN, x: MARGIN + 100 + widthOf(r.name) * size, y: base - 46, scale: 1.2, fill: colors.finish });
    text(`${formatKm(r.distanceM, 1)} km`, MARGIN + 720, base, 38, color, 'end', fonts.bodyMedium);
    text(`${r.points} ${r.points === 1 ? 'pt' : 'pts'}`, RIGHT, base, 50, color, 'end');
  });
  return out;
}

/** Largura aproximada na Barlow Condensed, em relação ao tamanho da letra. Só para não passar da margem. */
const widthOf = (text: string): number => [...text].reduce((sum, c) => sum + (/[,.: iljI]/.test(c) ? 0.25 : 0.47), 0);

function mark(out: Shape[], x: number, y: number, size: number, color: string): void {
  const at = { x, y, scale: size / MARK_SIZE };
  for (const d of LANES) out.push({ kind: 'path', d, ...at, stroke: color, width: LANE_WIDTH });
  out.push({ kind: 'path', d: FINISH, ...at, stroke: colors.finish, width: FINISH_WIDTH });
}

/** A escultura ou a medalha da conquista; recordes levam a medalha da estrela. */
function drawAward(out: Shape[], h: Highlight, x: number, y: number, size: number, line: string, onGold = false, stage: Stage = line === colors.ink ? 'light' : 'ink'): void {
  const at = { x, y, scale: size / 48 };
  const disc = onGold ? colors.surface : colors.finish;
  if (h.trophy) {
    out.push(...trophyArt(h.trophy.id, h.trophy.step, { x, y, size }, stage));
  } else if (h.number) {
    out.push({ kind: 'circle', x: x + size / 2, y: y + size / 2, r: size * 0.46, fill: line });
    out.push({ kind: 'circle', x: x + size / 2, y: y + size / 2, r: size * 0.41, fill: disc });
    out.push({ kind: 'text', x: x + size / 2, y: y + size * 0.72, color: colors.ink, anchor: 'middle', parts: [{ text: h.number, size: size * 0.65, font: fonts.number }] });
  } else if (h.emblem) {
    const night = line === colors.surface && !onGold;
    out.push({ kind: 'circle', x: x + size / 2, y: y + size / 2, r: size * 0.48, fill: night ? colors.finish : colors.ink });
    out.push({ kind: 'path', d: h.emblem, ...at, fill: night ? colors.ink : colors.finish });
  } else if (h.checks) {
    for (const c of CHECKS) {
      out.push({ kind: 'circle', x: x + c.x * at.scale, y: y + c.y * at.scale, r: 7.6 * at.scale, fill: line });
      out.push({ kind: 'circle', x: x + c.x * at.scale, y: y + c.y * at.scale, r: 6.4 * at.scale, fill: disc });
      out.push({ kind: 'path', d: checkPath(c.x, c.y), ...at, stroke: colors.ink, width: 1.8 });
    }
  } else {
    out.push(...medalArt(h.medal?.id ?? 'recorde', h.medal?.step ?? 3, { x, y, size }, stage));
  }
}

/** Escurece em cima e embaixo, para as letras brancas aparecerem sobre cenas claras. */
const shade = (H: number, strength: number): Shape[] => [
  { kind: 'gradient', y: 0, h: H * 0.32, stops: [{ at: 0, color: colors.ink, opacity: 0.6 }, { at: 1, color: colors.ink, opacity: 0 }] },
  { kind: 'gradient', y: H * 0.35, h: H * 0.65, stops: [{ at: 0, color: colors.ink, opacity: 0 }, { at: 0.55, color: colors.ink, opacity: 0.6 * strength }, { at: 1, color: colors.ink, opacity: 0.8 * strength }] },
];

/** Só a cena, para a amostra de escolher o fundo. */
export const backgroundOf = (kind: Background, format: Format): Shape[] => background(kind, format, 0);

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
    case 'ouro': return [
      full(colors.ink),
      ...[0, 1, 2, 3].map((n): Shape => {
        const x = W * 0.42 + n * 260;
        return { kind: 'path', d: `M${x} ${H}L${x + H * 0.42} 0h${n === 0 ? 130 : 40}L${x + (n === 0 ? 130 : 40)} ${H}z`, fill: n === 0 ? '#B98500' : '#3A3A4A' };
      }),
    ];
    case 'montanha': {
      /** A neve desce pelas duas encostas e termina em pontas. */
      const snow = ([x, y]: number[], [lx, ly]: number[], [rx, ry]: number[]): Shape => {
        const p = (dx: number, dy: number) => `${(x + dx * 300).toFixed(0)} ${(H * (y + dy)).toFixed(0)}`;
        return { kind: 'path', d: `M${p(0, 0)}L${p(lx, ly)}L${p(lx * 0.55, ly * 0.8)}L${p(lx * 0.2, ly * 1.15)}L${p(rx * 0.25, ry * 0.75)}L${p(rx * 0.6, ry * 1.2)}L${p(rx, ry)}z`, fill: '#F4F1FA' };
      };
      return [
      { kind: 'gradient', y: 0, h: H * 0.7, stops: [{ at: 0, color: '#27407F', opacity: 1 }, { at: 0.55, color: '#8E7BB8', opacity: 1 }, { at: 1, color: '#F7C9A3', opacity: 1 }] },
      { kind: 'circle', x: 320, y: H * 0.36, r: 74, fill: '#FFE3A8' },
      { kind: 'path', d: `M-40 ${H * 0.62}L250 ${H * 0.38}L430 ${H * 0.52}L720 ${H * 0.24}L1120 ${H * 0.6}V${H}H-40z`, fill: '#5B5F9E' },
      snow([720, 0.24], [-0.38, 0.105], [0.3, 0.083]), snow([250, 0.38], [-0.24, 0.05], [0.2, 0.058]),
      { kind: 'path', d: `M0 ${H * 0.62}C240 ${H * 0.5} 420 ${H * 0.6} 640 ${H * 0.56}S960 ${H * 0.5} 1080 ${H * 0.54}V${H}H0z`, fill: '#2E4A6B' },
      { kind: 'path', d: `M0 ${H * 0.7}C300 ${H * 0.6} 700 ${H * 0.68} 1080 ${H * 0.62}V${H}H0z`, fill: '#1B3350' },
      ...shade(H, strength * 0.8),
      ];
    }
    case 'estadio': {
      const ground = H * 0.52;
      const lamps = [150, 930].flatMap((x) => [
        { kind: 'rect' as const, x: x - 7, y: H * 0.22, w: 14, h: ground - H * 0.22, fill: '#3B4C8F' },
        { kind: 'rect' as const, x: x - 90, y: H * 0.17, w: 180, h: 86, r: 10, fill: '#22326F' },
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ kind: 'circle' as const, x: x - 63 + (i % 4) * 42, y: H * 0.17 + 24 + Math.floor(i / 4) * 38, r: 14, fill: '#FFF4C9' })),
      ]);
      // A luz de cada poste, abrindo até o chão.
      const beams = [[150, 1], [930, -1]].map(([x, side]): Shape => ({ kind: 'path', d: `M${x - 80} ${H * 0.2}L${x + 80} ${H * 0.2}L${x + side * 760 + 180} ${ground}L${x - side * 60 - 120} ${ground}z`, fill: '#1B2F7A' }));
      return [
        { kind: 'gradient', y: 0, h: H, stops: [{ at: 0, color: '#050B26', opacity: 1 }, { at: 0.6, color: '#15245F', opacity: 1 }] },
        ...beams, ...lamps,
        { kind: 'path', d: `M0 ${ground - 90}C300 ${ground - 150} 780 ${ground - 150} 1080 ${ground - 90}V${ground + 10}H0z`, fill: '#0C1846' },
        ...Array.from({ length: 54 }, (_, i): Shape => ({ kind: 'circle', x: 20 + i * 19.8, y: ground - 66 - 34 * Math.sin((i / 53) * Math.PI) + (i % 3) * 20, r: 6, fill: ['#8FB0FF', '#FFC400', '#C9DAFF', '#4C66C4'][i % 4] })),
        { kind: 'rect', x: 0, y: ground, w: W, h: H - ground, fill: '#A8402B' },
        ...[0, 1, 2, 3, 4, 5].map((n): Shape => ({ kind: 'rect', x: 0, y: ground + 14 + n * n * 11 + n * 26, w: W, h: 4 + n * 1.6, fill: colors.surface, opacity: 0.85 })),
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
