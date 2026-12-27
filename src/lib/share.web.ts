import { colors, fonts } from '../theme';
import { formatDuration, formatFullDate, formatKm, formatPace } from './format';
import { projectTrack } from './geo';
import type { Run, TrackPoint } from './types';

export const siteUrl = () => window.location.origin;

export async function shareText(text: string): Promise<'shared' | 'copied'> {
  if (typeof navigator.share === 'function') {
    await navigator.share({ text });
    return 'shared';
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}

export const canMakeImage = true;

const W = 1080;
const H = 1350;
const MARGIN = 84;
const DRAWING = { top: 150, height: 560 };

/** Cartão no formato do Instagram (4:5). O trajeto só entra se for passado. */
export async function drawRun(run: Run, segments: TrackPoint[][] | null): Promise<Blob> {
  await Promise.all([document.fonts.load(`100px ${fonts.number}`), document.fonts.load(`40px ${fonts.bodyMedium}`)]);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Sem suporte a desenho');
  c.fillStyle = colors.track;
  c.fillRect(0, 0, W, H);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  const lines = segments ? projectTrack(segments, W, DRAWING.height, MARGIN) : [];
  const first = lines[0]?.[0];
  const last = lines.at(-1)?.at(-1);
  if (first && last) {
    c.strokeStyle = colors.surface;
    c.lineWidth = 12;
    for (const line of lines) {
      c.beginPath();
      line.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y + DRAWING.top) : c.lineTo(p.x, p.y + DRAWING.top)));
      c.stroke();
    }
    for (const [p, color] of [[first, colors.surface], [last, colors.finish]] as const) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(p.x, p.y + DRAWING.top, 20, 0, Math.PI * 2);
      c.fill();
    }
  } else {
    drawOval(c);
  }

  const text = (value: string, x: number, y: number, size: number, font: string, color: string = colors.surface) => {
    c.font = `${size}px ${font}`;
    c.fillStyle = color;
    c.fillText(value, x, y);
    return c.measureText(value).width;
  };
  text('Corre Aí', MARGIN, 120, 64, fonts.number);
  const width = text(formatKm(run.distanceM), MARGIN - 6, 985, 290, fonts.number);
  text('km', MARGIN + width + 14, 985, 96, fonts.number);
  const stats = [
    ['Tempo', formatDuration(run.durationS)],
    ['Ritmo médio', `${formatPace(run.distanceM, run.durationS)}/km`],
  ];
  stats.forEach(([label, value], i) => {
    const x = MARGIN + i * 440;
    text(label, x, 1080, 38, fonts.bodyMedium, colors.trackEmpty);
    text(value, x, 1165, 88, fonts.number);
  });
  text(formatFullDate(run.startedAt), MARGIN, 1275, 38, fonts.bodyMedium, colors.trackEmpty);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Imagem não criada'))), 'image/png'));
}

/** A pista do app, com a linha de chegada. */
function drawOval(c: CanvasRenderingContext2D): void {
  const lane = 34;
  c.strokeStyle = colors.surface;
  c.lineWidth = 6;
  for (let i = 0; i < 5; i++) {
    const inset = i * lane;
    const height = DRAWING.height - 40 - 2 * inset;
    c.beginPath();
    c.roundRect(MARGIN + inset, DRAWING.top + 30 + inset, W - 2 * (MARGIN + inset), height, height / 2);
    c.stroke();
  }
  c.fillStyle = colors.finish;
  const bottom = DRAWING.top + DRAWING.height - 10;
  c.fillRect(W * 0.66, bottom - 4 * lane - 3, 16, 4 * lane + 6);
}

const FILE = 'corre-ai.png';

export async function shareImage(image: Blob): Promise<void> {
  const files = [new File([image], FILE, { type: 'image/png' })];
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files })) {
    try {
      await navigator.share({ files });
    } catch (e) {
      // Fechar a lista de aplicativos não é erro.
      if (!(e instanceof DOMException && e.name === 'AbortError')) throw e;
    }
  } else {
    downloadImage(image);
  }
}

export function downloadImage(image: Blob): void {
  const url = URL.createObjectURL(image);
  const a = document.createElement('a');
  a.href = url;
  a.download = FILE;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
