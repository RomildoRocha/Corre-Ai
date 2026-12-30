import type { League, Opinion } from './league';
import type { Result } from './medals';
import type { Receipt, SupportPage } from './support';
import type { Helping } from './weekly';

export type Metric = 'distance' | 'time' | 'pace' | 'general';
export type SingleMetric = Exclude<Metric, 'general'>;
export type Totals = {
  distanceM: number;
  durationS: number;
  count: number;
  /** Quantas dessas corridas não vieram do GPS. */
  manual?: number;
};

export type Visibility = 'public' | 'handle' | 'private';
export type PlaceVisibility = 'everyone' | 'friends';
export type Profile = {
  handle: string;
  name: string;
  allowSilent: boolean;
  visibility: Visibility;
  city: string;
  state: string;
  placeVisibility: PlaceVisibility;
  photoVisibility: PlaceVisibility;
  /** O id da foto, para o endereço dela; null sem foto. */
  photo: string | null;
};
export type Person = {
  handle: string;
  name: string;
  /** Cidade e estado, só quando a pessoa deixa você ver. */
  place?: string;
  /** O id da foto, só quando a pessoa tem uma e deixa você ver. */
  photo?: string;
  /** Se a pessoa é da Elite: a foto dela ganha a moldura. */
  elite?: boolean;
  /** Falta em quem ainda não abriu o app desde que o XP existe. */
  xp?: number;
};
export type Friend = Person & { allowsSilent: boolean; week: Totals; month: Totals; longestM: number };
export type Competition = {
  id: string;
  metric: Metric;
  days: number;
  silent: boolean;
  /** Se só valem corridas gravadas com GPS. */
  gpsOnly: boolean;
  /** Se fui eu que criei. */
  mine: boolean;
  status: 'pending' | 'declined' | 'active' | 'finished';
  opponent: Person;
  startsAt: string | null;
  endsAt: string | null;
  me: Totals;
  them: Totals;
};
export type GroupMember = Person & { me: boolean; creator: boolean; accepted: boolean; totals: Totals };
export type Group = {
  id: string;
  name: string;
  metric: Metric;
  days: number;
  gpsOnly: boolean;
  /** Se fui eu que criei. */
  mine: boolean;
  status: 'invited' | 'active' | 'finished';
  startsAt: string;
  endsAt: string;
  members: GroupMember[];
};
export const MAX_GROUP_FRIENDS = 19;

/** Um amigo correndo agora. Nunca onde. */
export type Running = { person: Person; minutes: number; /** Se já incentivei nesta corrida. */ cheered: boolean };
export type Reaction = 'clap' | 'fire' | 'strong';
export const REACTIONS: { kind: Reaction; emoji: string; label: string }[] = [
  { kind: 'clap', emoji: '👏', label: 'Aplaudir' },
  { kind: 'fire', emoji: '🔥', label: 'Arrasou' },
  { kind: 'strong', emoji: '💪', label: 'Força' },
];
export type FeedRun = {
  id: string; run: string; reactions: Partial<Record<Reaction, number>>; myReaction: Reaction | null; person: Person; startedAt: string; distanceM: number; durationS: number; manual: boolean;
};
/** Quem me incentivou desde o último aviso. */
export type LiveReply = { cheers: string[] };

export type Social = {
  profile: Profile | null;
  friends: Friend[];
  /** Pedidos de amizade que recebi e que enviei. */
  incoming: Person[];
  outgoing: Person[];
  competitions: Competition[];
  groups: Group[];
  leagues: League[];
  /** Resultados que valem medalha. */
  results: Result[];
  blocked: Person[];
  /** Perfil suspenso: não aparece em buscas nem envia pedidos. */
  suspended: boolean;
  /** Denúncias abertas; null para quem não administra o app. */
  openReports: number | null;
  /** Chave pública para ativar as notificações. */
  pushKey: string | null;
  /** O código do meu link de convite. Quem entra por ele vira meu amigo na hora. */
  inviteCode: string | null;
  /** Quantas pessoas criaram o perfil pelo meu convite, e quantas delas já somaram 1 km com GPS. */
  invited: { joined: number; ran: number };
  xp: number;
  missions: Helping;
  /** Até quando vale a Elite dada por quem administra; null se não houve. */
  eliteUntil: string | null;
  /** Se a página de apoio está aberta. */
  support: boolean;
  /** Se meus amigos veem quando corro e minhas corridas recentes; null enquanto não respondi. */
  shareRuns: boolean | null;
  running: Running[];
  feed: FeedRun[];
  /** Nas minhas corridas. */
  reactions: { run: string; name: string; kind: Reaction }[];
};

/** O que aparece no perfil de alguém. Só os níveis, nunca as corridas que os trouxeram. */
export type PersonProfile = { person: Person; trophies: Record<string, number>; medals: Record<string, number> };

export type EliteGrant = { handle: string; name: string; until: string };
export type Administration = { support: SupportPage | null; receipts: Receipt[]; elite: EliteGrant[]; opinions: Opinion[] };

export type SocialAction =
  | { action: 'state' }
  | ({ action: 'saveProfile'; invite?: string } & Omit<Profile, 'photo'>)
  /** JPEG em base64; null tira a foto. */
  | { action: 'setPhoto'; image: string | null }
  | { action: 'removePhoto'; handle: string }
  /** Só para quem administra. Zero meses encerra. */
  | { action: 'grantElite'; handle: string; months: number }
  | { action: 'saveSupport'; page: SupportPage }
  | { action: 'addReceipt'; cents: number }
  | { action: 'removeReceipt'; id: string }
  | { action: 'acceptInvite'; code: string }
  | { action: 'renewInvite' }
  | { action: 'shareRuns'; share: boolean }
  | { action: 'cheer'; handle: string }
  | { action: 'react'; handle: string; run: string; kind: Reaction | null }
  | { action: 'deleteProfile' }
  | { action: 'requestFriend'; handle: string }
  | { action: 'answerFriend'; handle: string; accept: boolean }
  | { action: 'removeFriend'; handle: string }
  | { action: 'createCompetition'; handle: string; metric: Metric; days: number; silent: boolean; gpsOnly: boolean; startsAt: string }
  | { action: 'answerCompetition'; id: string; accept: boolean; startsAt: string }
  | { action: 'removeCompetition'; id: string }
  | { action: 'createGroup'; name: string; handles: readonly string[]; metric: Metric; days: number; gpsOnly: boolean; startsAt: string }
  | { action: 'answerGroup'; id: string; accept: boolean }
  | { action: 'leaveGroup'; id: string }
  | { action: 'createLeague'; name: string; size: number; handles: readonly string[] }
  | { action: 'inviteLeague'; id: string; handles: readonly string[] }
  | { action: 'answerLeague'; id: string; accept: boolean }
  | { action: 'resizeLeague'; id: string; size: number }
  /** Com a temporada em andamento, vale no fim dela. `stay` desiste de sair; `now` para de mostrar os dados na hora. */
  | { action: 'leaveLeague'; id: string; stay?: boolean; now?: boolean }
  | { action: 'muteLeague'; id: string; muted: boolean }
  | { action: 'sendOpinion'; text: string }
  | { action: 'removeOpinion'; id: string }
  | { action: 'block'; handle: string }
  | { action: 'unblock'; handle: string }
  | { action: 'report'; handle: string; reason: ReportReason; details: string; block: boolean }
  | { action: 'closeReport'; id: string }
  | { action: 'setSuspended'; handle: string; suspended: boolean }
  | { action: 'subscribe'; endpoint: string; p256dh: string; auth: string }
  | { action: 'unsubscribe'; endpoint: string }
  | { action: 'testPush' };

export const METRICS: { value: Metric; label: string; detail: string }[] = [
  { value: 'distance', label: 'Distância', detail: 'Vence quem correr mais quilômetros. Diferença de até 1% é empate técnico.' },
  { value: 'time', label: 'Tempo de atividade', detail: 'Vence quem passar mais tempo correndo.' },
  { value: 'pace', label: 'Ritmo', detail: 'Vence o melhor ritmo médio, a partir de 1 km corrido no período. Diferença de até 1% é empate técnico.' },
  { value: 'general', label: 'Geral', detail: 'Distância, tempo e ritmo valem um ponto cada. Vence quem fizer mais pontos. Em distância e ritmo, diferença de até 1% é empate, sem ponto.' },
];
export const DURATIONS: { value: number; label: string }[] = [
  { value: 1, label: 'Só hoje' },
  { value: 3, label: '3 dias' },
  { value: 7, label: '1 semana' },
  { value: 30, label: '1 mês' },
];

export const VISIBILITIES: { value: Visibility; label: string; detail: string }[] = [
  {
    value: 'public', label: 'Todos',
    detail: 'Seu nome e seu @ ficam na lista de pessoas do Corre Aí, que qualquer pessoa com perfil no app pode ver.',
  },
  { value: 'handle', label: 'Quem souber meu @', detail: 'Você só aparece para quem digitar seu @ completo. Você fica fora da lista de pessoas.' },
  { value: 'private', label: 'Ninguém', detail: 'Você não aparece na lista nem na busca. Para ter amigos novos, é você quem envia o pedido.' },
];

export type ReportReason = 'name' | 'photo' | 'impersonation' | 'harassment' | 'cheating' | 'other';
export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: 'name', label: 'Nome ofensivo' },
  { value: 'photo', label: 'Foto imprópria' },
  { value: 'impersonation', label: 'Finge ser outra pessoa' },
  { value: 'harassment', label: 'Assédio ou incômodo' },
  { value: 'cheating', label: 'Corridas falsas' },
  { value: 'other', label: 'Outro motivo' },
];
export type Report = {
  id: string; reason: ReportReason; details: string; createdAt: string;
  /** O perfil denunciado, como está agora e como estava na hora. */
  person: Person; seenAs: Person; reporter: Person;
};
export type Reports = { reports: Report[]; suspended: Person[] };

export const MIN_SEARCH = 3;
export type People = { people: Person[]; more: boolean };

export const MIN_PACE_DISTANCE_M = 1000;

/** Tira o @ e padroniza. Null se não for um @ possível. */
export function normalizeHandle(text: string): string | null {
  const handle = text.trim().replace(/^@/, '').toLowerCase();
  return /^[a-z0-9_.]{3,20}$/.test(handle) ? handle : null;
}

/** Quanto maior, melhor. No ritmo, é a velocidade; zero se ainda não vale. */
export function score(metric: SingleMetric, t: Totals): number {
  if (metric === 'distance') return t.distanceM;
  if (metric === 'time') return t.durationS;
  return t.distanceM >= MIN_PACE_DISTANCE_M && t.durationS > 0 ? t.distanceM / t.durationS : 0;
}

export type Leader = 'me' | 'them' | 'tie';
const compare = (a: number, b: number): Leader => (a === b ? 'tie' : a > b ? 'me' : 'them');

/** Distância e ritmo vêm do GPS, que erra: uma diferença menor que isso não decide nada. O tempo vem do relógio. */
export const TIE_MARGIN = 0.01;
const margin = (metric: SingleMetric) => (metric === 'time' ? 0 : TIE_MARGIN);
const beats = (metric: SingleMetric, a: number, b: number) => a - b > a * margin(metric);

export function leaderOf(metric: SingleMetric, me: Totals, them: Totals): Leader {
  const [a, b] = [score(metric, me), score(metric, them)];
  return beats(metric, a, b) ? 'me' : beats(metric, b, a) ? 'them' : 'tie';
}

/** Empate que só existe por causa da margem: os números são diferentes. */
export const technicalTie = (metric: SingleMetric, me: Totals, them: Totals): boolean =>
  leaderOf(metric, me, them) === 'tie' && score(metric, me) !== score(metric, them);

/** Metros que faltam para eu sair do empate na distância, arredondados para cima de 10 em 10. */
export const metersToLead = (me: Totals, them: Totals): number =>
  Math.max(10, Math.ceil((them.distanceM / (1 - TIE_MARGIN) - me.distanceM) / 10) * 10);

export const metricsIn = (metric: Metric): SingleMetric[] =>
  metric === 'general' ? ['distance', 'time', 'pace'] : [metric];

export function standing(metric: Metric, me: Totals, them: Totals): { leader: Leader; points: [me: number, them: number] } {
  const leaders = metricsIn(metric).map((m) => leaderOf(m, me, them));
  const points: [number, number] = [
    leaders.filter((l) => l === 'me').length,
    leaders.filter((l) => l === 'them').length,
  ];
  return { leader: compare(points[0], points[1]), points };
}

export type Ranked<M> = M & {
  /** Null para quem ainda não pontuou. */
  place: number | null;
  /** Só na competição geral: um ponto por pessoa superada em cada métrica. */
  points: number | null;
};

/**
 * Placar de um grupo, do primeiro ao último. Empatados dividem a colocação, e a margem do
 * empate técnico conta a partir do melhor de cada colocação, para não se esticar de um em um.
 */
export function rank<M extends { totals: Totals }>(metric: Metric, members: M[]): Ranked<M>[] {
  const beaten = (single: SingleMetric, m: M) =>
    members.filter((other) => beats(single, score(single, m.totals), score(single, other.totals))).length;
  const valued = members.map((member) => ({
    member,
    value: metric === 'general'
      ? metricsIn(metric).reduce((sum, single) => sum + beaten(single, member), 0)
      : score(metric, member.totals),
    ran: metric === 'general' ? member.totals.distanceM > 0 : score(metric, member.totals) > 0,
  }));
  const ahead = (a: number, b: number) => (metric === 'general' ? a > b : beats(metric, a, b));
  let best = { value: 0, place: 1 };
  return valued
    .sort((a, b) => Number(b.ran) - Number(a.ran) || b.value - a.value)
    .map(({ member, value, ran }, i) => {
      if (i === 0 || ahead(best.value, value)) best = { value, place: i + 1 };
      return { ...member, place: ran ? best.place : null, points: metric === 'general' ? value : null };
    });
}

/** Meia-noite de hoje no fuso de quem está usando: corridas de hoje cedo também contam. */
export function startOfToday(now: Date): string {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
}

export const metricLabel = (c: Pick<Competition, 'metric'>) => METRICS.find((m) => m.value === c.metric)?.label ?? '';
export const durationLabel = (c: Pick<Competition, 'days'>) =>
  c.days === 1 ? '1 dia' : (DURATIONS.find((d) => d.value === c.days)?.label ?? '');

export function resultText(
  c: Pick<Competition, 'metric' | 'status' | 'me' | 'them'> & { opponent: Pick<Person, 'name'> },
): string {
  const { leader, points } = standing(c.metric, c.me, c.them);
  const over = c.status === 'finished';
  const tally = c.metric === 'general' ? ` por ${Math.max(...points)} a ${Math.min(...points)}` : '';
  if (leader === 'tie' && c.metric !== 'general' && technicalTie(c.metric, c.me, c.them)) {
    return over ? 'Terminou em empate técnico' : 'Empate técnico';
  }
  if (leader === 'tie') return over ? 'Terminou empatada' : 'Empatados';
  if (leader === 'me') return `${over ? 'Você venceu' : 'Você está na frente'}${tally}`;
  return `${c.opponent.name} ${over ? 'venceu' : 'está na frente'}${tally}`;
}

/** A diferença entre duas pessoas, de 0, empatadas, a 1. Na competição geral, vale a distância. */
function gap(metric: Metric, me: Totals, them: Totals): number {
  const by = metric === 'general' ? 'distance' : metric;
  const best = Math.max(score(by, me), score(by, them));
  return best > 0 ? Math.abs(score(by, me) - score(by, them)) / best : 1;
}

/** A competição em andamento com a menor diferença entre mim e outra pessoa. No empate, a que acaba antes. */
export function closestContest({ competitions, groups }: Pick<Social, 'competitions' | 'groups'>): { duel?: Competition; group?: Group } | null {
  const all = [
    ...competitions.filter((c) => c.status === 'active').map((duel) => ({ duel, gap: gap(duel.metric, duel.me, duel.them), endsAt: duel.endsAt ?? '' })),
    ...groups.filter((g) => g.status === 'active').map((group) => {
      const me = group.members.find((m) => m.me);
      const rivals = group.members.filter((m) => !m.me && m.accepted);
      return { group, gap: me ? Math.min(1, ...rivals.map((m) => gap(group.metric, me.totals, m.totals))) : 1, endsAt: group.endsAt };
    }),
  ];
  return all.sort((a, b) => a.gap - b.gap || (a.endsAt < b.endsAt ? -1 : 1))[0] ?? null;
}
