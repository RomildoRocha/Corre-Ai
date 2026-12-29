import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import type { Streak, WeekMark } from '../lib/weekly';
import { colors, fonts } from '../theme';
import { T } from './ui';

export const streakLabel = (count: number): string => (count === 1 ? 'semana na sequência' : 'semanas seguidas');

function hint({ count, safe, shields }: Streak): string {
  if (safe) return 'Esta semana já conta. A próxima começa segunda.';
  if (count === 0) return 'Corra até domingo para começar sua sequência.';
  return `Corra até domingo para chegar a ${count + 1}.${shields > 0 ? ' Se não der, uma proteção segura a sequência.' : ''}`;
}

/** O quadro do Início. Abre a tela da sequência. */
export function StreakCard({ streak }: { streak: Streak }) {
  const label = `${streak.count} ${streakLabel(streak.count)}`;
  return (
    <Link href="/sequencia" asChild>
      <Pressable accessibilityLabel={`${label}. ${hint(streak)}`} style={styles.card}>
        <View style={styles.head}>
          <T maxFontSizeMultiplier={1.2} style={styles.number}>{streak.count}</T>
          <View style={{ flex: 1 }}>
            <T variant="heading">{streakLabel(streak.count)}</T>
            <T style={styles.hint}>{hint(streak)}</T>
          </View>
        </View>
        <Footprints weeks={trailOf(streak.weeks)} />
      </Pressable>
    </Link>
  );
}

/** A sequência atual e o que vem depois dela, sempre com pelo menos uma semana pela frente. */
function trailOf(weeks: WeekMark[]): (WeekMark | 'next')[] {
  const trail = weeks.slice(weeks.lastIndexOf('missed') + 1).slice(-(STEPS - 1));
  return [...trail, ...Array.from({ length: STEPS - trail.length }, () => 'next' as const)];
}
const STEPS = 8;

/** Uma pegada por semana: escura quando já houve corrida, só o contorno na atual sem corrida, apagada nas próximas. */
function Footprints({ weeks }: { weeks: (WeekMark | 'next')[] }) {
  return (
    <View style={styles.steps}>
      <Svg width="100%" height="100%" viewBox="0 0 336 58" style={StyleSheet.absoluteFill} aria-hidden>
        {weeks.map((mark, i) => {
          const x = 6 + i * 41.5;
          const low = i % 2 === 1;
          if (mark === 'shield') {
            return (
              <G key={i} transform={`translate(${x + 8} ${low ? 32 : 4})`}>
                <Path d="M10 1.500L18.500 4.500V11c0 5.500-3.500 8.800-8.500 10.500C5 19.800 1.500 16.500 1.500 11V4.500z" fill={colors.ink} />
              </G>
            );
          }
          const open = mark === 'open';
          const color = mark === 'next' ? colors.finishDeep : colors.ink;
          const shape = open ? { fill: 'none', stroke: color, strokeWidth: 2 } : { fill: color };
          return (
            <G key={i} transform={`translate(${x} ${low ? 43 : 15}) rotate(${low ? 5 : -5}) scale(1 ${low ? 1 : -1})`}>
              <Path d="M0-5C0-9 5-9 11-7L11 7C4 8 0 6 0 0z" {...shape} />
              <Path d="M14-6.500C22-10 36-11 36-1 36 8 24 9 14 6.500z" {...shape} />
              {!open && <Path d="M19-9V9M24-10V10M29-10V10" stroke={colors.finish} strokeWidth={1.8} />}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

const SPOKEN: Record<WeekMark, string> = { ran: 'com corrida', shield: 'com proteção', missed: 'sem corrida', open: 'atual, ainda sem corrida' };

/** Um bloco por semana; o último é a atual. */
export function WeekBlocks({ weeks, height }: { weeks: WeekMark[]; height: number }) {
  const summary = (['ran', 'shield', 'missed', 'open'] as const).map((mark) => [weeks.filter((w) => w === mark).length, SPOKEN[mark]] as const);
  return (
    <View
      accessible accessibilityRole="image" style={styles.blocks}
      accessibilityLabel={`Últimas ${weeks.length} semanas: ${summary.filter(([n]) => n > 0).map(([n, text]) => `${n} ${text}`).join(', ')}`}>
      {weeks.map((mark, i) => {
        const current = i === weeks.length - 1;
        return (
          <View
            key={i}
            style={[
              styles.block, { height, backgroundColor: mark === 'ran' ? (current ? colors.finish : colors.track) : mark === 'shield' ? colors.ink : colors.trackEmpty },
              mark === 'open' && styles.open,
            ]}>
            {mark === 'shield' && <Shield size={12} color={colors.surface} />}
          </View>
        );
      })}
    </View>
  );
}

export function Shield({ size, color, full = false }: { size: number; color: string; full?: boolean }) {
  return (
    <Svg width={size} height={size * 1.15} viewBox="0 0 20 23" aria-hidden>
      <Path d="M10 1.500L18.500 4.500V11c0 5.500-3.500 8.800-8.500 10.500C5 19.800 1.500 16.500 1.500 11V4.500z" fill={full ? color : 'none'} stroke={color} strokeWidth={2.2} strokeLinejoin="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 18, borderRadius: 22, backgroundColor: colors.finish },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  number: { fontFamily: fonts.number, fontSize: 72, lineHeight: 74, color: colors.ink },
  hint: { fontSize: 15, lineHeight: 21 },
  /** A proporção fica aqui: num Svg de altura 100%, o Android calcula um desenho enorme e fecha o app. */
  steps: { width: '100%', aspectRatio: 336 / 58 },
  blocks: { flexDirection: 'row', gap: 4 },
  block: { flex: 1, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  open: { backgroundColor: 'transparent', borderWidth: 2.5, borderColor: colors.track },
});
