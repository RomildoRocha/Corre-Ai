import type { Ref } from 'react';
import Svg from 'react-native-svg';

import { FORMATS, type Format, type Shape } from '../lib/card';
import { Shapes } from './Shapes';

type Props = { shapes: Shape[]; format: Format; photo: string | null; onPhoto?: () => void; ref?: Ref<Svg> };

export function RunCard({ shapes, format, photo, onPhoto, ref }: Props) {
  const { width, height } = FORMATS[format];
  return (
    <Svg ref={ref} width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice">
      <Shapes shapes={shapes} width={width} height={height} photo={photo} onPhoto={onPhoto} />
    </Svg>
  );
}
