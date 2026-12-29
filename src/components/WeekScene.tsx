import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { formatKmShort } from '../lib/format';
import { FLAG, onRoad, ROAD_LINE } from '../lib/road';
import { lack } from '../lib/shine';
import { colors, fonts, PALETTES, THEME, type SceneName } from '../theme';
import { Mark } from './Mark';
import { T } from './ui';

/** O topo do Início: o corredor avança pela estrada até a bandeira, que é a meta da semana. */
type Paint = {
  sky: string; horizon: string; sun: string;
  /** Do fundo para a frente. */
  hills: [string, string, string]; trees: [near: string, far: string]; road: string; dashes: string; pole: string; stars?: boolean;
};
const PAINTS: Record<SceneName, Paint> = {
  dia: {
    sky: PALETTES.dia.track, horizon: PALETTES.dia.trackSoft, sun: PALETTES.dia.finish, hills: [PALETTES.dia.hillFar, PALETTES.dia.trackEmptyOnTrack, PALETTES.dia.track],
    trees: [PALETTES.dia.trackDeep, PALETTES.dia.track], road: PALETTES.dia.background, dashes: PALETTES.dia.trackSoft, pole: PALETTES.dia.ink,
  },
  amanhecer: {
    sky: '#4A2C8F', horizon: '#F59A6A', sun: '#FFE08A', hills: ['#C9608C', '#97438A', '#5E2D7D'],
    trees: ['#3B1C5C', '#6B3590'], road: '#FFEBDD', dashes: '#D9A0B4', pole: colors.ink,
  },
  noite: {
    sky: '#081238', horizon: '#2C46A8', sun: '#F4EED3', hills: ['#2A43A0', '#1C3080', '#12225F'],
    trees: ['#0A1743', '#1A2C78'], road: '#C6D3F7', dashes: '#7F95D8', pole: colors.surface, stars: true,
  },
  trilha: {
    sky: '#13648F', horizon: '#C5EADF', sun: '#FFD54A', hills: ['#74BE8E', '#3F9A60', '#2A7A4A'],
    trees: ['#185536', '#1F683F'], road: '#F2E1BC', dashes: '#C2A874', pole: colors.ink,
  },
};

type Props = { distanceM: number; goalM: number; framed: boolean };

export function WeekScene({ distanceM, goalM, framed }: Props) {
  const scene = THEME;
  const insets = useSafeAreaInsets();
  const value = formatKmShort(distanceM);
  const left = goalM - distanceM;
  const size = value.length > 4 ? 82 : 98;
  return (
    <View style={[styles.box, { backgroundColor: PAINTS[scene].sky }, framed ? styles.framed : { paddingTop: insets.top }]}>
      <View style={styles.scene}>
        <View style={StyleSheet.absoluteFill}><Landscape progress={distanceM / goalM} paint={PAINTS[scene]} /></View>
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

/** Só a paisagem, também usada na escolha da cena. */
export const ScenePreview = ({ scene }: { scene: SceneName }) => <Landscape progress={0.55} paint={PAINTS[scene]} />;

const STARS = [[286, 52], [322, 92], [362, 60], [374, 132], [350, 152], [372, 206], [316, 200], [264, 222], [206, 214], [176, 234]];

function Landscape({ progress, paint }: { progress: number; paint: Paint }) {
  const id = useId().replace(/\W/g, '');
  const { x, y, scale } = onRoad(progress);
  return (
    <Svg width="100%" height="100%" viewBox="0 20 390 500" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <Defs>
        <LinearGradient id={`ceu${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.4" stopColor={paint.sky} />
          <Stop offset="0.66" stopColor={paint.horizon} />
        </LinearGradient>
      </Defs>
      <Rect width={390} height={520} fill={`url(#ceu${id})`} />
      <Circle cx={112} cy={264} r={38} fill={paint.sun} />
      {paint.stars && STARS.map(([sx, sy]) => <Circle key={sx} cx={sx} cy={sy} r={1.8} fill={colors.surface} />)}
      <Path d="M0 300Q70 230 150 276T290 262 390 250V520H0z" fill={paint.hills[0]} />
      <Path d="M0 340Q100 290 200 322T390 300V520H0z" fill={paint.hills[1]} />
      <Path d="M0 392Q120 340 230 372T390 350V520H0z" fill={paint.hills[2]} />
      <Path d="M20 520C60 452 176 474 214 436S308 408 300 376 236 350 252 322L262 322C250 350 330 352 334 384S290 452 244 466 150 500 150 520z" fill={paint.road} />
      <Path d={ROAD_LINE} fill="none" stroke={paint.dashes} strokeWidth={2.5} strokeDasharray={[9, 8]} />
      <Tree x={40} y={420} scale={1.1} color={paint.trees[0]} />
      <Tree x={72} y={430} scale={0.8} color={paint.trees[0]} />
      <Tree x={362} y={430} scale={1.2} color={paint.trees[0]} />
      <Tree x={122} y={372} scale={0.7} color={paint.trees[1]} />
      <Tree x={150} y={376} scale={0.55} color={paint.trees[1]} />
      <G transform={`translate(${FLAG[0]} ${FLAG[1]}) scale(0.8)`}>
        <Path d="M0 0V-46" stroke={paint.pole} strokeWidth={4} strokeLinecap="round" />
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
