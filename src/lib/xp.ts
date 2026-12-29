import type { Levels } from './achievements';

/** XP em que cada nível começa. O primeiro é o de quem acabou de chegar. */
export const LEVEL_STARTS = [0, 3, 8, 15, 25, 40, 60, 85, 120, 160, 205, 255, 310, 370, 435, 505, 580, 660, 745, 835];

/** Cada patamar vale o próprio número; nas medalhas, que são de competição, vale o dobro. */
export const trophyXp = (level: number): number => level;
export const medalXp = (level: number): number => level * 2;

const upTo = (levels: Levels, xp: (level: number) => number): number =>
  Object.values(levels).reduce((sum, reached) => {
    for (let level = 1; level <= reached; level++) sum += xp(level);
    return sum;
  }, 0);

export const totalXp = (trophies: Levels, medals: Levels, missions: number): number =>
  upTo(trophies, trophyXp) + upTo(medals, medalXp) + missions;

export const levelOf = (xp: number): number => LEVEL_STARTS.filter((start) => xp >= start).length;

/** Onde começa o próximo nível; null no último. */
export const nextLevelAt = (xp: number): number | null => LEVEL_STARTS[levelOf(xp)] ?? null;
