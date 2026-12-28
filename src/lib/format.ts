const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const pad = (n: number) => String(n).padStart(2, '0');

export function formatKm(meters: number, decimals = 2): string {
  return (meters / 1000).toFixed(decimals).replace('.', ',');
}

/** Sem zeros sobrando: 20 km, 7,5 km. */
export function formatKmShort(meters: number): string {
  return String(Math.round(meters / 100) / 10).replace('.', ',');
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

export function formatPace(distanceM: number, durationS: number): string {
  if (distanceM < 50 || durationS <= 0) return '–:––';
  return formatDuration(Math.round(durationS / (distanceM / 1000)));
}

export function formatDay(iso: string): string {
  const d = new Date(iso);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

/** Hoje, ontem ou o dia, com a hora. */
export function formatWhen(iso: string, now: Date): string {
  const d = new Date(iso);
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const ago = (day(now) - day(d)) / 86_400_000;
  return `${ago === 0 ? 'Hoje' : ago === 1 ? 'Ontem' : formatDay(iso)}, ${time}`;
}

/** O fim é o instante em que o período acaba, então o último dia é o anterior. */
export function formatPeriod(startsAt: string, endsAt: string): string {
  const last = formatDay(new Date(Date.parse(endsAt) - 1).toISOString());
  const first = formatDay(startsAt);
  return first === last ? `Vale para ${first}` : `De ${first} a ${last}`;
}

export function formatFullDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
}

export const formatTime = (hour: number, minute: number): string => `${pad(hour)}:${pad(minute)}`;

/** Aceita 18:30, 18h30, 1830, 7h e 7. */
export function parseTime(text: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2})(?:[:h.]?(\d{2})|h)?$/i.exec(text.trim());
  if (!match) return null;
  const [hour, minute] = [Number(match[1]), Number(match[2] ?? 0)];
  return hour < 24 && minute < 60 ? { hour, minute } : null;
}

export function formatMonth(d: Date): string {
  const name = MONTHS[d.getMonth()];
  return `${name[0].toUpperCase()}${name.slice(1)} de ${d.getFullYear()}`;
}

export function toDateInput(d: Date): string {
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Aceita dd/mm/aaaa. Devolve null para datas que não existem, como 31/02. */
export function parseDateInput(text: string): Date | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  const d = new Date(year, month - 1, day, 12);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day ? d : null;
}

/** Aceita vírgula ou ponto: "5,2" vira 5200 metros. */
export function parseKm(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  const meters = Math.round(Number(clean) * 1000);
  return meters > 0 ? meters : null;
}

/** Início da corrida no dia escolhido, mantendo o horário original. Null se o dia ainda não chegou. */
export function startOn(day: Date, original: string | undefined, now: Date): Date | null {
  const start = original ? new Date(original) : new Date(now);
  start.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
  if (start <= now) return start;
  // Hoje, num horário que ainda não chegou: fica com o horário atual.
  return start.toDateString() === now.toDateString() ? new Date(now) : null;
}
