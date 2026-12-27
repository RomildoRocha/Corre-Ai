import makeQr from 'qrcode-generator';

/** O QR code como desenho, em uma grade de `size` por `size`. */
export function qrPath(text: string): { d: string; size: number } {
  const qr = makeQr(0, 'M');
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < size; y++) {
    // Uma faixa por sequência, para não aparecerem riscos entre os quadrados.
    for (let x = 0; x < size; x++) {
      let w = 0;
      while (x + w < size && qr.isDark(y, x + w)) w++;
      if (w > 0) d += `M${x} ${y}h${w}v1h-${w}z`;
      x += w;
    }
  }
  return { d, size };
}
