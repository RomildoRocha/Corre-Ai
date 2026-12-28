import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { projectTrack } from '../lib/geo';
import type { TrackPoint } from '../lib/types';
import { colors } from '../theme';

type RouteLineProps = { segments: TrackPoint[][]; color: string; width: number; height: number; stroke?: number };

/** Só o traço, no tamanho do espaço que tiver: a largada na cor da linha e a chegada em amarelo. */
export function RouteLine({ segments, color, width, height, stroke = 4 }: RouteLineProps) {
  const lines = projectTrack(segments, width, height, stroke * 2.5);
  const start = lines[0]?.[0];
  const end = lines.at(-1)?.at(-1);
  if (!start || !end) return null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Desenho do trajeto da corrida" style={{ width: '100%', aspectRatio: width / height }}>
      <Svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%">
        {lines.map((line, i) => (
          <Polyline
            key={i} points={line.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
            fill="none" stroke={color} strokeWidth={stroke} strokeLinejoin="round" strokeLinecap="round"
          />
        ))}
        <Circle cx={start.x} cy={start.y} r={stroke * 1.4} fill={color} />
        <Circle cx={end.x} cy={end.y} r={stroke * 1.7} fill={colors.finish} />
      </Svg>
    </View>
  );
}

export function RouteMap({ segments }: { segments: TrackPoint[][] }) {
  return <View style={styles.card}><RouteLine segments={segments} color={colors.track} width={340} height={200} /></View>;
}

const styles = StyleSheet.create({ card: { padding: 12, borderRadius: 12, backgroundColor: colors.surface } });
