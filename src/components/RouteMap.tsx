import { View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { projectTrack } from '../lib/geo';
import type { TrackPoint } from '../lib/types';
import { colors } from '../theme';

export function RouteMap({ segments }: { segments: TrackPoint[][] }) {
  const lines = projectTrack(segments, 340, 240, 24);
  const start = lines[0]?.[0];
  const end = lines.at(-1)?.at(-1);
  if (!start || !end) return null;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Desenho do trajeto da corrida"
      style={{ width: '100%', aspectRatio: 340 / 240, backgroundColor: colors.track, borderRadius: 16 }}>
      <Svg viewBox="0 0 340 240" width="100%" height="100%">
        {lines.map((line, i) => (
          <Polyline
            key={i}
            points={line.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
            fill="none" stroke={colors.surface} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round"
          />
        ))}
        <Circle cx={start.x} cy={start.y} r={6} fill={colors.surface} stroke={colors.track} strokeWidth={2} />
        <Circle cx={end.x} cy={end.y} r={7} fill={colors.finish} stroke={colors.track} strokeWidth={2} />
      </Svg>
    </View>
  );
}
