import { achievements, eliteTrophies, families } from './achievements';
import type { Run } from './types';
import { missionXp, type Helping } from './weekly';
import { trophyXp } from './xp';

const join = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`);

export type Loss = { trophies: string[]; xp: number };

/**
 * O que some se esta corrida for apagada. Não é o mesmo que o que ela trouxe: outra corrida pode manter o troféu,
 * e um troféu de quilômetros somados pode cair sem ter vindo dela. As medalhas ficam: o resultado de uma
 * competição encerrada é definitivo.
 */
export function lossOf(runs: Run[], id: string, helping: Helping, now = new Date(), elite = false): Loss {
  const trophiesOf = (list: Run[]) => [...achievements(list, now), ...(elite ? eliteTrophies(list) : [])].filter((a) => a.done);
  const rest = runs.filter((r) => r.id !== id);
  const after = new Set(trophiesOf(rest).map((a) => a.id));
  const lost = families(trophiesOf(runs).filter((a) => !after.has(a.id)));
  const xp = lost.flat().reduce((sum, a) => sum + trophyXp(a.step, a.family), 0);
  return {
    trophies: lost.map((levels) => `${levels[0].family} ${join(levels.map((a) => a.level))}`),
    xp: xp + missionXp(runs, helping, now) - missionXp(rest, helping, now),
  };
}

/** A frase que a pessoa marca antes de apagar; null quando nenhum troféu some. */
export function lossText({ trophies, xp }: Loss): string | null {
  if (trophies.length === 0) return null;
  const one = trophies.length === 1 && !trophies[0].includes(' e ');
  return `Entendo que vou perder ${one ? 'o troféu' : 'os troféus'} ${trophies.join('; ')}${xp > 0 ? `, junto com ${xp} XP,` : ''} e que não dá para desfazer.`;
}
