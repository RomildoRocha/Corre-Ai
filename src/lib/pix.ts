/** O Pix como QR code e "copia e cola", no formato do manual do Banco Central (BR Code estático). */

const field = (id: string, value: string) => `${id}${String(value.length).padStart(2, '0')}${value}`;

/** Os bancos esperam só letras simples no nome e na cidade. */
const plain = (text: string, max: number) =>
  text.normalize('NFD').replace(/[^A-Za-z0-9 .-]/g, '').replace(/\s+/g, ' ').trim().slice(0, max).trim();

/** CRC-16/CCITT-FALSE, a conferência no fim do código. */
function crc(text: string): string {
  let value = 0xffff;
  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) value = value & 0x8000 ? ((value << 1) ^ 0x1021) & 0xffff : (value << 1) & 0xffff;
  }
  return value.toString(16).toUpperCase().padStart(4, '0');
}

const GUI = field('00', 'br.gov.bcb.pix');
/** O conjunto da chave com a mensagem não pode passar disto. */
const MAX_ACCOUNT = 99;

type Payment = { key: string; name: string; city: string; /** Null deixa a pessoa escolher no banco. */ cents: number | null; message?: string };

export function pixCode({ key, name, city, cents, message = '' }: Payment): string {
  const account = GUI + field('01', key);
  const room = MAX_ACCOUNT - account.length - 4;
  const note = message.slice(0, Math.max(room, 0));
  const text = [
    field('00', '01'),
    field('26', account + (note === '' ? '' : field('02', note))),
    field('52', '0000'),
    field('53', '986'),
    cents === null ? '' : field('54', (cents / 100).toFixed(2)),
    field('58', 'BR'),
    field('59', plain(name, 25)),
    field('60', plain(city, 15)),
    field('62', field('05', '***')),
    '6304',
  ].join('');
  return text + crc(text);
}

/**
 * A chave como o banco registra, ou null se não serve. CPF fica de fora de propósito:
 * a página é pública e mostraria o documento para qualquer pessoa.
 */
export function pixKey(text: string): string | null {
  const key = text.trim();
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key)) return key.toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key) && key.length <= 77) return key.toLowerCase();
  const digits = key.replace(/[\s().-]/g, '');
  if (/^\+55\d{10,11}$/.test(digits)) return digits;
  const company = key.replace(/[\s./-]/g, '');
  return /^\d{14}$/.test(company) ? company : null;
}
