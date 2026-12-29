import { FORMATS, type Format, type Shape } from './card';

/** Desenha no navegador as mesmas peças que `RunCard.tsx` desenha no aplicativo. */
export async function drawCard(shapes: Shape[], format: Format, photo: string | null): Promise<Blob> {
  const { width, height } = FORMATS[format];
  const used = new Set(shapes.flatMap((s) => (s.kind === 'text' ? s.parts.map((p) => p.font) : [])));
  const [picture] = await Promise.all([
    photo && shapes.some((s) => s.kind === 'photo') ? loadPicture(photo) : null,
    ...[...used].map((font) => document.fonts.load(`60px ${font}`)),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Sem suporte a desenho');

  for (const s of shapes) {
    c.save();
    switch (s.kind) {
      case 'photo':
        if (picture) {
          // Preenche tudo e corta o que sobra, pelo meio.
          const scale = Math.max(width / picture.naturalWidth, height / picture.naturalHeight);
          const [w, h] = [picture.naturalWidth * scale, picture.naturalHeight * scale];
          c.drawImage(picture, (width - w) / 2, (height - h) / 2, w, h);
        }
        break;
      case 'rect':
        c.globalAlpha = s.opacity ?? 1;
        c.fillStyle = s.fill;
        c.beginPath();
        c.roundRect(s.x, s.y, s.w, s.h, s.r ?? 0);
        c.fill();
        break;
      case 'gradient': {
        const gradient = c.createLinearGradient(0, s.y, 0, s.y + s.h);
        for (const stop of s.stops) gradient.addColorStop(stop.at, stop.color + Math.round(stop.opacity * 255).toString(16).padStart(2, '0'));
        c.fillStyle = gradient;
        c.fillRect(0, s.y, width, s.h);
        break;
      }
      case 'circle':
        c.fillStyle = s.fill;
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        c.fill();
        break;
      case 'path': {
        const path = new Path2D(s.d);
        c.translate(s.x ?? 0, s.y ?? 0);
        c.scale(s.scale ?? 1, s.scale ?? 1);
        if (s.clip) c.clip(new Path2D(s.clip));
        if (s.fill) {
          c.fillStyle = s.fill;
          c.fill(path);
        }
        if (s.stroke) {
          c.strokeStyle = s.stroke;
          c.lineWidth = s.width ?? 1;
          c.lineCap = s.round ? 'round' : 'butt';
          c.lineJoin = s.round ? 'round' : 'miter';
          c.stroke(path);
        }
        break;
      }
      case 'text': {
        c.fillStyle = s.color;
        const widths = s.parts.map((p) => {
          c.font = `${p.size}px ${p.font}`;
          return (p.dx ?? 0) + c.measureText(p.text).width;
        });
        const total = widths.reduce((a, b) => a + b, 0);
        let x = s.x - (s.anchor === 'middle' ? total / 2 : s.anchor === 'end' ? total : 0);
        s.parts.forEach((p, i) => {
          c.font = `${p.size}px ${p.font}`;
          c.fillText(p.text, x + (p.dx ?? 0), s.y);
          x += widths[i];
        });
      }
    }
    c.restore();
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Imagem não criada'))), 'image/png'));
}

function loadPicture(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = () => reject(new Error('Foto não lida'));
    picture.src = url;
  });
}

const FILE = 'corre-ai.png';

/** O texto vai como legenda nos aplicativos que aceitam. Sem lista de aplicativos, a imagem é baixada e o texto, copiado. */
export async function shareImage(image: Blob, text: string): Promise<'shared' | 'downloaded'> {
  const files = [new File([image], FILE, { type: 'image/png' })];
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files, text })) {
    try {
      await navigator.share({ files, text });
    } catch (e) {
      // Fechar a lista de aplicativos não é erro.
      if (!(e instanceof DOMException && e.name === 'AbortError')) throw e;
    }
    return 'shared';
  }
  downloadImage(image);
  await navigator.clipboard.writeText(text).catch(() => undefined);
  return 'downloaded';
}

export function downloadImage(image: Blob): void {
  const url = URL.createObjectURL(image);
  const a = document.createElement('a');
  a.href = url;
  a.download = FILE;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
