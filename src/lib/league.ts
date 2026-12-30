import type { Person } from './compete';

// A liga: todos disputam km, corridas e ritmo a cada semana, e os pontos somam por 4 semanas.
// Depois da primeira temporada, o grupo se divide em Série A e Série B, com acesso e rebaixamento.

export const LEAGUE_SIZES = [6, 8, 10] as const;
/** Com menos gente que isto, a liga espera. */
export const MIN_LEAGUE = 6;
export const LEAGUE_WEEKS = 4;
export const LEAGUE_DAYS = LEAGUE_WEEKS * 7;
/** Corridas menores que isto não entram na liga. */
export const LEAGUE_RUN_M = 1000;
/** Quanto é preciso somar na semana para disputar o ritmo. */
export const LEAGUE_PACE_M = 3000;
/** Os três primeiros de cada disputa; quem correu e ficou atrás deles leva PARTICIPATION. */
export const LEAGUE_POINTS = [5, 3, 2] as const;
export const PARTICIPATION = 1;
export const MAX_LEAGUE_INVITES = 20;
export const MAX_OPINION = 1000;

/** O que alguém fez em uma semana. `runs` conta no máximo uma corrida por dia. */
export type WeekSum = { distanceM: number; durationS: number; runs: number };
/** 0 enquanto todos estão na mesma tabela, 1 na Série A e 2 na Série B. */
export type Series = 0 | 1 | 2;
export type MemberState = 'in' | 'invited' | /** Entrou com a temporada em andamento e começa na próxima. */ 'next' | 'left' | 'deleted';
export type LeagueMember = Person & { id: string; me: boolean; state: MemberState; series: Series; weeks: WeekSum[] };
export type LastRow = { person: Person | null; me: boolean; series: Series; place: number; points: number; distanceM: number; /** Quem saiu no meio da temporada não é campeão: o título vai para o melhor que ficou. */ champion: boolean; /** Null para quem não continua. */ to: Series | null };
export type League = {
  id: string;
  name: string;
  size: number;
  /** Se sou eu que cuido dela: quem criou ou, se essa pessoa saiu, quem entrou primeiro. */
  mine: boolean;
  status: 'invited' | 'waiting' | 'scheduled' | 'active' | /** A temporada acabou e o resultado sai em algumas horas. */ 'closing';
  cycle: number;
  startsAt: string | null;
  /** Se pedi para sair no fim da temporada. */
  leaving: boolean;
  muted: boolean;
  members: LeagueMember[];
  /** Como terminou a temporada anterior. */
  last: { cycle: number; rows: LastRow[] } | null;
};
export type Opinion = { id: string; person: Person | null; text: string; at: string };

export const NO_WEEK: WeekSum = { distanceM: 0, durationS: 0, runs: 0 };
export const SERIES_NAMES: Record<Series, string> = { 0: 'Tabela única', 1: 'Série A', 2: 'Série B' };

const DAY = 86_400_000;
/** A segunda-feira seguinte, à meia-noite de Brasília. */
export function nextMonday(now: Date): Date {
  const local = new Date(now.getTime() - 3 * 3_600_000);
  const today = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return new Date(today + (7 - ((local.getUTCDay() + 6) % 7)) * DAY + 3 * 3_600_000);
}
export const leagueEnd = (startsAt: string): Date => new Date(Date.parse(startsAt) + LEAGUE_DAYS * DAY);
/** A semana em andamento, de 0 a 3. */
export const leagueWeek = (startsAt: string, now: Date): number =>
  Math.min(LEAGUE_WEEKS - 1, Math.max(0, Math.floor((now.getTime() - Date.parse(startsAt)) / (7 * DAY))));

export type Contest = 'distance' | 'runs' | 'pace';
export const CONTESTS: { value: Contest; label: string }[] = [
  { value: 'distance', label: 'Quilômetros' }, { value: 'runs', label: 'Corridas, uma por dia' }, { value: 'pace', label: 'Ritmo médio' },
];
/** O que se compara é o que a tela mostra: dois números iguais empatam. Null para quem não disputa. */
function mark(contest: Contest, w: WeekSum): number | null {
  if (w.runs === 0) return null;
  if (contest === 'distance') return Math.round(w.distanceM / 10);
  if (contest === 'runs') return w.runs;
  return w.distanceM >= LEAGUE_PACE_M ? -Math.round(w.durationS / (w.distanceM / 1000)) : null;
}

/** Os pontos de cada pessoa em uma disputa da semana. Empatados levam os mesmos. */
export function contestPoints(contest: Contest, week: WeekSum[]): number[] {
  const marks = week.map((w) => mark(contest, w));
  return marks.map((m) => (m === null ? 0 : LEAGUE_POINTS[marks.filter((o) => o !== null && o > m).length] ?? PARTICIPATION));
}

export type Standing<M> = { member: M; place: number; points: number; total: WeekSum };
type Player = { weeks: WeekSum[] };

/** A tabela de uma série, somando as semanas. No empate, mais km e depois mais corridas. */
export function leagueTable<M extends Player>(members: M[]): Standing<M>[] {
  const points = members.map(() => 0);
  for (let w = 0; w < LEAGUE_WEEKS; w++) {
    const week = members.map((m) => m.weeks[w] ?? NO_WEEK);
    for (const { value } of CONTESTS) contestPoints(value, week).forEach((p, i) => { points[i] += p; });
  }
  return members
    .map((member, i) => ({
      member, points: points[i],
      total: member.weeks.reduce((a, b) => ({ distanceM: a.distanceM + b.distanceM, durationS: a.durationS + b.durationS, runs: a.runs + b.runs }), NO_WEEK),
    }))
    .sort((a, b) => b.points - a.points || b.total.distanceM - a.total.distanceM || b.total.runs - a.total.runs)
    .map((row, i) => ({ ...row, place: i + 1 }));
}

/** Quantos sobem e quantos caem por temporada. */
export const movesIn = (people: number): number => (people >= 10 ? 2 : 1);

type Mover = Player & { id: string; series: Series; state: MemberState };
const gone = (m: Mover) => m.state === 'left' || m.state === 'deleted';

/** Quem sobe e quem cai se a temporada acabar agora. Quem saiu da Série A ocupa uma das vagas do rebaixamento. */
export function leagueZones<M extends Mover>(members: M[]): { up: Set<string>; down: Set<string> } {
  const at = (series: Series) => leagueTable(members.filter((m) => m.series === series)).map((r) => r.member);
  const single = at(0).filter((m) => !gone(m));
  if (single.length > 0) {
    return { up: new Set(), down: new Set(single.length >= MIN_LEAGUE ? single.slice(Math.ceil(single.length / 2)).map((m) => m.id) : []) };
  }
  const [a, b] = [at(1), at(2)];
  const moves = movesIn(a.length + b.length);
  const stay = a.filter((m) => !gone(m));
  const drop = Math.max(0, moves - (a.length - stay.length));
  return {
    up: new Set(b.filter((m) => !gone(m)).slice(0, moves).map((m) => m.id)),
    down: new Set(drop > 0 ? stay.slice(-drop).map((m) => m.id) : []),
  };
}

/** Em que série cada pessoa que continua joga a temporada seguinte. `leaving` são os que pediram para sair. */
export function nextSeries<M extends Mover>(members: M[], leaving: Set<string>, newcomers: string[]): Map<string, Series> {
  const at = (series: Series) => leagueTable(members.filter((m) => m.series === series)).map((r) => r.member);
  const stays = (m: M) => !gone(m) && !leaving.has(m.id);
  const total = members.filter(stays).length + newcomers.length;
  const ids = (list: M[]) => list.map((m) => m.id);
  if (total < MIN_LEAGUE) return new Map([...ids(members.filter(stays)), ...newcomers].map((id) => [id, 0]));

  const single = ids(at(0).filter(stays));
  let order = [...single, ...newcomers];
  let top = Math.ceil(total / 2);
  if (single.length === 0) {
    const [a, b] = [at(1), at(2)];
    const moves = movesIn(a.length + b.length);
    const stay = a.filter(stays);
    const drop = Math.max(0, moves - (a.length - stay.length));
    const keep = stay.slice(0, stay.length - drop);
    const rest = b.filter(stays);
    const up = rest.slice(0, moves);
    order = [...ids(keep), ...ids(up), ...ids(stay.slice(stay.length - drop)), ...ids(rest.slice(moves)), ...newcomers];
    // Quem ganhou o acesso sobe, mesmo que a Série A fique com um a mais.
    top = Math.max(top, keep.length + up.length);
  }
  return new Map(order.map((id, i) => [id, i < top ? 1 : 2]));
}

/** Quantas pessoas faltam para começar. A partir da segunda temporada, basta o mínimo. */
export const leagueNeeds = (l: Pick<League, 'cycle' | 'size'>): number => (l.cycle === 1 ? l.size : MIN_LEAGUE);
/** Quem ocupa uma vaga: até o fim da temporada, isso inclui quem saiu no meio. */
export const seated = (l: Pick<League, 'members'>): LeagueMember[] => l.members.filter((m) => m.state !== 'invited');

/** Os feitos da temporada que merecem festa, para comemorar cada um uma vez só. */
export const leagueFeats = (leagues: League[]): string[] => leagues.flatMap((l) => {
  const mine = l.last?.rows.find((r) => r.me);
  if (!l.last || !mine || mine.points === 0) return [];
  if (mine.champion) return [`campeao:${l.id}:${l.last.cycle}`];
  return mine.series === 2 && mine.to === 1 ? [`acesso:${l.id}:${l.last.cycle}`] : [];
});
