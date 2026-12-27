import Svg, { G, Path } from 'react-native-svg';

import { FINISH, FINISH_WIDTH, LANE_WIDTH, LANES, MARK_SIZE } from '../lib/mark';
import { colors } from '../theme';

/** Só o desenho, para usar dentro de outro Svg. */
export function MarkShape({ color, x = 0, y = 0, size = MARK_SIZE }: { color: string; x?: number; y?: number; size?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${size / MARK_SIZE})`}>
      {LANES.map((d) => <Path key={d} d={d} fill="none" stroke={color} strokeWidth={LANE_WIDTH} />)}
      <Path d={FINISH} fill="none" stroke={colors.finish} strokeWidth={FINISH_WIDTH} />
    </G>
  );
}

export function Mark({ size, color = colors.track }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${MARK_SIZE} ${MARK_SIZE}`} aria-hidden>
      <MarkShape color={color} />
    </Svg>
  );
}
