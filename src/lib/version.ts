/** Compara versões como 1.10.0. Qualquer valor estranho conta como não sendo mais novo. */
export function isNewer(candidate: unknown, current: string): boolean {
  if (typeof candidate !== 'string' || !/^\d+\.\d+\.\d+$/.test(candidate)) return false;
  const a = candidate.split('.').map(Number);
  const b = current.split('.').map(Number);
  const i = a.findIndex((n, k) => n !== b[k]);
  return i >= 0 && a[i] > (b[i] ?? 0);
}
