import { Link } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { formatKmShort, formatPace } from '../lib/format';
import {
  CONTESTS, contestPoints, leagueEnd, leagueNeeds, leagueTable, leagueWeek, leagueZones, LEAGUE_WEEKS, NO_WEEK, seated, SERIES_NAMES,
  type Contest, type League, type LeagueMember, type Series, type Standing, type WeekSum,
} from '../lib/league';
import { CROWN } from '../lib/mark';
import { useAction } from '../lib/social';
import { colors, fonts } from '../theme';
import { Avatar } from './Avatar';
import { Seal } from './ManualSeal';
import { Button, Check, ErrorText, T } from './ui';

export const TEST_NOTICE = 'A liga está em teste. As regras e a pontuação podem mudar de uma temporada para a outra, mas nunca no meio.';
export const STAY_RULE = 'Entendo que só posso sair ao fim da temporada (4 semanas)';

const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const pad = (n: number) => String(n).padStart(2, '0');
/** As temporadas viram sempre à meia-noite de Brasília, em qualquer fuso. */
const inBrasilia = (iso: string) => new Date(Date.parse(iso) - 3 * 3_600_000);
export const leagueDate = (iso: string): string => {
  const d = inBrasilia(iso);
  return `${WEEKDAYS[d.getUTCDay()]}, ${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}`;
};
/** O último minuto que vale: 23:59 do domingo, e não a meia-noite da segunda, que confunde o dia. */
export const seasonEnd = (startsAt: string): string => {
  const d = inBrasilia(new Date(leagueEnd(startsAt).getTime() - 1).toISOString());
  return `A temporada acaba em: ${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)} às ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};

export const pointsText = (n: number): string => `${n} ${n === 1 ? 'ponto' : 'pontos'}`;
export const inTable = (l: League, series: Series): LeagueMember[] => l.members.filter((m) => m.state !== 'invited' && m.state !== 'next' && m.series === series);
export const mySeries = (l: League): Series => l.members.find((m) => m.me)?.series ?? 0;

export function leagueTime(l: League): string {
  if (l.status === 'waiting') {
    const missing = leagueNeeds(l) - seated(l).length;
    return `${missing === 1 ? 'Falta 1 pessoa' : `Faltam ${missing} pessoas`} para começar`;
  }
  if (!l.startsAt) return '';
  if (l.status === 'scheduled') return `Começa na ${leagueDate(l.startsAt)}`;
  if (l.status === 'closing') return `Temporada ${l.cycle} encerrada. O resultado sai depois das 9h, quando todos tiverem tempo de sincronizar`;
  return `Temporada ${l.cycle}, semana ${leagueWeek(l.startsAt, new Date()) + 1} de ${LEAGUE_WEEKS}`;
}

export function LeagueName({ name }: { name: string }) {
  return (
    <View style={{ gap: 6, alignItems: 'flex-start' }}>
      <T variant="title" accessibilityRole="header">{name}</T>
      <TestTag />
    </View>
  );
}

export const TestTag = () => <View style={{ flexDirection: 'row' }}><Seal text="Em teste" /></View>;

export function LeagueRow({ league: l }: { league: League }) {
  const mine = l.status === 'active' || l.status === 'closing' ? leagueTable(inTable(l, mySeries(l))).find((r) => r.member.me) : undefined;
  return (
    <Link href={{ pathname: '/liga/[id]', params: { id: l.id } }} asChild>
      <Pressable style={styles.link}>
        <View style={styles.name}>
          <T style={{ flexShrink: 1, fontFamily: fonts.bodyMedium }}>{l.name}</T>
          <TestTag />
        </View>
        <T variant="soft">
          {mine && `Você está em ${mine.place}º${mySeries(l) ? ` na ${SERIES_NAMES[mySeries(l)]}` : ''}, com ${pointsText(mine.points)}. `}{leagueTime(l)}.{l.status === 'active' && l.startsAt ? ` ${seasonEnd(l.startsAt)}.` : ''}
        </T>
      </Pressable>
    </Link>
  );
}

export function LeagueInvite({ league: l }: { league: League }) {
  const { run, busy, error } = useAction();
  const [agreed, setAgreed] = useState(false);
  const here = l.members.filter((m) => m.state !== 'invited');
  return (
    <View style={styles.invite}>
      <T style={{ fontFamily: fonts.bodyBold }}>{here[0]?.name ?? 'Um amigo'} chamou você para a liga “{l.name}”</T>
      <TestTag />
      <T>
        Um campeonato de {l.size} pessoas, em temporadas de {LEAGUE_WEEKS} semanas. Toda semana, valem pontos os quilômetros, o número de corridas e o ritmo.
      </T>
      <T variant="soft">
        Já {here.length === 1 ? 'entrou' : 'entraram'} {here.length} de {l.size}: {here.map((m) => m.name).join(', ')}. Se você entrar, os participantes veem seu nome e suas somas de cada semana.
      </T>
      <T variant="soft">{TEST_NOTICE}</T>
      <Link href="/liga/como" style={styles.more}>Como funciona a liga</Link>
      <Check label={STAY_RULE} checked={agreed} onChange={setAgreed} />
      <ErrorText>{error}</ErrorText>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Button kind="secondary" label="Recusar" disabled={busy} onPress={() => void run({ action: 'answerLeague', id: l.id, accept: false })} /></View>
        <View style={{ flex: 1 }}><Button label="Entrar" disabled={busy || !agreed} onPress={() => void run({ action: 'answerLeague', id: l.id, accept: true })} /></View>
      </View>
    </View>
  );
}

const Crown = ({ size = 17 }: { size?: number }) => <View style={{ width: size, height: size, flexShrink: 0 }}><Svg width={size} height={size} viewBox="6 8 36 34" aria-hidden><Path d={CROWN} fill={colors.finish} /></Svg></View>;

/** Quem saiu ou apagou a conta: uma pessoa qualquer, sem foto nem inicial. */
function Nobody({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 50 50" aria-hidden>
      <Circle cx={25} cy={25} r={25} fill={colors.trackEmpty} />
      <Circle cx={25} cy={20} r={8} fill={colors.inkSoft} />
      <Path d="M10 41C11 32 17 30 25 30S39 32 40 41A25 25 0 0 1 10 41z" fill={colors.inkSoft} />
    </Svg>
  );
}

type Who = Pick<LeagueMember, 'name' | 'photo' | 'elite' | 'me'> & { absent: boolean };
export const whoIs = (m: LeagueMember): Who => ({ name: m.name, photo: m.photo, elite: m.elite, me: m.me, absent: m.state === 'left' || m.state === 'deleted' });

/** O cartão de uma pessoa. Quem é da Elite tem o fundo escuro e a coroa; quem não joga mais fica apagado. */
export function PersonCard({ who, label, zone, before, children }: { who: Who; label: string; /** A cor da faixa; null guarda o lugar dela, para alinhar com os outros cartões. */ zone?: string | null; before?: (color: string) => ReactNode; children: (color: string) => ReactNode }) {
  const elite = who.elite === true;
  const color = elite ? colors.surface : colors.ink;
  return (
    <View style={styles.row} accessible accessibilityLabel={label}>
      {zone !== undefined && <View style={[styles.zone, zone !== null && { backgroundColor: zone }]} />}
      <View style={[styles.card, elite ? styles.elite : who.me && styles.me, who.absent && { opacity: 0.5 }]}>
        {before?.(color)}
        {who.absent ? <Nobody size={32} /> : <Avatar name={who.name} photo={who.photo} elite={who.elite} size={32} />}
        <View style={styles.person}>
          {/* No cartão escuro, a etiqueta clara mostra qual é o meu. */}
          <View style={[styles.label, who.me && elite && styles.you]}>
            <T maxFontSizeMultiplier={1.2} numberOfLines={2} style={[styles.who, { color: who.me && elite ? colors.ink : color }]}>{who.me ? 'Você' : who.name}</T>
          </View>
          {elite && <Crown />}
        </View>
        {children(color)}
      </View>
    </View>
  );
}

const paceOf = (w: WeekSum) => (w.runs > 0 ? formatPace(w.distanceM, w.durationS) : '-');
const runsText = (n: number) => `${n} ${n === 1 ? 'corrida' : 'corridas'}`;

/** A tabela de uma série, com quem está na zona de cair ou de subir. */
export function LeagueTable({ league: l, series }: { league: League; series: Series }) {
  const rows = leagueTable(inTable(l, series));
  const zones = leagueZones(l.members.filter((m) => m.state !== 'invited' && m.state !== 'next'));
  // Antes da primeira corrida, ninguém está em primeiro nem caindo.
  const playing = rows.some((r) => r.points > 0);
  const best = rows.find((r) => !whoIs(r.member).absent);
  const top = series !== 2 && best && best.points > 0 ? best.member.id : null;
  const falls = playing && rows.some((r) => zones.down.has(r.member.id));
  const rises = playing && rows.some((r) => zones.up.has(r.member.id));
  const cell = (text: string, width: number, color: string, strong = false) => (
    <T variant={strong ? 'number' : 'body'} maxFontSizeMultiplier={1.1} numberOfLines={1} style={[styles.cell, { width, color }, strong && styles.points]}>{text}</T>
  );
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 6 }}>
        <View style={styles.header} aria-hidden importantForAccessibility="no-hide-descendants">
          {([['Pts', COLUMNS.points], ['Km', COLUMNS.km], ['Corr.', COLUMNS.runs], ['Ritmo', COLUMNS.pace]] as const).map(([text, width]) => (
            <T key={text} variant="soft" maxFontSizeMultiplier={1.1} style={[styles.title, { width }]}>{text}</T>
          ))}
        </View>
        {rows.map(({ member: m, place, points, total }) => {
          const fate = m.id === top ? 'campeão por enquanto' : falls && zones.down.has(m.id) ? 'zona de rebaixamento' : rises && zones.up.has(m.id) ? 'zona de acesso' : '';
          return (
            <PersonCard
              key={m.id} who={whoIs(m)}
              zone={m.id === top ? colors.finish : falls && zones.down.has(m.id) ? colors.danger : rises && zones.up.has(m.id) ? colors.track : null}
              label={`${place}º, ${m.me ? 'Você' : m.name}${m.elite ? ', da Elite' : ''}: ${pointsText(points)}, ${formatKmShort(total.distanceM)} km, ${runsText(total.runs)}, ritmo ${paceOf(total)}${fate && `, ${fate}`}`}
              before={(color) => <T variant="number" maxFontSizeMultiplier={1.1} style={[styles.place, { color }]}>{place}</T>}>
              {(color) => (
                <>
                  {cell(String(points), COLUMNS.points, color, true)}
                  {cell(formatKmShort(total.distanceM), COLUMNS.km, color)}
                  {cell(String(total.runs), COLUMNS.runs, color)}
                  {cell(paceOf(total), COLUMNS.pace, color)}
                </>
              )}
            </PersonCard>
          );
        })}
      </View>
      <View style={styles.legend}>
        {top && <Key color={colors.finish} text="Campeão por enquanto" />}
        {falls && <Key color={colors.danger} text={series === 0 ? 'Começa na Série B' : 'Cai para a Série B'} />}
        {rises && <Key color={colors.track} text="Sobe para a Série A" />}
        {rows.some((r) => r.member.elite) && <View style={styles.key}><View style={styles.crownKey}><Crown size={14} /></View><T variant="soft">Da Elite</T></View>}
      </View>
    </View>
  );
}

function Key({ color, text }: { color: string; text: string }) {
  return <View style={styles.key}><View style={[styles.swatch, { backgroundColor: color }]} /><T variant="soft">{text}</T></View>;
}

/** O que falta para passar quem está na frente, ou a folga de quem lidera. */
export function chase(rows: Standing<LeagueMember>[]): string {
  const at = rows.findIndex((r) => r.member.me);
  const me = rows[at];
  if (!me) return '';
  if (me.points === 0) return 'Sua primeira corrida de 1 km ou mais já vale pontos.';
  const near = at === 0 ? rows[1] : rows[at - 1];
  if (!near) return '';
  const gap = Math.abs(near.points - me.points);
  const name = near.member.state === 'left' ? 'quem saiu' : near.member.state === 'deleted' ? 'a conta excluída' : near.member.name;
  if (at === 0) return gap === 0 ? `Empate em pontos com ${name}. Você tem mais km.` : `${pointsText(gap)} de vantagem sobre ${name}.`;
  return gap === 0 ? `Os mesmos pontos de ${name}, que tem mais km.` : `${gap === 1 ? 'Falta' : 'Faltam'} ${pointsText(gap)} para alcançar ${name}.`;
}

const RESULT: Record<Contest, (w: WeekSum) => string> = {
  distance: (w) => `${formatKmShort(w.distanceM)} km`,
  runs: (w) => String(w.runs),
  pace: (w) => `${paceOf(w)} /km`,
};
const HINTS: Record<Contest, string> = {
  distance: 'Ganha quem soma mais. Toda corrida de 1 km ou mais entra.',
  runs: 'Ganha quem corre em mais dias. Duas corridas no mesmo dia contam como uma.',
  pace: 'Ganha a média mais rápida da semana. Só disputa quem somou 3 km ou mais.',
};

/** As três disputas de uma semana, e quantos pontos cada pessoa está levando. */
export function WeekContests({ members, week }: { members: LeagueMember[]; week: number }) {
  const sums = members.map((m) => m.weeks[week] ?? NO_WEEK);
  return CONTESTS.map(({ value, label }) => {
    const points = contestPoints(value, sums);
    const rows = members.map((m, i) => ({ m, sum: sums[i], points: points[i] }))
      .sort((a, b) => b.points - a.points || (value === 'pace' ? a.sum.durationS / a.sum.distanceM - b.sum.durationS / b.sum.distanceM : value === 'runs' ? b.sum.runs - a.sum.runs : 0) || b.sum.distanceM - a.sum.distanceM);
    return (
      <View key={value} style={{ gap: 8 }}>
        <View>
          <T variant="heading">{label}</T>
          <T variant="soft">{HINTS[value]}</T>
        </View>
        <View style={{ gap: 6 }}>
          {rows.map(({ m, sum, points: won }) => {
            const result = sum.runs === 0 ? 'Não correu' : value === 'pace' && won === 0 ? 'Menos de 3 km' : RESULT[value](sum);
            return (
              <PersonCard key={m.id} who={whoIs(m)} label={`${m.me ? 'Você' : m.name}: ${result}, ${pointsText(won)}`}>
                {(color) => (
                  <>
                    <T maxFontSizeMultiplier={1.2} style={{ color }}>{result}</T>
                    <View style={[styles.gain, won === 5 && { backgroundColor: colors.finish }, won === 0 && { opacity: 0.6 }]}>
                      <T variant="number" maxFontSizeMultiplier={1.1} style={{ fontSize: 18, lineHeight: 24, color: colors.ink }}>{won > 0 ? `+${won}` : '0'}</T>
                    </View>
                  </>
                )}
              </PersonCard>
            );
          })}
        </View>
      </View>
    );
  });
}

const COLUMNS = { points: 28, km: 42, runs: 32, pace: 40 };
const styles = StyleSheet.create({
  link: { gap: 2, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  name: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  invite: { padding: 16, gap: 10, borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.finish },
  more: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 8 },
  row: { flexDirection: 'row', gap: 4 },
  zone: { width: 6, borderRadius: 3 },
  card: { flex: 1, minWidth: 0, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8, paddingRight: 10, borderRadius: 12, backgroundColor: colors.surface },
  me: { backgroundColor: colors.trackEmpty },
  elite: { backgroundColor: colors.ink },
  person: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { flexShrink: 1, minWidth: 0 },
  who: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 18 },
  you: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.surface },
  place: { width: 20, fontSize: 20, lineHeight: 26, textAlign: 'center' },
  header: { flexDirection: 'row', justifyContent: 'flex-end', gap: 6, paddingRight: 10 },
  title: { textAlign: 'right', fontSize: 14, lineHeight: 18 },
  cell: { textAlign: 'right', fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums'] },
  points: { fontSize: 20, lineHeight: 26 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 14, borderRadius: 4 },
  crownKey: { width: 20, height: 20, borderRadius: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink },
  gain: { width: 38, alignItems: 'center', borderRadius: 7, backgroundColor: colors.trackEmpty },
});
