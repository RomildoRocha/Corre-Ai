import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { colors, fonts } from '../theme';
import { T } from './ui';

const LAP = 2 * Math.PI * 22;

/** A inicial da pessoa; com a volta em andamento para quem está correndo. */
export function Avatar({ name, running = false }: { name: string; running?: boolean }) {
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={styles.box}>
      <Svg width={50} height={50} viewBox="0 0 50 50">
        {running ? (
          <>
            <Circle cx={25} cy={25} r={22} fill={colors.surface} stroke={colors.trackEmpty} strokeWidth={4} />
            <Circle cx={25} cy={25} r={22} fill="none" stroke={colors.track} strokeWidth={4} strokeDasharray={[LAP * 0.65, LAP]} transform="rotate(-90 25 25)" />
            <Line x1={25} x2={25} y1={0} y2={8} stroke={colors.finish} strokeWidth={5} />
          </>
        ) : <Circle cx={25} cy={25} r={19} fill={colors.trackEmpty} />}
      </Svg>
      <T allowFontScaling={false} style={styles.letter}>{([...name.trim()][0] ?? '').toUpperCase()}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 50, height: 50 },
  letter: { position: 'absolute', top: 12, width: 50, textAlign: 'center', fontFamily: fonts.number, fontSize: 20, lineHeight: 26, color: colors.ink },
});
