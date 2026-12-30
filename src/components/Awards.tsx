import { memo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { achievements, eliteTrophies, families, type Levels } from '../lib/achievements';
import { ART, medalArt, trophyArt, type Stage } from '../lib/art';
import { CROWN } from '../lib/mark';
import { LEVELS, medals } from '../lib/medals';
import { colors, fonts } from '../theme';
import { Shapes } from './Shapes';
import { T } from './ui';

/** Tudo o que existe para ganhar. Um tipo novo entra na estante sozinho. */
const TROPHIES = families(achievements([]));
const ELITE = families(eliteTrophies([]));
const MEDALS = medals([]);
const BOX = { x: 0, y: 0, size: ART };

type ArtProps = { id: string; level: number; size?: number; stage?: Stage };

/** O troféu de uma família. Com nível 0, o lugar fica vazio. */
export const Trophy = memo(function Trophy({ id, level, size = 64, stage }: ArtProps) {
  return <Svg width={size} height={size} viewBox={`0 0 ${ART} ${ART}`} aria-hidden><Shapes shapes={trophyArt(id, level, BOX, stage)} width={ART} height={ART} /></Svg>;
});

/** De 0, sem medalha, a 3, ouro. */
export const Medal = memo(function Medal({ id, level, size = 64, stage }: ArtProps) {
  return <Svg width={size} height={size} viewBox={`0 0 ${ART} ${ART}`} aria-hidden><Shapes shapes={medalArt(id, level, BOX, stage)} width={ART} height={ART} /></Svg>;
});

type ShelfProps = { levels: Levels | null; onPick?: (id: string) => void; bleed?: boolean };

/** Um lugar fixo para cada troféu que existe, sempre na mesma ordem. Null enquanto carrega. */
export const TrophyShelf = (props: ShelfProps) => <Trophies title="Troféus" perRow={4} list={TROPHIES} {...props} />;
/** Uma vitrine só da Elite: escura, com a tábua dourada e uma luz sobre cada troféu. */
export const EliteShelf = (props: ShelfProps) => <Trophies title="Troféus da Elite" perRow={3} list={ELITE} showcase {...props} />;

function Trophies({ title, perRow, list, levels, onPick, bleed, showcase }: ShelfProps & { title: string; perRow: number; list: typeof TROPHIES; showcase?: boolean }) {
  return (
    <Shelf title={title} perRow={perRow} bleed={bleed} showcase={showcase} slots={list.map((goals) => {
      const { family } = goals[0];
      const level = levels?.[family] ?? 0;
      const best = goals[level - 1];
      return {
        id: family, name: family, caption: best?.short ?? (levels ? 'ainda não' : ' '), label: best && `${best.label}, ${best.short}`,
        icon: <Trophy id={family} level={level} size={84} stage={showcase ? 'ink' : undefined} />, onPress: onPick && (() => onPick(family)),
      };
    })} />
  );
}

export function MedalShelf({ levels, onPick, bleed }: ShelfProps) {
  return (
    <Shelf title="Medalhas de competição" perRow={4} bleed={bleed} slots={MEDALS.map((m) => {
      const level = levels?.[m.id] ?? 0;
      return {
        id: m.id, name: m.label, caption: LEVELS[level - 1]?.toLowerCase() ?? (levels ? 'ainda não' : ' '),
        icon: <Medal id={m.id} level={level} size={76} />, onPress: onPick && (() => onPick(m.id)),
      };
    })} />
  );
}

type SlotInfo = { id: string; name: string; caption: string; label?: string; icon: ReactNode; onPress?: () => void };

/** `bleed` leva as tábuas até as bordas da tela. */
function Shelf({ title, slots, perRow, bleed, showcase }: { title: string; slots: SlotInfo[]; perRow: number; bleed?: boolean; showcase?: boolean }) {
  const rows = Array.from({ length: Math.ceil(slots.length / perRow) }, (_, i) => slots.slice(i * perRow, (i + 1) * perRow));
  if (showcase) {
    return (
      <View style={[styles.showcase, bleed ? { marginHorizontal: -20 } : { borderRadius: 22 }]}>
        <View style={styles.sign}>
          <Svg width={30} height={30} viewBox="0 0 48 48" aria-hidden><Path d={CROWN} fill={colors.finish} /></Svg>
          <T accessibilityRole="header" style={styles.signText}>{title}</T>
        </View>
        {rows.map((row) => (
          <View key={row[0].id}>
            <View aria-hidden style={styles.lights}>
              {row.map((slot) => (
                <View key={slot.id} style={{ flex: 1 }}>
                  <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><Path d="M38 0H62L98 100H2z" fill={colors.nightLane} fillOpacity={0.75} /></Svg>
                </View>
              ))}
            </View>
            <View style={[styles.board, styles.goldBoard]} />
            <View style={styles.row}>{row.map((slot) => <Slot key={slot.id} {...slot} dark />)}</View>
          </View>
        ))}
      </View>
    );
  }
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

function Slot({ name, caption, label, icon, onPress, dark }: SlotInfo & { dark?: boolean }) {
  const content = (
    <>
      <View style={styles.icon}>{icon}</View>
      <T maxFontSizeMultiplier={1.2} style={styles.name}>{name}</T>
      {!onPress && <T variant="soft" maxFontSizeMultiplier={1.2} style={[styles.caption, dark && { color: colors.ink }]}>{caption}</T>}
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

const ICON = 86;

const styles = StyleSheet.create({
  shelf: { gap: 14 },
  showcase: { backgroundColor: colors.ink, paddingTop: 16, overflow: 'hidden' },
  sign: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingBottom: 14 },
  signText: { fontFamily: fonts.number, fontSize: 26, lineHeight: 30, color: colors.finish },
  lights: { position: 'absolute', left: 0, right: 0, top: 0, height: ICON, flexDirection: 'row' },
  goldBoard: { backgroundColor: colors.finish, borderTopColor: colors.finishSoft },
  row: { flexDirection: 'row' },
  board: { position: 'absolute', left: 0, right: 0, top: ICON, bottom: 0, backgroundColor: colors.trackEmpty, borderTopWidth: 5, borderTopColor: colors.track },
  rounded: { borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
  slot: { flex: 1, alignItems: 'center', paddingHorizontal: 2, paddingBottom: 10 },
  icon: { height: ICON, justifyContent: 'flex-end' },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 19, textAlign: 'center', paddingTop: 14 },
  caption: { fontSize: 13, lineHeight: 17, textAlign: 'center' },
});
