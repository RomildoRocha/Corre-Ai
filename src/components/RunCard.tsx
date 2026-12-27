import type { Ref } from 'react';
import Svg, { Circle, Path, Rect, Text, TSpan } from 'react-native-svg';

import { formatDuration, formatFullDate, formatKm, formatPace } from '../lib/format';
import { projectTrack } from '../lib/geo';
import type { Run, TrackPoint } from '../lib/types';
import { colors, fonts } from '../theme';
import { MarkShape } from './Mark';

export const CARD = { width: 1080, height: 1350 };
const MARGIN = 84;
const TOP = 150;
const HEIGHT = 560;
const MARK = 530;

/** O mesmo cartão que `image.web.ts` desenha no navegador. O trajeto só entra se for passado. */
export function RunCard({ run, segments, ref }: { run: Run; segments: TrackPoint[][] | null; ref?: Ref<Svg> }) {
  const lines = segments ? projectTrack(segments, CARD.width, HEIGHT, MARGIN) : [];
  const first = lines[0]?.[0];
  const last = lines.at(-1)?.at(-1);
  const stats = [
    ['Tempo', formatDuration(run.durationS)],
    ['Ritmo médio', `${formatPace(run.distanceM, run.durationS)}/km`],
  ];
  return (
    <Svg ref={ref} width="100%" height="100%" viewBox={`0 0 ${CARD.width} ${CARD.height}`}>
      <Rect width={CARD.width} height={CARD.height} fill={colors.track} />
      {first && last ? (
        <>
          {lines.map((line, i) => (
            <Path
              key={i} fill="none" stroke={colors.surface} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round"
              d={line.map((p, j) => `${j === 0 ? 'M' : 'L'}${p.x} ${p.y + TOP}`).join('')}
            />
          ))}
          <Circle cx={first.x} cy={first.y + TOP} r={20} fill={colors.surface} />
          <Circle cx={last.x} cy={last.y + TOP} r={20} fill={colors.finish} />
        </>
      ) : (
        <MarkShape color={colors.surface} x={(CARD.width - MARK) / 2} y={TOP + 20} size={MARK} />
      )}
      <MarkShape color={colors.surface} x={MARGIN} y={64} size={70} />
      <Text x={MARGIN + 88} y={120} fontSize={64} fontFamily={fonts.number} fill={colors.surface}>Corre Aí</Text>
      <Text x={MARGIN - 6} y={985} fontFamily={fonts.number} fill={colors.surface}>
        <TSpan fontSize={290}>{formatKm(run.distanceM)}</TSpan>
        <TSpan fontSize={96} dx={20}>km</TSpan>
      </Text>
      {stats.flatMap(([label, value], i) => [
        <Text key={label} x={MARGIN + i * 440} y={1080} fontSize={38} fontFamily={fonts.bodyMedium} fill={colors.trackEmpty}>{label}</Text>,
        <Text key={`${label}-valor`} x={MARGIN + i * 440} y={1165} fontSize={88} fontFamily={fonts.number} fill={colors.surface}>{value}</Text>,
      ])}
      <Text x={MARGIN} y={1275} fontSize={38} fontFamily={fonts.bodyMedium} fill={colors.trackEmpty}>{formatFullDate(run.startedAt)}{run.source === 'manual' ? ', corrida manual' : ''}</Text>
    </Svg>
  );
}
