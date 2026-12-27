import { KM_LIMIT_S, PACE_LIMITS } from '../src/lib/valid';

const steps = PACE_LIMITS.map(([from, limit]) => `WHEN (run->>'distanceM')::float8 >= ${from} THEN ${limit}`).join(' ');

/** O mesmo que `isValid`, para as somas feitas no banco. */
export const VALID = `(run->>'source' = 'gps'
  AND (run->>'durationS')::float8 * 1000 >= (run->>'distanceM')::float8 * CASE ${steps} END
  AND COALESCE((run->>'fastestKmS')::float8, ${KM_LIMIT_S}) >= ${KM_LIMIT_S})`;
