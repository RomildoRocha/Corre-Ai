import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect, Text as SvgText } from 'react-native-svg';

import type { Prize, Size } from '../lib/celebrate';
import type { PartyName } from '../lib/look';
import { buzz, cheer, hush, prepare } from '../lib/cheer';
import { checkPath, CHECKS, CLIMB, CROWN, CUP, FINISH, FINISH_WIDTH, LANE_WIDTH, LANES, MARK_SIZE } from '../lib/mark';
import { ART, glintOf, medalArt, METAL_COLORS, trophyArt, type Stage as ArtStage } from '../lib/art';
import { colors, fonts } from '../theme';
import { Confetti } from './Confetti';
import { Shapes } from './Shapes';
import { T } from './ui';

// Uma volta na pista desenha o C, e quando ela fecha o prêmio chega. Os sons em assets/sons têm estes mesmos tempos, em ms.
const TIMES: Record<Size, { lap: number; boom: number; text: number; end: number }> = {
  comum: { lap: 850, boom: 780, text: 1050, end: 4400 },
  grande: { lap: 1900, boom: 2150, text: 2550, end: 8000 },
  maxima: { lap: 2700, boom: 3150, text: 3650, end: 11500 },
};
const LOOKS: Record<Size, { text: string; lane: string; ray: string; rayOpacity: number; line: string; fill: string; chip: string; chipText: string; button: string; buttonText: string }> = {
  comum: {
    text: colors.surface, lane: colors.trackEmptyOnTrack, ray: colors.surface, rayOpacity: 0.1, line: colors.surface, fill: colors.finish,
    chip: colors.finish, chipText: colors.ink, button: colors.surface, buttonText: colors.track,
  },
  grande: {
    text: colors.surface, lane: colors.nightLane, ray: colors.track, rayOpacity: 0.42, line: colors.surface, fill: colors.finish,
    chip: colors.finish, chipText: colors.ink, button: colors.surface, buttonText: colors.ink,
  },
  maxima: {
    text: colors.ink, lane: '#E9AE00', ray: colors.surface, rayOpacity: 0.34, line: colors.ink, fill: colors.surface,
    chip: colors.ink, chipText: colors.surface, button: colors.ink, buttonText: colors.surface,
  },
};
const NATIVE = Platform.OS !== 'web';
const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedRect = Animated.createAnimatedComponent(Rect);
/** Raios e arco do C, para saber o comprimento de cada raia. */
const LANE_LENGTHS = [84, 130, 176].map((r) => (r * (360 - 84) * Math.PI) / 180);
const RAYS = Array.from({ length: 14 }, (_, i) => {
  const edge = (a: number) => `${(700 * Math.cos(a)).toFixed(0)} ${(700 * Math.sin(a)).toFixed(0)}`;
  return `M0 0L${edge((i * Math.PI) / 7 - 0.11)}L${edge((i * Math.PI) / 7 + 0.11)}z`;
}).join('');

type Props = {
  /** Do maior para o menor; o primeiro é o que aparece. */
  prizes: Prize[];
  sound: boolean;
  /** O jeito da chuva de papel. */
  party?: PartyName;
  onShare: () => void;
  onClose: () => void;
  /** No lugar de Continuar, quando há aonde ir. */
  next?: { label: string; go: () => void };
};

export function Celebration({ prizes, sound, party, onShare, onClose, next }: Props) {
  return (
    <Modal
      aria-label="Nova conquista" animationType={NATIVE ? 'fade' : 'none'} transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <StatusBar style={prizes[0].size === 'maxima' ? 'dark' : 'light'} />
      <Stage prizes={prizes} sound={sound} party={party} onShare={onShare} onClose={onClose} next={next} />
    </Modal>
  );
}

const easeOut = Easing.out(Easing.quad);

function Stage({ prizes, sound, party, onShare, onClose, next }: Props) {
  const { width: W, height: H } = useWindowDimensions();
  const [prize, ...others] = prizes;
  const { size } = prize;
  const { lap, boom, text, end } = TIMES[size];
  const look = LOOKS[size];
  const big = size !== 'comum';
  const max = size === 'maxima';

  // O relógio move tudo o que o celular anima sozinho; o traço do C, o brilho e o XP precisam do JavaScript.
  const [clock] = useState(() => new Animated.Value(0));
  const [stroke] = useState(() => new Animated.Value(0));
  const [shine] = useState(() => new Animated.Value(0));
  const [spin] = useState(() => new Animated.Value(0));
  const [breath] = useState(() => new Animated.Value(1));
  const [xp, setXp] = useState(0);
  const [phase, setPhase] = useState<'waiting' | 'playing' | 'done'>('waiting');
  const [calm, setCalm] = useState(false);

  // Os vinte níveis não podem demorar mais do que os sete patamares do maior troféu.
  const tick = Math.min(80, 560 / prize.step);
  const later = big ? prize.step * tick + 300 : 0;
  const ready = text + 850 + later;

  useEffect(() => {
    let current = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, task: () => void) => timers.push(setTimeout(() => { if (current) task(); }, ms));
    const loops = [
      Animated.loop(Animated.timing(spin, { toValue: 1, duration: big ? 26000 : 40000, easing: Easing.linear, useNativeDriver: NATIVE })),
      Animated.loop(Animated.sequence([1.05, 1].map((toValue) => Animated.timing(breath, { toValue, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE })))),
    ];
    void (async () => {
      const still = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
      if (!still) await prepare(size, sound);
      if (!current) return hush();
      if (still) {
        clock.setValue(end);
        stroke.setValue(1);
        setXp(prize.xp);
        setCalm(true);
        setPhase('done');
        return;
      }
      setPhase('playing');
      cheer();
      Animated.timing(clock, { toValue: end, duration: end, easing: Easing.linear, useNativeDriver: NATIVE }).start();
      Animated.timing(stroke, { toValue: 1, duration: lap, easing: big ? Easing.bezier(0.6, 0, 0.4, 1) : Easing.bezier(0.5, 0, 0.2, 1), useNativeDriver: false }).start();
      Animated.timing(shine, { toValue: 1, delay: boom + 750, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start();
      loops[0].start();
      after(boom + 60, () => buzz(size));
      after(boom + 900, () => loops[1].start());
      for (let i = 1; i <= prize.xp; i++) after(text + 300 + later + (600 * i) / prize.xp, () => setXp(i));
      after(end, () => setPhase('done'));
    })();
    return () => {
      current = false;
      timers.forEach(clearTimeout);
      loops.forEach((l) => l.stop());
      [clock, stroke, shine].forEach((v) => v.stopAnimation());
      hush();
    };
  }, [clock, stroke, shine, spin, breath, size, big, sound, lap, boom, text, end, later, prize.xp]);

  function skip() {
    clock.stopAnimation();
    clock.setValue(end);
    stroke.stopAnimation();
    stroke.setValue(1);
    setXp(prize.xp);
    setPhase('done');
  }

  const move = useMemo(() => {
    /** Passa por cada momento em linha reta. */
    const keys = (...points: [ms: number, value: number][]) =>
      clock.interpolate({ inputRange: points.map(([ms]) => ms), outputRange: points.map(([, v]) => v), extrapolate: 'clamp' });
    /** Começa rápido e chega devagar. */
    const ease = (from: number, ms: number, a: number, b: number) =>
      keys(...[0, 0.2, 0.4, 0.6, 0.8, 1].map((k): [number, number] => [from + ms * k, a + (b - a) * easeOut(k)]));
    const rise = (from: number) => ({ opacity: ease(from, 320, 0, 1), transform: [{ translateY: ease(from, 320, 14, 0) }] });
    const pop = big ? 760 : 620;
    const hit = big ? 15 : 9;
    const shake = big ? 520 : 330;
    const jolt = (k: number) => keys(...[0, -1, 0.8, -0.65, 0.4, -0.2, 0].map((v, i): [number, number] => [boom + 90 + (shake * i) / 6, v * hit * k * (k < 1 && i % 2 === 0 ? -1 : 1)]));
    return {
      night: ease(0, 500, 0, 1),
      gold: keys([boom + 60, 0], [boom + 220, 1]),
      rays: ease(boom + 60, 500, 0, look.rayOpacity),
      before: keys([boom, 1], [boom + 420, 0]),
      behind: keys([boom, 0], [boom + 420, 1]),
      finish: keys([lap - 150, 0], [lap - 30, 1]),
      lanes: big
        ? keys([boom * 0.55, 1], [boom, 0.86], [boom + 290, 1.5], [boom + 480, 1.35])
        : keys([boom, 1], [boom + 290, 1.42], [boom + 480, 1.35]),
      prize: keys([boom, 0], [boom + pop * 0.25, big ? 1.1 : 0.95], [boom + pop * 0.5, big ? 1.45 : 1.22], [boom + pop * 0.75, 0.94], [boom + pop, 1]),
      tilt: clock.interpolate({ inputRange: [boom, boom + pop * 0.5, boom + pop * 0.75], outputRange: ['-14deg', '4deg', '0deg'], extrapolate: 'clamp' }),
      flash: keys([boom + 60, 0], [boom + 110, big ? 0.8 : 0.5], [boom + (big ? 540 : 390), 0]),
      shakeX: jolt(0.5),
      shakeY: jolt(1),
      waves: [{ from: boom + 100, ms: 700, to: 3 }, ...(big ? [{ from: boom + 280, ms: 900, to: 4 }] : [])].map(({ from, ms, to }) => ({
        opacity: keys([from, 0], [from + ms * 0.05, 0.9], [from + ms, 0]), transform: [{ scale: ease(from, ms, 0.6, to) }],
      })),
      name: big ? { opacity: ease(text, 320, 0, 1), transform: [{ scale: ease(text, 320, 1.8, 1) }] } : rise(text),
      why: rise(text + 140),
      tier: { opacity: ease(text + 320, 250, 0, 1) },
      xp: { opacity: ease(text + 260 + later, 200, 0, 1), transform: [{ scale: keys([text + 260 + later, 0.6], [text + 476 + later, 1.12], [text + 620 + later, 1]) }] },
      end: rise(ready),
      step: (i: number) => ({ transform: [{ scaleY: keys([text + 380 + i * tick, 0], [text + 524 + i * tick, 1.9], [text + 620 + i * tick, 1]) }] }),
      past: (i: number, count: number) => {
        const slot = (lap - 250) / count;
        const from = 150 + i * slot;
        return {
          opacity: keys([from, 0], [from + slot * 0.3, 1], [from + slot * 0.75, 1], [from + slot, 0]),
          transform: [{ scale: keys([from, 0.7], [from + slot * 0.3, 1], [from + slot * 0.75, 1], [from + slot, 1.25]) }],
        };
      },
    };
  }, [clock, big, boom, lap, text, later, tick, ready, look.rayOpacity]);

  const ring = Math.max(130, Math.min(W * 0.5, 220, H * 0.27));
  const piece = prize.kind === 'trofeu' || prize.kind === 'medalha';
  const prizeSize = ring * (piece ? (big ? 1 : 0.92) : prize.kind === 'missoes' ? 1.05 : prize.kind === 'elite' || prize.kind === 'liga' ? 1.1 : max ? 0.72 : big ? 0.68 : 0.62);
  const past = big ? prize.steps.slice(Math.max(0, prize.step - 7), prize.step - 1) : [];
  const [center, setCenter] = useState<number | null>(null);
  const nameSize = max ? 58 : big ? 52 : 44;

  return (
    <Pressable
      accessible={false} style={[styles.fill, { backgroundColor: colors.track }]}
      onPress={phase === 'playing' ? skip : undefined}>
      {big && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.ink, opacity: move.night }]} />}
      {max && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.finish, opacity: move.gold }]} />}
      {center !== null && (
        <Animated.View
          aria-hidden pointerEvents="none"
          style={[styles.rays, { left: W / 2 - RAY / 2, top: center - RAY / 2, opacity: move.rays, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }, { scale: 2 }] }]}>
          <Svg width={RAY} height={RAY} viewBox="-700 -700 1400 1400"><Path d={RAYS} fill={look.ray} /></Svg>
        </Animated.View>
      )}
      <Animated.View style={[styles.show, { transform: [{ translateX: move.shakeX }, { translateY: move.shakeY }] }]}>
        <View
          aria-hidden importantForAccessibility="no-hide-descendants" onLayout={(e) => setCenter(e.nativeEvent.layout.y + ring / 2)}
          style={{ width: ring, height: ring, marginVertical: ring * 0.18 }}>
          {move.waves.map((style, i) => (
            <Animated.View key={i} style={[styles.wave, { left: ring * 0.19, top: ring * 0.19, width: ring * 0.62, height: ring * 0.62, borderRadius: ring, borderColor: i === 0 ? colors.surface : colors.finish }, style]} />
          ))}
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: move.lanes }] }]}>
            <Layer opacity={move.before}>
              {LANES.map((d) => <Path key={d} d={d} fill="none" stroke={big ? colors.nightLane : colors.trackEmptyOnTrack} strokeWidth={LANE_WIDTH} />)}
              {LANES.map((d, i) => (
                <AnimatedPath
                  key={d} d={d} fill="none" stroke={colors.surface} strokeWidth={LANE_WIDTH} strokeDasharray={[LANE_LENGTHS[i], LANE_LENGTHS[i] * 2]}
                  strokeDashoffset={stroke.interpolate({ inputRange: [i * 0.05, 0.9 + i * 0.05], outputRange: [LANE_LENGTHS[i], 0], extrapolate: 'clamp' })}
                />
              ))}
            </Layer>
            <Layer opacity={Animated.multiply(move.finish, move.before)}><Path d={FINISH} fill="none" stroke={colors.finish} strokeWidth={FINISH_WIDTH} /></Layer>
            <Layer opacity={move.behind}>
              {LANES.map((d) => <Path key={d} d={d} fill="none" stroke={look.lane} strokeWidth={LANE_WIDTH} />)}
              <Path d={FINISH} fill="none" stroke={look.lane} strokeWidth={FINISH_WIDTH} />
            </Layer>
          </Animated.View>
          {past.map((label, i) => (
            <Animated.View key={label} style={[StyleSheet.absoluteFill, styles.center, move.past(i, past.length)]}>
              {prize.kind === 'medalha'
                ? <View style={{ width: ring * 0.24, height: ring * 0.24, borderRadius: ring, backgroundColor: METAL_COLORS[i] }} />
                : <T allowFontScaling={false} style={{ fontFamily: fonts.number, fontSize: ring * 0.24, lineHeight: ring * 0.28, color: colors.surface }}>{label}</T>}
            </Animated.View>
          ))}
          <Animated.View style={[StyleSheet.absoluteFill, styles.center, { transform: [{ scale: Animated.multiply(move.prize, breath) }, { rotate: move.tilt }] }]}>
            {/* Ouro sobre o amarelo não aparece: no maior nível, a peça vem diante de um disco escuro. */}
            {max && piece && <View style={{ position: 'absolute', width: ring * 1.16, height: ring * 1.16, borderRadius: ring, backgroundColor: colors.ink }} />}
            <View><PrizeArt prize={prize} size={prizeSize} line={look.line} fill={look.fill} stage={big ? 'ink' : 'track'} shine={shine} /></View>
          </Animated.View>
        </View>
        <View style={styles.words} accessible accessibilityLiveRegion="polite" accessibilityLabel={`Nova conquista: ${prize.name}. ${prize.why}${prize.xp > 0 ? ` Mais ${prize.xp} XP.` : ''}`}>
          <Animated.View style={move.name}>
            <T maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.number, fontSize: nameSize, lineHeight: nameSize * 1.08, color: look.text, textAlign: 'center' }}>{prize.name}</T>
          </Animated.View>
          <Animated.View style={move.why}><T style={[styles.centered, { color: look.text }]}>{prize.why}</T></Animated.View>
          {big && prize.steps.length > 1 && (
            <Animated.View style={[styles.tier, move.tier]}>
              <View style={styles.dots}>
                {prize.steps.map((s, i) => <Animated.View key={s} style={[styles.dot, { width: Math.min(22, 280 / prize.steps.length - 5) }, { backgroundColor: i < prize.step ? look.text : look.lane }, i < prize.step && move.step(i)]} />)}
              </View>
              <T style={[styles.centered, { color: look.text, fontFamily: fonts.bodyBold }]}>
                {prize.step === prize.steps.length ? 'Você chegou ao topo' : `${prize.kind === 'nivel' ? 'Nível' : prize.kind === 'medalha' ? 'Medalha' : 'Patamar'} ${prize.step} de ${prize.steps.length}`}
              </T>
            </Animated.View>
          )}
          {prize.xp > 0 && (
            <Animated.View style={[styles.chip, { backgroundColor: look.chip }, move.xp]}>
              <T maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.number, fontSize: 26, lineHeight: 30, color: look.chipText }}>+{xp} XP</T>
            </Animated.View>
          )}
        </View>
        <Animated.View style={[styles.end, move.end]}>
          {others.length > 0 && <T style={[styles.centered, { color: look.text }]}>Você também ganhou: {others.map((p) => (p.kind === 'medalha' ? `${p.name} (${p.steps[p.step - 1].toLowerCase()})` : p.name)).join(', ')}.</T>}
          <View style={styles.buttons}>
            <Pressable accessibilityRole="button" onPress={onShare} style={({ pressed }) => [styles.button, { backgroundColor: look.button, borderColor: look.button }, pressed && styles.pressed]}>
              <T maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.bodyBold, color: look.buttonText }}>Compartilhar</T>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={next?.go ?? onClose} style={({ pressed }) => [styles.button, { borderColor: look.text }, pressed && styles.pressed]}>
              <T maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.bodyBold, color: look.text }}>{next?.label ?? 'Continuar'}</T>
            </Pressable>
          </View>
        </Animated.View>
      </Animated.View>
      {phase === 'playing' && !calm && center !== null && <Confetti party={party} clock={clock} size={size} boom={boom} width={W} height={H} x={W / 2} y={center} />}
      <Animated.View aria-hidden pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface, opacity: move.flash }]} />
    </Pressable>
  );
}

function Layer({ opacity, children }: { opacity: Animated.AnimatedNode; children: ReactNode }) {
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: opacity as Animated.AnimatedInterpolation<number> }]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${MARK_SIZE} ${MARK_SIZE}`}>{children}</Svg>
    </Animated.View>
  );
}

/** O mesmo troféu e a mesma medalha da tela Conquistas, com um brilho que passa por cima. */
function PrizeArt({ prize, size, line, fill, stage, shine }: { prize: Prize; size: number; line: string; fill: string; stage: ArtStage; shine: Animated.Value }) {
  const { kind, id, step } = prize;
  if (kind === 'trofeu' || kind === 'medalha') {
    const place = { x: 0, y: 0, size: ART };
    const { parts, x, y, scale } = glintOf(kind, id);
    const wide = kind === 'trofeu' ? 48 : 140;
    return (
      <Svg width={size} height={size} viewBox={`0 0 ${ART} ${ART}`}>
        <Shapes shapes={kind === 'trofeu' ? trophyArt(id, step, place, stage) : medalArt(id, step, place, stage)} width={ART} height={ART} />
        <Defs>{parts.map((d, i) => <ClipPath key={i} id={`brilho${i}`}><Path d={d} /></ClipPath>)}</Defs>
        <G transform={`translate(${x} ${y}) scale(${scale})`}>
          {parts.map((_, i) => (
            <G key={i} clipPath={`url(#brilho${i})`}>
              <AnimatedRect x={shine.interpolate({ inputRange: [0, 1], outputRange: [-wide * 0.3, wide * 1.3] })} y={-6} width={wide * 0.18} height={wide * 1.3} fill={colors.surface} fillOpacity={0.75} transform="skewX(-9)" />
            </G>
          ))}
        </G>
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {kind === 'nivel' ? (
        <>
          <Defs><ClipPath id="premio"><Circle cx={24} cy={24} r={20} /></ClipPath></Defs>
          <Circle cx={24} cy={24} r={21} fill={fill} stroke={line} strokeWidth={3} />
          <G clipPath="url(#premio)">
            <AnimatedRect x={shine.interpolate({ inputRange: [0, 1], outputRange: [-14, 60] })} y={-6} width={9} height={60} fill={colors.surface} fillOpacity={0.75} transform="skewX(-9)" />
          </G>
          <SvgText x={24} y={35} textAnchor="middle" fontFamily={fonts.number} fontSize={33} fill={colors.ink}>{prize.steps[step - 1]}</SvgText>
        </>
      ) : kind === 'elite' || kind === 'liga' ? (
        <>
          <Circle cx={24} cy={24} r={23} fill={id === 'acesso' ? colors.finish : colors.ink} />
          <Path d={kind === 'elite' ? CROWN : id === 'acesso' ? CLIMB : CUP} fill={id === 'acesso' ? colors.ink : colors.finish} />
        </>
      ) : CHECKS.map(({ x, y }) => (
        <G key={x}>
          <Circle cx={x} cy={y} r={7} fill={fill} stroke={line} strokeWidth={1.2} />
          <Path d={checkPath(x, y)} fill="none" stroke={colors.ink} strokeWidth={1.8} />
        </G>
      ))}
    </Svg>
  );
}

/** Desenhado na metade do tamanho e ampliado: o Android fecha o app se a imagem passa de 100 MB. */
const RAY = 900;
const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  rays: { position: 'absolute', width: RAY, height: RAY },
  show: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 14 },
  wave: { position: 'absolute', borderWidth: 6 },
  center: { alignItems: 'center', justifyContent: 'center' },
  words: { alignItems: 'center', gap: 4, width: '100%', maxWidth: 420 },
  centered: { textAlign: 'center' },
  tier: { alignItems: 'center', gap: 6, paddingTop: 8 },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 22, height: 8, borderRadius: 2 },
  chip: { borderRadius: 6, paddingHorizontal: 14, paddingVertical: 3, marginTop: 8 },
  end: { width: '100%', maxWidth: 340, gap: 14, paddingTop: 6 },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, minHeight: 50, borderRadius: 25, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  pressed: { opacity: 0.6 },
});
