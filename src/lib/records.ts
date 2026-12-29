import type { Run } from './types';

/** Uma corrida como ela viaja entre os aparelhos. `run` nulo quer dizer apagada. */
export type RunRecord = { id: string; updatedAt: number; run: Run | null };
export type Goal = { meters: number; updatedAt: number };

export type SyncRequest = { create: boolean; records: RunRecord[]; goal: Goal | null };
/** `google` diz se a conta também abre com o Google. */
export type SyncResponse = { records: RunRecord[]; goal: Goal | null; tracks: string[]; google?: boolean };

/** Vence a mudança mais recente; no empate, a exclusão. */
function newer(a: RunRecord, b: RunRecord): RunRecord {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b;
  return b.run === null ? b : a;
}

export function mergeRecords(a: RunRecord[], b: RunRecord[]): RunRecord[] {
  const byId = new Map<string, RunRecord>();
  for (const record of [...a, ...b]) {
    const current = byId.get(record.id);
    byId.set(record.id, current ? newer(current, record) : record);
  }
  return [...byId.values()];
}

/** Sempre depois da versão anterior, mesmo que o relógio do outro aparelho esteja adiantado. */
export function nextVersion(now: number, ...previous: (number | undefined)[]): number {
  return Math.max(now, ...previous.map((v) => (v ?? 0) + 1));
}

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const CODE_LENGTH = 20;

/** 20 letras e números, cerca de 100 bits: impossível de adivinhar por tentativa. */
export function codeFromBytes(bytes: Uint8Array): string {
  return Array.from(bytes.slice(0, CODE_LENGTH), (b) => ALPHABET[b & 31]).join('');
}

export function formatCode(code: string): string {
  return code.match(/.{1,4}/g)?.join('-') ?? '';
}

/** Aceita minúsculas, espaços e letras parecidas (O por 0, I e L por 1). */
export function normalizeCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return code.length === CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c)) ? code : null;
}
