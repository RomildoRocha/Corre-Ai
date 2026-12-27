import type { Run } from './types';

/**
 * Ritmo, em segundos por km, que ninguém supera a pé a partir de cada distância em metros: um pouco abaixo dos recordes mundiais.
 * Mais rápido que isso é bicicleta, carro ou erro do GPS.
 */
export const PACE_LIMITS = [[42195, 168], [21097.5, 158], [10000, 155], [5000, 149], [1000, 130], [0, 94]] as const;
/** Pega quem usa bicicleta ou carro e para no caminho: a média fica normal, mas um quilômetro não. */
export const KM_LIMIT_S = 130;

type Measures = Pick<Run, 'distanceM' | 'durationS' | 'fastestKmS'>;

export function tooFast(run: Measures): boolean {
  const limit = PACE_LIMITS.find(([from]) => run.distanceM >= from)?.[1] ?? 0;
  return run.durationS * 1000 < limit * run.distanceM || (run.fastestKmS !== undefined && run.fastestKmS < KM_LIMIT_S);
}

/** Vale para troféus, medalhas e competições só com GPS. */
export const isValid = (run: Measures & Pick<Run, 'source'>): boolean => run.source === 'gps' && !tooFast(run);
