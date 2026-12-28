import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { metricLabel, rank, score, technicalTie, type Group } from '../lib/compete';
import { colors, fonts } from '../theme';
import { metricValue, timeUntil } from './Competition';
import { LevelTag } from './Level';
import { ManualSeal } from './ManualSeal';
import { T } from './ui';

export function groupStanding(g: Group): string {
  const mine = rank(g.metric, g.members.filter((m) => m.accepted)).find((m) => m.me);
  if (!mine || mine.place === null) return 'Você ainda não pontuou';
  return g.status === 'finished' ? `Você ficou em ${mine.place}º lugar` : `Você está em ${mine.place}º lugar`;
}
export const groupTime = (g: Group) => (g.status === 'finished' ? 'Terminou' : timeUntil(g.endsAt, new Date()));

export function GroupRow({ group: g }: { group: Group }) {
  return (
    <Link href={{ pathname: '/grupo/[id]', params: { id: g.id } }} asChild>
      <Pressable style={styles.row}>
        <T style={{ fontFamily: fonts.bodyMedium }}>{g.name}</T>
        <T variant="soft">{groupStanding(g)}. {groupTime(g)}</T>
      </Pressable>
    </Link>
  );
}

/** Uma raia por pessoa, na ordem do placar. */
export function Ranking({ group: g }: { group: Group }) {
  const joined = rank(g.metric, g.members.filter((m) => m.accepted));
  const waiting = g.members.filter((m) => !m.accepted);
  const value = (m: (typeof joined)[number]) => (g.metric === 'general' ? (m.points ?? 0) : score(g.metric, m.totals));
  const best = Math.max(...joined.map(value));
  const tied = (m: (typeof joined)[number]) => {
    const { metric } = g;
    return metric !== 'general' && m.place !== null && joined.some((o) => o.place === m.place && technicalTie(metric, m.totals, o.totals));
  };
  return (
    <View style={{ gap: 18 }}>
      {joined.map((m, i) => (
        <View key={m.handle || i} style={styles.person}>
          <T variant="number" style={styles.place}>{m.place === null ? '–' : `${m.place}º`}</T>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.head}>
              <View style={styles.who}>
                <T style={{ flexShrink: 1, fontFamily: m.me ? fonts.bodyBold : fonts.body }} numberOfLines={1}>{m.me ? 'Você' : m.name}</T>
                <LevelTag xp={m.xp} />
              </View>
              <ManualSeal count={m.totals.manual ?? 0} />
              <T variant="number" style={{ fontSize: 22, lineHeight: 28 }}>
                {g.metric === 'general' ? `${m.points} ${m.points === 1 ? 'ponto' : 'pontos'}` : metricValue(g.metric, m.totals)}
              </T>
            </View>
            <View style={styles.lane}>
              <View style={[styles.runner, { width: `${best > 0 ? (value(m) / best) * 100 : 0}%`, backgroundColor: m.me ? colors.track : colors.trackSoft }]} />
            </View>
            {tied(m) && <T variant="soft">Empate técnico</T>}
            {g.metric === 'general' && (
              <T variant="soft">
                {(['distance', 'time', 'pace'] as const).map((k) => metricValue(k, m.totals)).join(', ')}
              </T>
            )}
          </View>
        </View>
      ))}
      {waiting.length > 0 && g.status !== 'finished' && (
        <T variant="soft">Ainda não {waiting.length === 1 ? 'respondeu' : 'responderam'}: {waiting.map((m) => m.name).join(', ')}</T>
      )}
      <T variant="soft">{metricLabel(g)}{g.gpsOnly ? ', só corridas gravadas com GPS' : ''}.{joined.some(tied) && ' Quem fica a até 1% do melhor divide a colocação, porque o GPS tem margem de erro.'} O placar muda quando cada um sincroniza as corridas.</T>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  person: { flexDirection: 'row', gap: 12 },
  place: { width: 40, fontSize: 30, lineHeight: 34 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  who: { flex: 1, flexDirection: 'row', gap: 8 },
  lane: { height: 16, backgroundColor: colors.line, borderRightWidth: 4, borderRightColor: colors.finish },
  runner: { height: 16, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
});
