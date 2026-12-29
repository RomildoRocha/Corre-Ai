import { useId } from 'react';
import { Circle, ClipPath, Defs, G, Image, LinearGradient, Path, Rect, Stop, Text, TSpan } from 'react-native-svg';

import type { Shape } from '../lib/card';

type Props = { shapes: Shape[]; width: number; height: number; photo?: string | null; onPhoto?: () => void };

/** Desenha com SVG as mesmas peças que `image.web.ts` desenha com canvas. */
export function Shapes({ shapes, width, height, photo, onPhoto }: Props) {
  // Vários desenhos cabem na mesma tela, e os degradês e recortes não podem se misturar.
  const id = useId().replace(/\W/g, '');
  return (
    <>
      <Defs>
        {shapes.map((s, i) => s.kind === 'gradient' ? (
          <LinearGradient key={i} id={`g${id}${i}`} x1="0" y1="0" x2="0" y2="1">
            {s.stops.map((stop) => <Stop key={stop.at} offset={stop.at} stopColor={stop.color} stopOpacity={stop.opacity} />)}
          </LinearGradient>
        ) : s.kind === 'path' && s.clip && <ClipPath key={i} id={`c${id}${i}`}><Path d={s.clip} /></ClipPath>)}
      </Defs>
      {shapes.map((s, i) => {
        switch (s.kind) {
          case 'photo':
            return photo && <Image key={photo} href={{ uri: photo }} width={width} height={height} preserveAspectRatio="xMidYMid slice" onLoad={onPhoto} />;
          case 'rect':
            return <Rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r ?? 0} fill={s.fill} fillOpacity={s.opacity ?? 1} />;
          case 'gradient':
            return <Rect key={i} x={0} y={s.y} width={width} height={s.h} fill={`url(#g${id}${i})`} />;
          case 'circle':
            return <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.fill} />;
          case 'path': {
            const transform = `translate(${s.x ?? 0} ${s.y ?? 0}) scale(${s.scale ?? 1})`;
            if (s.clip) return <G key={i} transform={transform}><G clipPath={`url(#c${id}${i})`}><Path d={s.d} fill={s.fill ?? 'none'} /></G></G>;
            return (
              <Path
                key={i} d={s.d} transform={transform}
                fill={s.fill ?? 'none'} stroke={s.stroke ?? 'none'} strokeWidth={s.width ?? 0}
                strokeLinecap={s.round ? 'round' : 'butt'} strokeLinejoin={s.round ? 'round' : 'miter'}
              />
            );
          }
          case 'text':
            return (
              <Text key={i} x={s.x} y={s.y} fill={s.color} fontFamily={s.parts[0].font} textAnchor={s.anchor ?? 'start'}>
                {s.parts.map((p, j) => <TSpan key={j} fontSize={p.size} fontFamily={p.font} dx={p.dx ?? 0}>{p.text}</TSpan>)}
              </Text>
            );
        }
      })}
    </>
  );
}
