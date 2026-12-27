/// <reference types="node" />
import { createHash } from 'node:crypto';

import { isRun, isTrack } from '../src/lib/backup';
import { mergeRecords, normalizeCode, type Goal, type RunRecord, type SyncResponse } from '../src/lib/records';

/** O que o servidor precisa do Postgres; nos testes é o PGlite. */
export type Query = (text: string, params: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

const MAX_BODY = 3_000_000;
const MAX_RECORDS = 10_000;

const fail = (status: number, error: string) => Response.json({ error }, { status });

const isVersion = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

function parseRecord(value: unknown): RunRecord | null {
  const r = value as RunRecord | null;
  if (typeof r !== 'object' || r === null || !isVersion(r.updatedAt)) return null;
  if (typeof r.id !== 'string' || r.id === '' || r.id.length > 64) return null;
  if (r.run === null) return { id: r.id, updatedAt: r.updatedAt, run: null };
  if (!isRun(r.run) || r.run.id !== r.id || r.run.note.length > 10_000) return null;
  const { id, startedAt, distanceM, durationS, note, source } = r.run;
  return { id, updatedAt: r.updatedAt, run: { id, startedAt, distanceM, durationS, note, source } };
}

function parseGoal(value: unknown): Goal | null {
  const g = value as Goal | null;
  return typeof g === 'object' && g !== null && isVersion(g.updatedAt) &&
    Number.isInteger(g.meters) && g.meters > 0 && g.meters < 10_000_000
    ? { meters: g.meters, updatedAt: g.updatedAt }
    : null;
}

async function readJson(req: Request): Promise<unknown> {
  const text = await req.text();
  if (text.length > MAX_BODY) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export async function handleSync(req: Request, trackId: string | undefined, query: Query): Promise<Response> {
  const code = normalizeCode((req.headers.get('authorization') ?? '').replace(/^Bearer /, ''));
  if (!code) return fail(401, 'invalid_code');
  // O código em si nunca é guardado.
  const key = createHash('sha256').update(code).digest('hex');

  if (trackId !== undefined) return handleTrack(req, trackId, key, query);

  if (req.method === 'DELETE') {
    await query('DELETE FROM sync_accounts WHERE key_hash = $1', [key]);
    return Response.json({ ok: true });
  }
  if (req.method !== 'POST') return fail(405, 'method_not_allowed');

  const body = (await readJson(req)) as { create?: unknown; records?: unknown; goal?: unknown } | undefined | null;
  if (!body || !Array.isArray(body.records) || body.records.length > MAX_RECORDS) return fail(400, 'invalid_body');
  const parsed = body.records.map(parseRecord);
  if (parsed.includes(null)) return fail(400, 'invalid_body');
  const records = mergeRecords(parsed as RunRecord[], []);
  const goal = parseGoal(body.goal);

  if (body.create === true) {
    await query('INSERT INTO sync_accounts (key_hash) VALUES ($1) ON CONFLICT DO NOTHING', [key]);
  }
  // Sem criar por engano: um código digitado errado, ou já apagado, dá 404.
  const account = await query('SELECT 1 FROM sync_accounts WHERE key_hash = $1', [key]);
  if (account.rows.length === 0) return fail(404, 'unknown_code');

  if (goal) {
    await query(
      'UPDATE sync_accounts SET goal_m = $2, goal_at = $3 WHERE key_hash = $1 AND goal_at < $3',
      [key, goal.meters, goal.updatedAt],
    );
  }
  if (records.length > 0) {
    await query(
      `INSERT INTO sync_runs (key_hash, id, updated_at, deleted, run)
       SELECT $1, r->>'id', (r->>'updatedAt')::bigint, r->'run' = 'null'::jsonb, NULLIF(r->'run', 'null'::jsonb)
       FROM jsonb_array_elements($2::text::jsonb) AS r
       ON CONFLICT (key_hash, id) DO UPDATE SET
         updated_at = excluded.updated_at,
         deleted = excluded.deleted,
         run = excluded.run,
         track = CASE WHEN excluded.deleted THEN NULL ELSE sync_runs.track END
       WHERE excluded.updated_at > sync_runs.updated_at
          OR (excluded.updated_at = sync_runs.updated_at AND excluded.deleted AND NOT sync_runs.deleted)`,
      [key, JSON.stringify(records)],
    );
  }

  const [runs, goals] = await Promise.all([
    query('SELECT id, updated_at, run, track IS NOT NULL AS has_track FROM sync_runs WHERE key_hash = $1', [key]),
    query('SELECT goal_m, goal_at FROM sync_accounts WHERE key_hash = $1', [key]),
  ]);
  const saved = goals.rows[0];
  const response: SyncResponse = {
    records: runs.rows.map((r) => ({
      id: r.id as string, updatedAt: Number(r.updated_at), run: (r.run ?? null) as RunRecord['run'],
    })),
    goal: saved?.goal_m ? { meters: Number(saved.goal_m), updatedAt: Number(saved.goal_at) } : null,
    tracks: runs.rows.filter((r) => r.has_track).map((r) => r.id as string),
  };
  return Response.json(response);
}

async function handleTrack(req: Request, id: string, key: string, query: Query): Promise<Response> {
  if (req.method === 'GET') {
    const { rows } = await query(
      'SELECT track FROM sync_runs WHERE key_hash = $1 AND id = $2 AND track IS NOT NULL', [key, id],
    );
    return rows.length > 0 ? Response.json(rows[0].track) : fail(404, 'unknown_track');
  }
  if (req.method === 'PUT') {
    const track = await readJson(req);
    if (!isTrack(track)) return fail(400, 'invalid_body');
    const { rows } = await query(
      'UPDATE sync_runs SET track = $3::text::jsonb WHERE key_hash = $1 AND id = $2 AND NOT deleted RETURNING id',
      [key, id, JSON.stringify({ segments: track.segments, splits: track.splits })],
    );
    return rows.length > 0 ? Response.json({ ok: true }) : fail(404, 'unknown_run');
  }
  return fail(405, 'method_not_allowed');
}
