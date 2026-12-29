import { pixKey } from './pix';

export type SupportGoal = { title: string; detail: string; cents: number };
export type SupportPage = {
  /** Fechada, a página só aparece para quem administra. */
  open: boolean;
  key: string;
  name: string;
  city: string;
  raisedCents: number;
  goals: SupportGoal[];
};

/** O apoio que libera a Elite, e por quanto tempo. */
export const SUPPORT_CENTS = 990;
export const SUPPORT_MONTHS = 3;
export const GRANT_MONTHS = [1, SUPPORT_MONTHS, 6, 12] as const;
export const MAX_GOALS = 8;
const MAX_CENTS = 100_000_00;

const cents = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAX_CENTS;
const text = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim().length <= max ? v.trim() : null);

/** Confere a página antes de guardar. Null se algo não serve. */
export function parseSupport(value: unknown): SupportPage | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const key = typeof v.key === 'string' ? pixKey(v.key) : null;
  const name = text(v.name, 25);
  const city = text(v.city, 15);
  if (!key || !name || !city || !cents(v.raisedCents) || !Array.isArray(v.goals) || v.goals.length > MAX_GOALS) return null;
  const goals: SupportGoal[] = [];
  for (const g of v.goals as Record<string, unknown>[]) {
    const title = text(g?.title, 60);
    const detail = text(g?.detail, 200);
    if (!title || detail === null || !cents(g.cents) || g.cents === 0) return null;
    goals.push({ title, detail, cents: g.cents });
  }
  return { open: v.open === true, key, name, city, raisedCents: v.raisedCents, goals };
}

export type GoalProgress = SupportGoal & { /** Quanto do dinheiro já é desta meta. */ gotCents: number; done: boolean };

/** O dinheiro completa uma meta de cada vez, na ordem em que elas aparecem. */
export function goalProgress(page: Pick<SupportPage, 'goals' | 'raisedCents'>): GoalProgress[] {
  let left = page.raisedCents;
  return page.goals.map((goal) => {
    const gotCents = Math.min(left, goal.cents);
    left -= gotCents;
    return { ...goal, gotCents, done: gotCents === goal.cents };
  });
}

export function formatMoney(value: number): string {
  const [whole, part] = (value / 100).toFixed(2).split('.');
  return `R$ ${whole.replace(/\B(?=(\d{3})+$)/g, '.')}${part === '00' ? '' : `,${part}`}`;
}

/** "9,90", "1.500" ou "R$ 20" em centavos. Null se não é um valor. */
export function parseMoney(value: string): number | null {
  const clean = value.replace(/R\$|\s/g, '');
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(clean)) return null;
  const result = Math.round(Number(clean.replace(/\./g, '').replace(',', '.')) * 100);
  return cents(result) ? result : null;
}

/** O ponto de partida das metas. Quem administra confere e muda os valores antes de abrir a página. */
export const FIRST_GOALS: SupportGoal[] = [
  { title: 'Endereço próprio', detail: 'Um ano de domínio .com.br.', cents: 40_00 },
  { title: 'Google Play', detail: 'A taxa única para publicar o app na loja do Android.', cents: 150_00 },
  { title: 'Site e nuvem no ar', detail: 'Um ano do serviço que guarda as corridas e mantém o site.', cents: 650_00 },
  { title: 'App Store', detail: 'A taxa anual para publicar o app no iPhone.', cents: 600_00 },
];
