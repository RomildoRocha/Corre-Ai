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

const HOUR = 3_600_000;

/** Erro previsto, com um código que o app traduz. */
export class Refused extends Error {
  constructor(readonly code: string, readonly status = 409) {
    super(code);
  }
}

export const isUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);

/** Começo do dia no fuso de quem usa. O servidor só confere se é mesmo hoje. */
export function startDate(value: unknown, now: Date): string {
  const start = typeof value === 'string' ? Date.parse(value) : NaN;
  if (!(start <= now.getTime() + HOUR && start >= now.getTime() - 26 * HOUR)) throw new Refused('invalid_body', 400);
  return new Date(start).toISOString();
}
