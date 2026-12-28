import { achievements, families, trophyLevels, type Levels } from './achievements';
import { LEVELS, medalLevels, medals, type Result } from './medals';
import type { Run } from './types';
import { LEVEL_STARTS, levelOf, medalXp, totalXp, trophyXp } from './xp';

// O que mudou entre dois momentos: é o que merece comemoração.

export type PrizeKind = 'trofeu' | 'medalha' | 'nivel';
export type Size = 'comum' | 'grande' | 'maxima';
export type Prize = {
  kind: PrizeKind;
  /** A família do troféu ou o id da medalha; vazio no nível. */
  id: string;
  /** O patamar, a partir de 1. */
  step: number;
  /** Os nomes de todos os patamares, em ordem. */
  steps: string[];
  size: Size;
  name: string;
  why: string;
  xp: number;
};

/** O que a pessoa já tem. As conquistas que dependem da nuvem só valem para o perfil de `handle`. */
export type Standing = { handle: string | null; trophies: Levels; medals: Levels };

const INVITES = 'Pelotão';
const TROPHIES = families(achievements([]));
const MEDALS = medals([]);

/** Os três últimos patamares são grandes, e o último é o maior. O primeiro é sempre comum. */
export const sizeOf = (step: number, steps: number): Size =>
  step === 1 ? 'comum' : step === steps ? 'maxima' : step >= steps - 2 ? 'grande' : 'comum';

const times = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const TROPHY_WHY: Record<string, (short: string) => string> = {
  Passada: (s) => `Você correu ${s.includes('maratona') ? `uma ${s}` : s} de uma vez.`,
  Rodagem: (s) => `Suas corridas já somam ${s.replace(' somados', '')}.`,
  Largada: (s) => (s === '1 corrida' ? 'Você gravou sua primeira corrida com GPS.' : `Você já gravou ${s} com GPS.`),
  Flecha: (s) => `Seu ritmo já faz ${s}.`,
  [INVITES]: (s) => `Você já trouxe ${s} para o Corre Aí.`,
};
const MEDAL_WHY: Record<string, (n: number) => string> = {
  duelos: (n) => `Você já venceu ${times(n, 'duelo', 'duelos')}.`,
  seguidas: (n) => `Você venceu ${n} duelos seguidos.`,
  revanche: (n) => `Você já teve ${times(n, 'revanche', 'revanches')}.`,
  grupos: (n) => `Você já venceu ${times(n, 'grupo', 'grupos')}.`,
  podio: (n) => `Você já subiu ao pódio ${times(n, 'vez', 'vezes')}.`,
  presenca: (n) => `Você já terminou ${n} competições.`,
};

/** Null se esse prêmio não existe. */
export function prizeOf(kind: PrizeKind, id: string, step: number): Prize | null {
  if (kind === 'trofeu') {
    const goals = TROPHIES.find((f) => f[0].family === id);
    const goal = goals?.[step - 1];
    if (!goals || !goal) return null;
    const why = TROPHY_WHY[id] ?? ((s: string) => `Você correu ${s}.`);
    return { kind, id, step, steps: goals.map((g) => g.level), size: sizeOf(step, goals.length), name: goal.label, why: why(goal.short), xp: trophyXp(step) };
  }
  if (kind === 'medalha') {
    const medal = MEDALS.find((m) => m.id === id);
    const level = LEVELS[step - 1];
    if (!medal || !level) return null;
    const why = MEDAL_WHY[id]?.(medal.steps[step - 1]) ?? '';
    return { kind, id, step, steps: [...LEVELS], size: sizeOf(step, LEVELS.length), name: medal.label, why: `Medalha de ${level.toLowerCase()}. ${why}`, xp: medalXp(step) };
  }
  const start = LEVEL_STARTS[step - 1];
  // O tipo pode vir de um endereço digitado.
  if (kind !== 'nivel' || start === undefined) return null;
  return { kind, id: '', step, steps: LEVEL_STARTS.map((_, i) => String(i + 1)), size: sizeOf(step, LEVEL_STARTS.length), name: `Nível ${step}`, why: `Você já juntou ${start} XP.`, xp: 0 };
}

/** Sem o perfil à mão, como na rua sem internet, o que veio da nuvem continua como estava. */
export function standingNow(runs: Run[], cloud: { handle: string; results: Result[]; invited: number } | null, last: Standing | null): Standing {
  const trophies = trophyLevels(runs, undefined, cloud?.invited);
  if (cloud) return { handle: cloud.handle, trophies, medals: medalLevels(cloud.results) };
  return { handle: last?.handle ?? null, trophies: { ...trophies, [INVITES]: last?.trophies[INVITES] ?? 0 }, medals: last?.medals ?? {} };
}

const RANK: Record<Size, number> = { maxima: 2, grande: 1, comum: 0 };
const KIND: Record<PrizeKind, number> = { trofeu: 2, medalha: 1, nivel: 0 };

/**
 * Os prêmios novos, do maior para o menor. Corridas que chegam de outro aparelho ou de um backup não são novidade:
 * os troféus de corrida só contam quando a pessoa acabou de gravar (`recorded`).
 */
export function newPrizes(last: Standing, now: Standing, recorded: boolean): Prize[] {
  const sameProfile = last.handle === now.handle;
  const won: Prize[] = [];
  const add = (kind: PrizeKind, before: Levels, after: Levels, xp: (step: number) => number, counts: (id: string) => boolean) => {
    for (const [id, step] of Object.entries(after)) {
      const from = before[id] ?? 0;
      const prize = step > from && counts(id) ? prizeOf(kind, id, step) : null;
      // Quem pula patamares ganha o XP de todos.
      if (prize) won.push({ ...prize, xp: Array.from({ length: step - from }, (_, i) => xp(from + i + 1)).reduce((a, b) => a + b, 0) });
    }
  };
  add('trofeu', last.trophies, now.trophies, trophyXp, (id) => (id === INVITES ? sameProfile : recorded));
  add('medalha', last.medals, now.medals, medalXp, () => sameProfile);
  const [before, after] = [last, now].map((s) => levelOf(totalXp(s.trophies, s.medals)));
  const level = won.length > 0 && after > before ? prizeOf('nivel', '', after) : null;
  if (level) won.push(level);
  return won.sort((a, b) => RANK[b.size] - RANK[a.size] || KIND[b.kind] - KIND[a.kind] || b.step - a.step);
}

// A tela de gravação avisa qual corrida acabou de ser salva; quem comemora é components/Celebration.tsx.
let recordedRun: string | null = null;
export const runRecorded = (id: string): void => { recordedRun = id; };
/** Só vale uma vez, e só quando a corrida já está na lista. */
export function takeRecorded(runs: Run[]): string | null {
  const id = recordedRun;
  if (!id || !runs.some((r) => r.id === id)) return null;
  recordedRun = null;
  return id;
}
