import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { formatKmShort } from '../lib/format';
import { FLAG, onRoad, ROAD_LINE } from '../lib/road';
import { lack } from '../lib/shine';
import { colors, fonts } from '../theme';
import { Mark } from './Mark';
import { T } from './ui';

/** O topo do Início: o corredor avança pela estrada até a bandeira, que é a meta da semana. */
export function WeekScene({ distanceM, goalM, framed }: { distanceM: number; goalM: number; framed: boolean }) {
  const insets = useSafeAreaInsets();
  const value = formatKmShort(distanceM);
  const left = goalM - distanceM;
  const size = value.length > 4 ? 82 : 98;
  return (
    <View style={[styles.box, framed ? styles.framed : { paddingTop: insets.top }]}>
      <View style={styles.scene}>
        <View style={StyleSheet.absoluteFill}><Landscape progress={distanceM / goalM} /></View>
        <View style={styles.brand}>
          <Mark size={36} color={colors.surface} />
          <T accessibilityRole="header" maxFontSizeMultiplier={1.2} style={styles.name}>Corre Aí</T>
        </View>
        <View accessible accessibilityLabel={`${value} de ${formatKmShort(goalM)} quilômetros nesta semana`}>
          <T allowFontScaling={false} style={[styles.number, { fontSize: size, lineHeight: size + 4 }]}>{value} km</T>
          <T maxFontSizeMultiplier={1.2} style={styles.goal}>
            {left > 0 ? `${lack(`${formatKmShort(left)} km`).replace('f', 'F')} para a meta da semana` : `Meta de ${formatKmShort(goalM)} km cumprida nesta semana`}
          </T>
        </View>
      </View>
    </View>
  );
}

function Landscape({ progress }: { progress: number }) {
  const { x, y, scale } = onRoad(progress);
  return (
    <Svg width="100%" height="100%" viewBox="0 20 390 500" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <Defs>
        <LinearGradient id="ceu-da-semana" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.4" stopColor={colors.track} />
          <Stop offset="0.66" stopColor={colors.trackSoft} />
        </LinearGradient>
      </Defs>
      <Rect width={390} height={520} fill="url(#ceu-da-semana)" />
      <Circle cx={112} cy={264} r={38} fill={colors.finish} />
      <Path d="M0 300Q70 230 150 276T290 262 390 250V520H0z" fill={colors.hillFar} />
      <Path d="M0 340Q100 290 200 322T390 300V520H0z" fill={colors.trackEmptyOnTrack} />
      <Path d="M0 392Q120 340 230 372T390 350V520H0z" fill={colors.track} />
      <Path d="M20 520C60 452 176 474 214 436S308 408 300 376 236 350 252 322L262 322C250 350 330 352 334 384S290 452 244 466 150 500 150 520z" fill={colors.background} />
      <Path d={ROAD_LINE} fill="none" stroke={colors.trackSoft} strokeWidth={2.5} strokeDasharray={[9, 8]} />
      <Tree x={40} y={420} scale={1.1} color={colors.trackDeep} />
      <Tree x={72} y={430} scale={0.8} color={colors.trackDeep} />
      <Tree x={362} y={430} scale={1.2} color={colors.trackDeep} />
      <Tree x={122} y={372} scale={0.7} color={colors.track} />
      <Tree x={150} y={376} scale={0.55} color={colors.track} />
      <G transform={`translate(${FLAG[0]} ${FLAG[1]}) scale(0.8)`}>
        <Path d="M0 0V-46" stroke={colors.ink} strokeWidth={4} strokeLinecap="round" />
        <Path d="M2-46H34L26-35L34-24H2z" fill={colors.finish} />
      </G>
      <G transform={`translate(${x} ${y}) scale(${scale})`} fill="none" stroke={colors.ink} strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M3-31L-3-17L8-10L4 0M-3-17L-10-6L-20-7" />
        <Path d="M3-31L-9-28L-14-20M3-31L10-23L18-26" />
        <Path d="M3-31L-2-18" stroke={colors.track} strokeWidth={11} />
        <Circle cx={7} cy={-43} r={6.5} fill={colors.ink} stroke="none" />
      </G>
    </Svg>
  );
}

function Tree({ x, y, scale, color }: { x: number; y: number; scale: number; color: string }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path d="M0 0V-14" stroke={colors.ink} strokeWidth={4} />
      <Path d="M0-46C12-38 16-26 14-16H-14C-16-26-14-38 0-46z" fill={color} />
    </G>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.track, overflow: 'hidden' },
  framed: { borderRadius: 24 },
  scene: { width: '100%', aspectRatio: 390 / 500, paddingHorizontal: 20, paddingTop: 14, gap: 14 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontFamily: fonts.number, fontSize: 32, lineHeight: 38, color: colors.surface },
  number: { fontFamily: fonts.number, color: colors.surface },
  goal: { fontFamily: fonts.bodyBold, fontSize: 18, lineHeight: 24, color: colors.surface },
});
