/// <reference types="node" />
import { createHash } from 'node:crypto';

import { normalizeCode } from '../src/lib/records';

/** O que o servidor precisa do Postgres; nos testes é o PGlite. */
export type Query = (text: string, params: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

const MAX_BODY = 3_000_000;

export const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Identifica a conta pelo código de sincronização. O código em si nunca é guardado. */
export function accountKey(req: Request): string | null {
  const code = normalizeCode((req.headers.get('authorization') ?? '').replace(/^Bearer /, ''));
  return code && createHash('sha256').update(code).digest('hex');
}

export async function readJson(req: Request): Promise<unknown> {
  const text = await req.text();
  if (text.length > MAX_BODY) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
