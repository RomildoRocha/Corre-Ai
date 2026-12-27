import { StyleSheet, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

import { formatKmShort } from '../lib/format';
import { colors } from '../theme';
import { T } from './ui';

const STRAIGHT = 150;
const LAP = 2 * STRAIGHT + 2 * Math.PI * 75;

/** Uma volta no sentido anti-horário, saindo da linha de chegada. */
const lane = (r: number) =>
  `M245 ${100 + r} A${r} ${r} 0 0 0 245 ${100 - r} L95 ${100 - r} A${r} ${r} 0 0 0 95 ${100 + r} L245 ${100 + r} Z`;

export function WeekTrack({ distanceM, goalM }: { distanceM: number; goalM: number }) {
  const progress = Math.min(1, distanceM / goalM);
  const left = goalM - distanceM;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${formatKmShort(distanceM)} de ${formatKmShort(goalM)} quilômetros nesta semana`}
      style={styles.box}>
      <Svg viewBox="0 0 340 200" width="100%" height="100%">
        <Path d={lane(75)} fill="none" stroke={colors.trackEmpty} strokeWidth={39} />
        {progress > 0 && (
          <Path d={lane(75)} fill="none" stroke={colors.track} strokeWidth={39} strokeDasharray={[progress * LAP, LAP * 2]} />
        )}
        {[55.5, 68.5, 81.5, 94.5].map((r) => (
          <Path key={r} d={lane(r)} fill="none" stroke={colors.surface} strokeWidth={1.5} />
        ))}
        <Line x1={245} x2={245} y1={154.5} y2={195.5} stroke={colors.finish} strokeWidth={5} />
      </Svg>
      <View style={styles.center}>
        <T variant="number" style={styles.value}>{formatKmShort(distanceM)} km</T>
        <T variant="soft">{left > 0 ? `faltam ${formatKmShort(left)} para a meta` : 'meta da semana cumprida'}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', maxWidth: 480, aspectRatio: 340 / 200, alignSelf: 'center' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  value: { fontSize: 52, lineHeight: 56 },
});
