import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { colors } from '../theme';

const LANES = [102, 121, 140];
const WIDTH = 16;

type LapProps = PropsWithChildren<{ progress: number; label: string; onTrack?: boolean; maxWidth?: number }>;

/** Uma volta na pista, de 0 a 1, com o número no meio. */
export function Lap({ progress, label, onTrack, maxWidth = 280, children }: LapProps) {
  const done = Math.max(0, Math.min(1, progress));
  return (
    <View style={[styles.box, { maxWidth }]}>
      <View accessible accessibilityRole="image" accessibilityLabel={label} style={StyleSheet.absoluteFill}>
        <Svg viewBox="0 0 300 300" width="100%" height="100%">
          {LANES.map((r) => (
            <Circle key={r} cx={150} cy={150} r={r} fill="none" strokeWidth={WIDTH} stroke={onTrack ? colors.trackEmptyOnTrack : colors.trackEmpty} />
          ))}
          {done > 0 && LANES.map((r) => {
            const lap = 2 * Math.PI * r;
            return (
              <Circle
                key={r} cx={150} cy={150} r={r} fill="none" strokeWidth={WIDTH} stroke={onTrack ? colors.surface : colors.track}
                strokeDasharray={[done * lap, lap * 2]} transform="rotate(-90 150 150)"
              />
            );
          })}
          <Line x1={150} x2={150} y1={0} y2={60} stroke={colors.finish} strokeWidth={8} />
        </Svg>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: 1, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
});
