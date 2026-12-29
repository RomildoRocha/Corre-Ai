import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { photoUrl } from '../lib/api';
import { colors, fonts } from '../theme';
import { T } from './ui';

const LAP = 2 * Math.PI * 22;

type Props = { name: string; photo?: string | null; running?: boolean; size?: number; /** Com a moldura dourada. */ elite?: boolean };

/** A foto da pessoa, ou a inicial; com a volta em andamento para quem está correndo e a moldura de quem é da Elite. */
export function Avatar({ name, photo, running = false, size = 50, elite = false }: Props) {
  const [broken, setBroken] = useState<string | null>(null);
  const shown = photo && photo !== broken ? photo : null;
  // A volta de quem corre fica em torno da foto.
  const face = running ? size * 0.78 : elite ? size * 0.84 : size;
  const edge = (size - face) / 2;
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 50 50">
        {running ? (
          <>
            <Circle cx={25} cy={25} r={22} fill={colors.surface} stroke={colors.trackEmpty} strokeWidth={4} />
            <Circle cx={25} cy={25} r={22} fill="none" stroke={colors.track} strokeWidth={4} strokeDasharray={[LAP * 0.65, LAP]} transform="rotate(-90 25 25)" />
            <Line x1={25} x2={25} y1={0} y2={8} stroke={colors.finish} strokeWidth={5} />
          </>
        ) : elite ? (
          <>
            <Circle cx={25} cy={25} r={25} fill={colors.finish} />
            <Circle cx={25} cy={25} r={22.4} fill={shown ? colors.surface : colors.trackEmpty} />
            <Line x1={25} x2={25} y1={0} y2={3.4} stroke={colors.ink} strokeWidth={3.4} />
          </>
        ) : !shown && <Circle cx={25} cy={25} r={25} fill={colors.trackEmpty} />}
      </Svg>
      {shown ? (
        <Image
          source={{ uri: photoUrl(shown) }} onError={() => setBroken(shown)}
          style={{ position: 'absolute', left: edge, top: edge, width: face, height: face, borderRadius: face / 2, backgroundColor: colors.trackEmpty }}
        />
      ) : (
        <T allowFontScaling={false} style={[styles.letter, { width: size, top: size * 0.24, fontSize: size * 0.4, lineHeight: size * 0.52 }]}>
          {([...name.trim()][0] ?? '').toUpperCase()}
        </T>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  letter: { position: 'absolute', textAlign: 'center', fontFamily: fonts.number, color: colors.ink },
});
