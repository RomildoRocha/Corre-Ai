import { achievements, eliteLevels, eliteTrophies, families, trophyLevels, type Levels } from './achievements';
import { ELITE_AT, isElite, isEliteTrophy } from './elite';
import { leagueFeats, type League } from './league';
import { LEVELS, medalLevels, medals, type Result } from './medals';
import type { Run } from './types';
import { missionsOf, missionXp, NO_HELPING, weekNumber, type Helping } from './weekly';
import { LEVEL_STARTS, levelOf, medalXp, totalXp, trophyXp } from './xp';

// O que mudou entre dois momentos: é o que merece comemoração.

export type PrizeKind = 'trofeu' | 'medalha' | 'nivel' | 'missoes' | 'elite' | 'liga';
export type Size = 'comum' | 'grande' | 'maxima';
export type Prize = {
  kind: PrizeKind;
  /** A família do troféu ou o id da medalha; vazio nos outros. */
  id: string;
  /** O patamar, a partir de 1. */
  step: number;
  /** Os nomes de todos os patamares, em ordem. */
  steps: string[];
  size: Size;
  name: string;
  why: string;
  xp: number;
  /** De qual liga veio. */
  league?: string;
};

/** O que a pessoa já tem. As conquistas que dependem da nuvem só valem para o perfil de `handle`. */
/** `elite` falta em quem usava uma versão antiga, de antes da festa de entrada. */
/** `leagues` são os feitos da última temporada das ligas. */
export type Standing = { elite?: boolean; leagues?: string[]; handle: string | null; trophies: Levels; medals: Levels; helping: Helping; missions: { week: number; done: number; xp: number } };

const INVITES = 'Pelotão';
const TROPHIES = families([...achievements([]), ...eliteTrophies([])]);
/** O patamar do Pelotão que abre a Elite. */
const ELITE_STEP = achievements([], undefined, ELITE_AT).filter((a) => a.family === INVITES && a.done).length;
const MEDALS = medals([]);

/** Os três últimos patamares são grandes, e o último é o maior. O primeiro é sempre comum. */
export const sizeOf = (step: number, steps: number): Size =>
  step === 1 ? 'comum' : step === steps ? 'maxima' : step >= steps - 2 ? 'grande' : 'comum';

/** Nos níveis, a festa cresce a partir do 8, e a cada cinco é a maior. */
const levelSize = (level: number): Size => (level < 8 ? 'comum' : level % 5 === 0 ? 'maxima' : 'grande');

const times = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const TROPHY_WHY: Record<string, (short: string) => string> = {
  Passada: (s) => `Você correu ${s.includes('maratona') ? `uma ${s}` : s} de uma vez.`,
  Rodagem: (s) => `Suas corridas já somam ${s.replace(' somados', '')}.`,
  Largada: (s) => (s === '1 corrida' ? 'Você gravou sua primeira corrida com GPS.' : `Você já gravou ${s} com GPS.`),
  Flecha: (s) => `Seu ritmo já faz ${s}.`,
  Aurora: (s) => `Você já começou ${s}.`,
  Crescente: (s) => `Você correu mais do que no mês anterior por ${s.replace(' em alta', '')}.`,
  Temporada: (s) => `Você já teve ${s.replace(' no', ' ativos no')}.`,
  [INVITES]: (s) => `Você já trouxe ${s} para o Corre Aí.`,
};
const MEDAL_WHY: Record<string, (n: number) => string> = {
  duelos: (n) => `Você já venceu ${times(n, 'duelo', 'duelos')}.`,
  seguidas: (n) => `Você venceu ${n} duelos seguidos.`,
  revanche: (n) => `Você já teve ${times(n, 'revanche', 'revanches')}.`,
  grupos: (n) => `Você já venceu ${times(n, 'grupo', 'grupos')}.`,
  podio: (n) => `Você já subiu ao pódio ${times(n, 'vez', 'vezes')}.`,
  liga: (n) => `Você já venceu ${times(n, 'temporada', 'temporadas')} de liga.`,
  presenca: (n) => `Você já terminou ${n} competições.`,
};

/** Null se esse prêmio não existe. */
export function prizeOf(kind: PrizeKind, id: string, step: number): Prize | null {
  if (kind === 'trofeu') {
    const goals = TROPHIES.find((f) => f[0].family === id);
    const goal = goals?.[step - 1];
    if (!goals || !goal) return null;
    const why = TROPHY_WHY[id] ?? ((s: string) => `Você correu ${s}.`);
    return { kind, id, step, steps: goals.map((g) => g.level), size: sizeOf(step, goals.length), name: goal.label, why: `${why(goal.short)}`, xp: trophyXp(step, id) };
  }
  if (kind === 'medalha') {
    const medal = MEDALS.find((m) => m.id === id);
    const level = LEVELS[step - 1];
    if (!medal || !level) return null;
    const why = MEDAL_WHY[id]?.(medal.steps[step - 1]) ?? '';
    return { kind, id, step, steps: [...LEVELS], size: sizeOf(step, LEVELS.length), name: medal.label, why: `Medalha de ${level.toLowerCase()}. ${why}`, xp: medalXp(step) };
  }
  if (kind === 'missoes') return { kind, id: '', step: 1, steps: ['1'], size: 'comum', name: 'Missões cumpridas', why: 'Você cumpriu as três missões da semana.', xp: 3 };
  if (kind === 'elite') return { kind, id: '', step: 1, steps: ['1'], size: 'maxima', name: 'Você é da Elite', why: 'Você entrou para a Elite do Corre Aí. Tem muita coisa nova esperando por você.', xp: 0 };
  if (kind === 'liga' && id === 'campeao') return { kind, id, step: 1, steps: ['1'], size: 'maxima', name: 'Campeão da liga', why: 'Foram quatro semanas de disputa. O título desta temporada é seu.', xp: 0 };
  if (kind === 'liga' && id === 'acesso') return { kind, id, step: 1, steps: ['1'], size: 'grande', name: 'Você subiu', why: 'Seu lugar na próxima temporada é na Série A.', xp: 0 };
  const start = LEVEL_STARTS[step - 1];
  // O tipo pode vir de um endereço digitado.
  if (kind !== 'nivel' || start === undefined) return null;
  return { kind, id: '', step, steps: LEVEL_STARTS.map((_, i) => String(i + 1)), size: levelSize(step), name: `Nível ${step}`, why: `Você já juntou ${start} XP.`, xp: 0 };
}

/** Sem o perfil à mão, como na rua sem internet, o que veio da nuvem continua como estava. */
export function standingNow(runs: Run[], cloud: { handle: string; results: Result[]; invited: number; eliteUntil?: string | null; leagues?: League[]; helping: Helping } | null, last: Standing | null, date = new Date()): Standing {
  const elite = cloud
    ? isElite(cloud.invited, cloud.eliteUntil, date)
    : last?.elite ?? ((last?.trophies[INVITES] ?? 0) >= ELITE_STEP || Object.keys(last?.trophies ?? {}).some(isEliteTrophy));
  const trophies = { ...trophyLevels(runs, undefined, cloud?.invited), ...(elite && eliteLevels(runs)) };
  const helping = cloud?.helping ?? last?.helping ?? NO_HELPING;
  const missions = { week: weekNumber(date), done: missionsOf(runs, helping, date).filter((m) => m.done).length, xp: missionXp(runs, helping, date) };
  if (cloud) return { elite, leagues: leagueFeats(cloud.leagues ?? []), handle: cloud.handle, trophies, medals: medalLevels(cloud.results), helping, missions };
  return { elite, leagues: last?.leagues ?? [], handle: last?.handle ?? null, trophies: { ...trophies, [INVITES]: last?.trophies[INVITES] ?? 0 }, medals: last?.medals ?? {}, helping, missions };
}

const RANK: Record<Size, number> = { maxima: 2, grande: 1, comum: 0 };
const KIND: Record<PrizeKind, number> = { liga: 5, elite: 4, trofeu: 3, medalha: 2, missoes: 1, nivel: 0 };

/**
 * Os prêmios novos, do maior para o menor. Corridas que chegam de outro aparelho ou de um backup não são novidade:
 * os troféus de corrida só contam quando a pessoa acabou de gravar (`recorded`).
 */
export function newPrizes(last: Standing, now: Standing, recorded: boolean): Prize[] {
  const sameProfile = last.handle === now.handle;
  const won: Prize[] = [];
  const add = (kind: PrizeKind, before: Levels, after: Levels, xp: (step: number, id: string) => number, counts: (id: string) => boolean) => {
    for (const [id, step] of Object.entries(after)) {
      const from = before[id] ?? 0;
      const prize = step > from && counts(id) ? prizeOf(kind, id, step) : null;
      // Quem pula patamares ganha o XP de todos.
      if (prize) won.push({ ...prize, xp: Array.from({ length: step - from }, (_, i) => xp(from + i + 1, id)).reduce((a, b) => a + b, 0) });
    }
  };
  const entered = sameProfile && now.elite && !last.elite ? prizeOf('elite', '', 1) : null;
  if (entered) won.push(entered);
  for (const feat of sameProfile ? now.leagues ?? [] : []) {
    if (last.leagues?.includes(feat)) continue;
    const [id, league] = feat.split(':');
    const prize = prizeOf('liga', id, 1);
    if (prize) won.push({ ...prize, league });
  }
  add('trofeu', last.trophies, now.trophies, trophyXp, (id) => (id === INVITES ? sameProfile : recorded && (!isEliteTrophy(id) || id in last.trophies)));
  add('medalha', last.medals, now.medals, medalXp, () => sameProfile);
  // As missões avançam ao gravar uma corrida ou ao reagir à de um amigo; as que vêm de outro aparelho não são novidade.
  const { week, done } = now.missions;
  const helped = sameProfile && now.helping.helped.includes(week) && !last.helping.helped.includes(week);
  const advanced = (recorded || helped) && now.missions.xp > last.missions.xp;
  const missions = advanced && done === 3 && !(last.missions.week === week && last.missions.done === 3) ? prizeOf('missoes', '', 1) : null;
  if (missions) won.push(missions);
  const [before, after] = [last, now].map((s) => levelOf(totalXp(s.trophies, s.medals, s.missions.xp)));
  const level = (won.some((p) => p.xp > 0) || advanced) && after > before ? prizeOf('nivel', '', after) : null;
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
