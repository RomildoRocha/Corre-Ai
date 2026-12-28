import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  leaderOf, metersToLead, metricLabel, metricsIn, resultText, score, technicalTie, type Competition, type SingleMetric, type Totals,
} from '../lib/compete';
import { formatDuration, formatKm, formatPace } from '../lib/format';
import { colors, fonts } from '../theme';
import { useSocial } from '../lib/social';
import { LevelTag } from './Level';
import { ManualSeal } from './ManualSeal';
import { T } from './ui';

export function metricValue(metric: SingleMetric, t: Totals): string {
  if (metric === 'distance') return `${formatKm(t.distanceM)} km`;
  if (metric === 'time') return formatDuration(t.durationS);
  return score('pace', t) > 0 ? `${formatPace(t.distanceM, t.durationS)}/km` : 'sem ritmo ainda';
}

const formatMeters = (m: number) => (m < 1000 ? `${m} m` : `${formatKm(m)} km`);

export function timeLeft(c: Competition, now: Date): string {
  if (c.status === 'pending') return c.mine ? 'Esperando resposta' : 'Convite recebido';
  if (c.status === 'declined') return 'Convite recusado';
  if (c.status === 'finished' || !c.endsAt) return 'Terminou';
  return timeUntil(c.endsAt, now);
}

export function timeUntil(endsAt: string, now: Date): string {
  const hours = (Date.parse(endsAt) - now.getTime()) / 3_600_000;
  if (hours <= 24) return hours <= 1 ? 'Termina em menos de 1 hora' : `Termina em ${Math.ceil(hours)} horas`;
  return `Faltam ${Math.ceil(hours / 24)} dias`;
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
  const { social } = useSocial();
  return (
    <View style={{ gap: 24 }}>
      {metricsIn(c.metric).map((metric, i) => {
        const best = Math.max(score(metric, c.me), score(metric, c.them));
        const leader = leaderOf(metric, c.me, c.them);
        return (
          <View key={metric} style={{ gap: 8 }}>
            <T variant="heading">{metricLabel({ metric })}</T>
            {([['Você', c.me, colors.track, 'me'], [c.opponent.name, c.them, colors.trackSoft, 'them']] as const).map(
              ([name, totals, color, who]) => (
                <View key={who}>
                  <View style={styles.laneText}>
                    <View style={styles.who}>
                      <T style={{ flexShrink: 1, fontFamily: leader === who ? fonts.bodyBold : fonts.body }} numberOfLines={1}>{name}</T>
                      {i === 0 && <LevelTag xp={who === 'me' ? social?.xp : c.opponent.xp} />}
                    </View>
                    <ManualSeal count={totals.manual ?? 0} />
                    <T variant="number" style={{ fontSize: 22, lineHeight: 28 }}>{metricValue(metric, totals)}</T>
                  </View>
                  <View style={styles.lane}>
                    <View style={[styles.runner, { width: `${best > 0 ? (score(metric, totals) / best) * 100 : 0}%`, backgroundColor: color }]} />
                  </View>
                </View>
              ),
            )}
            {technicalTie(metric, c.me, c.them) && (
              <T variant="soft">
                Empate técnico: a diferença é de até 1%, dentro da margem de erro do GPS.
                {metric === 'distance' && c.status === 'active' && ` Faltam ${formatMeters(metersToLead(c.me, c.them))} para você abrir vantagem.`}
              </T>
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
  who: { flex: 1, flexDirection: 'row', gap: 8 },
  lane: { height: 16, backgroundColor: colors.line, borderRightWidth: 4, borderRightColor: colors.finish },
  runner: { height: 16, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
});
