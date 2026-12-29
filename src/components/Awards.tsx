import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { achievements, families, type Levels } from '../lib/achievements';
import { LEVELS, medals } from '../lib/medals';
import { colors, fonts } from '../theme';
import { T } from './ui';

export const MEDAL_COLORS = [colors.bronze, colors.silver, colors.finish];
/** Tudo o que existe para ganhar. Um tipo novo entra na estante sozinho. */
const TROPHIES = families(achievements([]));
const MEDALS = medals([]);

/** Sem nível, o lugar fica vazio. */
export function Trophy({ level, size = 48, look }: { level?: string; size?: number; look?: { line: string; fill: string } }) {
  const line = look?.line ?? (level ? colors.track : colors.trackSoft);
  const fill = look?.fill ?? (level ? colors.finish : colors.background);
  return (
    <View style={{ width: size, alignItems: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path d="M12 9H4c0 9 3 13 10 14M36 9h8c0 9-3 13-10 14" fill="none" stroke={line} strokeWidth={3} />
        <Path d="M24 32v7M14 43h20" stroke={line} strokeWidth={5} />
        <Path d="M11 4h26v13c0 10-5 16-13 16S11 27 11 17z" fill={fill} stroke={line} strokeWidth={3} />
      </Svg>
      {level && <T aria-hidden allowFontScaling={false} style={[styles.level, { width: size, top: size * 0.15, fontSize: size * 0.375, lineHeight: size * 0.46, color: look?.line ?? colors.ink }]}>{level}</T>}
    </View>
  );
}

/** De 0, sem medalha, a 3, ouro. */
export function Medal({ level, size = 48 }: { level: number; size?: number }) {
  const line = level > 0 ? colors.track : colors.trackSoft;
  return (
    <View style={{ width: size, alignItems: 'center' }}>
      <Svg width={size / 1.2} height={size} viewBox="0 0 40 48">
        <Path d="M10 2h20l-6 18h-8z" fill={line} />
        <Circle cx={20} cy={31} r={14} fill={MEDAL_COLORS[level - 1] ?? colors.background} stroke={line} strokeWidth={3} />
      </Svg>
    </View>
  );
}

type ShelfProps = { levels: Levels | null; onPick?: (id: string) => void; bleed?: boolean };

/** Um lugar fixo para cada troféu que existe, sempre na mesma ordem. Null enquanto carrega. */
export function TrophyShelf({ levels, onPick, bleed }: ShelfProps) {
  return (
    <Shelf title="Troféus" perRow={4} bleed={bleed} slots={TROPHIES.map((goals) => {
      const { family } = goals[0];
      const best = goals[(levels?.[family] ?? 0) - 1];
      return {
        id: family, name: family, caption: best?.short ?? (levels ? 'ainda não' : ' '), label: best && `${best.label}, ${best.short}`,
        icon: <Trophy level={best?.level} size={66} />, onPress: onPick && (() => onPick(family)),
      };
    })} />
  );
}

export function MedalShelf({ levels, onPick, bleed }: ShelfProps) {
  return (
    <Shelf title="Medalhas de competição" perRow={3} bleed={bleed} slots={MEDALS.map((m) => {
      const level = levels?.[m.id] ?? 0;
      return {
        id: m.id, name: m.label, caption: LEVELS[level - 1]?.toLowerCase() ?? (levels ? 'ainda não' : ' '),
        icon: <Medal level={level} size={62} />, onPress: onPick && (() => onPick(m.id)),
      };
    })} />
  );
}

type SlotInfo = { id: string; name: string; caption: string; label?: string; icon: ReactNode; onPress?: () => void };

/** `bleed` leva as tábuas até as bordas da tela. */
function Shelf({ title, slots, perRow, bleed }: { title: string; slots: SlotInfo[]; perRow: number; bleed?: boolean }) {
  const rows = Array.from({ length: Math.ceil(slots.length / perRow) }, (_, i) => slots.slice(i * perRow, (i + 1) * perRow));
  return (
    <View style={styles.shelf}>
      <T variant="heading">{title}</T>
      <View style={[{ gap: 18 }, bleed && { marginHorizontal: -20 }]}>
        {rows.map((row) => (
          <View key={row[0].id}>
            <View style={[styles.board, !bleed && styles.rounded]} />
            <View style={[styles.row, bleed && { paddingHorizontal: 8 }]}>
              {row.map((slot) => <Slot key={slot.id} {...slot} />)}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function Slot({ name, caption, label, icon, onPress }: SlotInfo) {
  const content = (
    <>
      <View style={styles.icon}>{icon}</View>
      <T maxFontSizeMultiplier={1.2} style={styles.name}>{name}</T>
      {!onPress && <T variant="soft" maxFontSizeMultiplier={1.2} style={styles.caption}>{caption}</T>}
    </>
  );
  const text = label ?? `${name}, ${caption}`;
  if (!onPress) return <View accessible accessibilityLabel={text} style={styles.slot}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={text} onPress={onPress} style={({ pressed }) => [styles.slot, pressed && { opacity: 0.6 }]}>
      {content}
    </Pressable>
  );
}

const ICON = 74;

const styles = StyleSheet.create({
  shelf: { gap: 14 },
  row: { flexDirection: 'row' },
  board: { position: 'absolute', left: 0, right: 0, top: ICON, bottom: 0, backgroundColor: colors.trackEmpty, borderTopWidth: 5, borderTopColor: colors.track },
  rounded: { borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
  slot: { flex: 1, alignItems: 'center', paddingHorizontal: 2, paddingBottom: 10 },
  icon: { height: ICON, justifyContent: 'flex-end' },
  level: { position: 'absolute', textAlign: 'center', fontFamily: fonts.number },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 19, textAlign: 'center', paddingTop: 14 },
  caption: { fontSize: 13, lineHeight: 17, textAlign: 'center' },
});
