import { useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

import type { Size } from '../lib/celebrate';
import type { PartyName } from '../lib/look';
import { colors } from '../theme';

const PALETTE: Record<Size, string[]> = {
  comum: [colors.finish, colors.surface, colors.trackSoft, colors.finishSoft],
  grande: [colors.finish, colors.finish, colors.surface, colors.finishSoft, colors.trackSoft],
  maxima: [colors.surface, colors.track, colors.ink, colors.finishSoft],
};
const GOLD = [colors.finish, '#FFE68A', '#E09A00', colors.finishSoft];
const RIBBONS = [colors.finish, colors.trackSoft, colors.surface, '#FF7A59', '#5FE0B0'];
/** As cores e o formato de cada papel nos jeitos da Elite. Sobre o amarelo, o ouro precisa de contraste. */
const STYLES: Record<PartyName, { palette: (size: Size) => string[]; shape?: () => { w: number; h: number; round?: boolean } }> = {
  papel: { palette: (size) => PALETTE[size] },
  ouro: {
    palette: (size) => (size === 'maxima' ? [colors.surface, '#9C5F00', '#FFF3C4', colors.ink] : GOLD),
    shape: () => { const w = 9 + Math.random() * 9; return { w, h: w, round: true }; },
  },
  fitas: {
    palette: (size) => (size === 'maxima' ? [colors.surface, colors.track, colors.ink, '#D9432F'] : RIBBONS),
    shape: () => ({ w: 4 + Math.random() * 3, h: 26 + Math.random() * 22, round: true }),
  },
};
/** Cada papel é uma vista: no celular, menos deles para não engasgar. */
const DENSITY = Platform.OS === 'web' ? 1 : 0.6;
const POINTS = [0, 0.05, 0.11, 0.18, 0.27, 0.38, 0.52, 0.68, 0.84, 1];

type Bit = { at: number; life: number; x: number; y: number; vx: number; vy: number; drag: number; fall: number; w: number; h: number; color: string; turn: number; spin: number; round?: boolean };
type Props = { clock: Animated.Value; size: Size; boom: number; width: number; height: number; x: number; y: number; party?: PartyName };

function throwAll({ size, width: W, height: H, x, y, party = 'papel' }: Props): Bit[] {
  const { shape, palette } = STYLES[party];
  const tones = palette(size);
  const bits: Bit[] = [];
  const rnd = Math.random;
  const add = (count: number, make: (i: number) => Pick<Bit, 'x' | 'y' | 'vx' | 'vy'> & Partial<Bit>) => {
    for (let i = 0; i < Math.round(count * DENSITY); i++) {
      bits.push({
        at: 0, life: 3.3, drag: 1.5 + rnd(), fall: 0.17, w: 6 + rnd() * 6, h: 9 + rnd() * 8, turn: rnd() * 360, spin: 180 + rnd() * 420,
        color: tones[i % tones.length], ...shape?.(), ...make(i),
      });
    }
  };
  const reach = Math.min(W, 560);
  add(150, () => {
    const a = rnd() * Math.PI * 2;
    const v = 0.25 + rnd() * 0.75;
    return { x, y, vx: Math.cos(a) * v * reach * 1.5, vy: Math.sin(a) * v * H * 0.95 - H * 0.45 };
  });
  // Dos dois cantos de baixo, como canhões.
  const cannons = (at: number) => add(136, (i) => {
    const right = i % 2 === 1;
    return { at, x: right ? W + 10 : -10, y: H * 0.92, vx: (right ? -1 : 1) * W * (0.35 + rnd() * 1.5), vy: -H * (1.1 + rnd() * 1.5) };
  });
  if (size !== 'comum') cannons(0.55);
  if (size === 'maxima') {
    cannons(1.5);
    add(150, () => ({ at: 1.8 + rnd() * 3.2, life: 4.2, x: rnd() * W, y: -20, vx: (rnd() - 0.5) * 60, vy: H * 0.12, drag: 0.3, fall: 0.05 }));
  }
  return bits;
}

/** Os papéis seguem o relógio da comemoração, sem passar pelo JavaScript a cada quadro. */
export function Confetti(props: Props) {
  const { clock, boom, height } = props;
  const [bits] = useState(() => throwAll(props).map((b) => {
    const start = boom + 90 + b.at * 1000;
    const inputRange = POINTS.map((p) => start + p * b.life * 1000);
    const at = (v: number, from: number, pull: (t: number) => number) => clock.interpolate({
      inputRange, extrapolate: 'clamp',
      outputRange: POINTS.map((p) => { const t = p * b.life; return from + v * ((1 - Math.exp(-b.drag * t)) / b.drag) + pull(t); }),
    });
    const ends = [start, start + b.life * 1000];
    const turning = (by: number) => clock.interpolate({ inputRange: ends, outputRange: [`${b.turn}deg`, `${b.turn + by * b.life}deg`], extrapolate: 'clamp' });
    return {
      width: b.w, height: b.h, backgroundColor: b.color, borderRadius: b.round ? Math.min(b.w, b.h) / 2 : 0,
      opacity: clock.interpolate({ inputRange: [start, start + 1, ends[1] - 500, ends[1]], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
      transform: [
        { translateX: at(b.vx, b.x, (t) => Math.sin(t * 3 + b.turn) * 8) },
        { translateY: at(b.vy, b.y, (t) => height * b.fall * t * t) },
        { rotate: turning(b.spin * 0.5) }, { rotateX: turning(b.spin) },
      ],
    };
  }));
  return (
    <View aria-hidden pointerEvents="none" style={StyleSheet.absoluteFill}>
      {bits.map((style, i) => <Animated.View key={i} style={[styles.bit, style]} />)}
    </View>
  );
}

const styles = StyleSheet.create({ bit: { position: 'absolute', left: 0, top: 0 } });
