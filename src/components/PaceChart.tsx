import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import type { MonthPace } from '../lib/analysis';
import { formatDuration, formatKmShort, formatMonth } from '../lib/format';
import { colors } from '../theme';
import { T } from './ui';

const W = 360;
const H = 150;
const PAD = 14;

/** O ritmo de cada mês em uma linha: quanto mais alto, mais rápido. */
export function PaceChart({ months }: { months: MonthPace[] }) {
  const last = months.findLastIndex((m) => m.paceS !== null);
  const [picked, setPicked] = useState<number | null>(null);
  const index = picked ?? last;
  const month = months[index];
  const paces = months.flatMap((m) => m.paceS ?? []);
  const [fast, slow] = [Math.min(...paces), Math.max(...paces)];
  const slot = W / months.length;
  const x = (i: number) => slot * (i + 0.5);
  const y = (pace: number) => (slow === fast ? H / 2 : PAD + ((pace - fast) / (slow - fast)) * (H - 2 * PAD));
  // Um mês sem corrida interrompe a linha.
  const path = months.map((m, i) => (m.paceS === null ? '' : `${i > 0 && months[i - 1].paceS !== null ? 'L' : 'M'}${x(i).toFixed(1)} ${y(m.paceS).toFixed(1)}`)).join('');
  const label = (m: MonthPace) => (m.paceS === null ? 'sem corridas' : `${formatDuration(Math.round(m.paceS))}/km em ${m.count} ${m.count === 1 ? 'corrida' : 'corridas'}, ${formatKmShort(m.distanceM)} km`);
  return (
    <View style={{ gap: 12 }}>
      <View>
        <T variant="heading">Ritmo mês a mês</T>
        <T variant="soft" accessibilityLiveRegion="polite">{formatMonth(month.date)}: {label(month)}</T>
      </View>
      <View>
        <View style={styles.plot}>
          <View style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
              <Line x1={x(index)} x2={x(index)} y1={0} y2={H} stroke={colors.trackEmpty} strokeWidth={2} />
              <Path d={path} fill="none" stroke={colors.track} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
              {months.map((m, i) => m.paceS !== null && (
                <Circle key={i} cx={x(i)} cy={y(m.paceS)} r={i === index ? 7 : 4.5} fill={i === index ? colors.finish : colors.track} stroke={i === index ? colors.ink : colors.background} strokeWidth={2} />
              ))}
            </Svg>
          </View>
          {months.map((m, i) => (
            <Pressable
              key={m.date.getTime()} accessibilityRole="button" accessibilityState={{ selected: i === index }} accessibilityLabel={`${formatMonth(m.date)}: ${label(m)}`}
              onPress={() => setPicked(i)} onHoverIn={() => setPicked(i)} onHoverOut={() => setPicked(null)} style={{ flex: 1 }}
            />
          ))}
        </View>
        <View style={styles.axis}>
          {months.map((m, i) => <T key={i} variant="soft" maxFontSizeMultiplier={1.1} style={[styles.month, i === index && { color: colors.ink }]}>{formatMonth(m.date)[0]}</T>)}
        </View>
        <T variant="soft">Quanto mais alto, mais rápido. {slow > fast && `Vai de ${formatDuration(Math.round(slow))} a ${formatDuration(Math.round(fast))} por km.`}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { width: '100%', aspectRatio: W / H, flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line },
  axis: { flexDirection: 'row', paddingVertical: 4 },
  month: { flex: 1, fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
