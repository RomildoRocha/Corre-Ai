import { normalizeHandle, type EliteGrant } from '../src/lib/compete';
import { formatFullDate } from '../src/lib/format';
import { goalProgress, GRANT_MONTHS, MAX_CENTS, nextGoal, parseSupport, type PublicSupport, type Receipt, type SupportPage } from '../src/lib/support';
import { inBrazil } from './brazil';
import { fail, isUuid, Refused, type Query } from './http';
import type { Note } from './push';

/** Só quem administra vê a página enquanto ela está fechada. */
export async function loadSupport(query: Query, all = false): Promise<SupportPage | null> {
  const { rows } = await query('SELECT page FROM support', []);
  const page = (rows[0]?.page as SupportPage | undefined) ?? null;
  return page && (all || page.open) ? page : null;
}

export async function serveSupport(req: Request, query: Query): Promise<Response> {
  if (req.method !== 'GET') return fail(405, 'method_not_allowed');
  const page = await loadSupport(query);
  if (!page) return Response.json({ page: null });
  const receipts = await loadReceipts(query);
  const shown: PublicSupport = { ...page, goals: goalProgress(page.goals, receipts), raisedCents: receipts.reduce((sum, r) => sum + r.cents, 0) };
  return Response.json({ page: shown });
}

export async function saveSupport(value: unknown, query: Query): Promise<void> {
  const page = parseSupport(value);
  if (!page) throw new Refused('invalid_support', 400);
  await query(
    `INSERT INTO support (page) VALUES ($1::jsonb)
     ON CONFLICT (id) DO UPDATE SET page = excluded.page, updated_at = now()`,
    [JSON.stringify(page)],
  );
}

export async function loadReceipts(query: Query): Promise<Receipt[]> {
  const { rows } = await query('SELECT id, goal, cents, created_at FROM support_receipts ORDER BY created_at DESC, id', []);
  return rows.map((r) => ({ id: r.id as string, goal: r.goal as string | null, cents: Number(r.cents), at: new Date(r.created_at as string).toISOString() }));
}

/** O Pix vai inteiro para a meta mais barata que ainda falta. O que passar do valor dela não conta para a seguinte: o dinheiro já foi gasto. */
export async function addReceipt(value: unknown, query: Query): Promise<void> {
  if (!Number.isInteger(value) || (value as number) <= 0 || (value as number) > MAX_CENTS) throw new Refused('invalid_body', 400);
  const page = await loadSupport(query, true);
  if (!page) throw new Refused('invalid_support', 400);
  const goal = nextGoal(goalProgress(page.goals, await loadReceipts(query)));
  await query('INSERT INTO support_receipts (goal, cents) VALUES ($1, $2)', [goal?.id ?? null, value]);
}

export async function removeReceipt(id: unknown, query: Query): Promise<void> {
  if (!isUuid(id)) throw new Refused('invalid_body', 400);
  await query('DELETE FROM support_receipts WHERE id = $1', [id]);
}

/** Soma os meses ao prazo que a pessoa ainda tem. Zero encerra. Quem chegou ao Pelotão II continua na Elite de qualquer jeito. */
export async function grantElite(handle: unknown, months: unknown, query: Query, now: Date, notes: Note[]): Promise<string> {
  if (months !== 0 && !GRANT_MONTHS.some((m) => m === months)) throw new Refused('invalid_body', 400);
  const { rows } = await query(
    `UPDATE profiles SET elite_until = CASE WHEN $2::int = 0 THEN NULL
       ELSE GREATEST(elite_until, $3::timestamptz) + make_interval(months => $2::int) END
     WHERE handle = $1 RETURNING id, elite_until`,
    [normalizeHandle(String(handle)), months, now.toISOString()],
  );
  if (rows.length === 0) throw new Refused('unknown_handle', 404);
  if (months !== 0) {
    const until = formatFullDate(inBrazil(rows[0].elite_until as string).toISOString());
    notes.push({ to: rows[0].id as string, title: 'Você é da Elite', body: `Obrigado pelo apoio! Vale até ${until}. Toque para ver o que é seu.`, url: '/elite', tag: 'elite' });
  }
  return rows[0].id as string;
}

export async function listElite(query: Query, now: Date): Promise<EliteGrant[]> {
  const { rows } = await query('SELECT handle, name, elite_until FROM profiles WHERE elite_until > $1::timestamptz ORDER BY elite_until, handle', [now.toISOString()]);
  return rows.map((r) => ({ handle: r.handle as string, name: r.name as string, until: new Date(r.elite_until as string).toISOString() }));
}
