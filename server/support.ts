import { normalizeHandle, type EliteGrant } from '../src/lib/compete';
import { formatFullDate } from '../src/lib/format';
import { GRANT_MONTHS, parseSupport, type SupportPage } from '../src/lib/support';
import { inBrazil } from './brazil';
import { fail, Refused, type Query } from './http';
import type { Note } from './push';

/** Só quem administra vê a página enquanto ela está fechada. */
export async function loadSupport(query: Query, all = false): Promise<SupportPage | null> {
  const { rows } = await query('SELECT page FROM support', []);
  const page = (rows[0]?.page as SupportPage | undefined) ?? null;
  return page && (all || page.open) ? page : null;
}

export async function serveSupport(req: Request, query: Query): Promise<Response> {
  if (req.method !== 'GET') return fail(405, 'method_not_allowed');
  return Response.json({ page: await loadSupport(query) });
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
