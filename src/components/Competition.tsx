import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  DURATIONS, leaderOf, METRICS, metricsIn, score, standing, type Competition, type SingleMetric, type Totals,
} from '../lib/compete';
import { formatDuration, formatKm, formatPace } from '../lib/format';
import { colors, fonts } from '../theme';
import { T } from './ui';

export const metricLabel = (c: Pick<Competition, 'metric'>) => METRICS.find((m) => m.value === c.metric)?.label ?? '';
export const durationLabel = (c: Pick<Competition, 'days'>) =>
  c.days === 1 ? '1 dia' : (DURATIONS.find((d) => d.value === c.days)?.label ?? '');

export function metricValue(metric: SingleMetric, t: Totals): string {
  if (metric === 'distance') return `${formatKm(t.distanceM)} km`;
  if (metric === 'time') return formatDuration(t.durationS);
  return score('pace', t) > 0 ? `${formatPace(t.distanceM, t.durationS)}/km` : 'sem ritmo ainda';
}

export function timeLeft(c: Competition, now: Date): string {
  if (c.status === 'pending') return c.mine ? 'Esperando resposta' : 'Convite recebido';
  if (c.status === 'declined') return 'Convite recusado';
  if (c.status === 'finished' || !c.endsAt) return 'Terminou';
  const hours = (Date.parse(c.endsAt) - now.getTime()) / 3_600_000;
  if (hours <= 24) return hours <= 1 ? 'Termina em menos de 1 hora' : `Termina em ${Math.ceil(hours)} horas`;
  return `Faltam ${Math.ceil(hours / 24)} dias`;
}

export function resultText(c: Competition): string {
  const { leader, points } = standing(c.metric, c.me, c.them);
  const over = c.status === 'finished';
  const tally = c.metric === 'general' ? ` por ${Math.max(...points)} a ${Math.min(...points)}` : '';
  if (leader === 'tie') return over ? 'Terminou empatada' : 'Empatados';
  if (leader === 'me') return `${over ? 'Você venceu' : 'Você está na frente'}${tally}`;
  return `${c.opponent.name} ${over ? 'venceu' : 'está na frente'}${tally}`;
}

export function CompetitionRow({ competition: c }: { competition: Competition }) {
  const started = c.status === 'active' || c.status === 'finished';
  return (
    <Link href={{ pathname: '/competicao/[id]', params: { id: c.id } }} asChild>
      <Pressable style={styles.row}>
        <T style={{ fontFamily: fonts.bodyMedium }}>
          {metricLabel(c)} com {c.opponent.name}{c.silent ? ' (silenciosa)' : ''}
        </T>
        <T variant="soft">{started ? `${resultText(c)}. ` : ''}{timeLeft(c, new Date())}</T>
      </Pressable>
    </Link>
  );
}

/** Uma raia para cada pessoa; quem está na frente chega à linha. */
export function Race({ competition: c }: { competition: Competition }) {
  return (
    <View style={{ gap: 24 }}>
      {metricsIn(c.metric).map((metric) => {
        const best = Math.max(score(metric, c.me), score(metric, c.them));
        const leader = leaderOf(metric, c.me, c.them);
        return (
          <View key={metric} style={{ gap: 8 }}>
            <T variant="heading">{metricLabel({ metric })}</T>
            {([['Você', c.me, colors.track, 'me'], [c.opponent.name, c.them, '#7FA3DB', 'them']] as const).map(
              ([name, totals, color, who]) => (
                <View key={who}>
                  <View style={styles.laneText}>
                    <T style={{ flex: 1, fontFamily: leader === who ? fonts.bodyBold : fonts.body }} numberOfLines={1}>{name}</T>
                    <T variant="number" style={{ fontSize: 22, lineHeight: 28 }}>{metricValue(metric, totals)}</T>
                  </View>
                  <View style={styles.lane}>
                    <View style={[styles.runner, { width: `${best > 0 ? (score(metric, totals) / best) * 100 : 0}%`, backgroundColor: color }]} />
                  </View>
                </View>
              ),
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  laneText: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  lane: { height: 16, backgroundColor: colors.line, borderRightWidth: 4, borderRightColor: colors.finish },
  runner: { height: 16, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
});
