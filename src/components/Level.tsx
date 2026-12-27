import { StyleSheet, View } from 'react-native';

import { LEVEL_STARTS, levelOf, nextLevelAt } from '../lib/xp';
import { colors, fonts } from '../theme';
import { T } from './ui';

/** O nível ao lado do nome. Some enquanto o XP da pessoa ainda não foi calculado. */
export function LevelTag({ xp }: { xp?: number }) {
  if (xp === undefined) return null;
  return (
    <View style={styles.tag}>
      <T numberOfLines={1} style={styles.text}>Nível {levelOf(xp)}</T>
    </View>
  );
}

/** O nível com o caminho até o próximo, para o perfil. */
export function LevelProgress({ xp }: { xp: number }) {
  const level = levelOf(xp);
  const next = nextLevelAt(xp);
  const start = LEVEL_STARTS[level - 1];
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.head}>
        <T variant="number" style={{ fontSize: 28, lineHeight: 32 }}>Nível {level}</T>
        <T variant="number" style={{ fontSize: 20, lineHeight: 26 }}>{xp} XP</T>
      </View>
      <View style={styles.lane}>
        <View style={[styles.done, { width: `${next === null ? 100 : Math.floor(((xp - start) / (next - start)) * 100)}%` }]} />
      </View>
      <T variant="soft">{next === null ? 'Nível máximo.' : `${next - xp === 1 ? 'Falta' : 'Faltam'} ${next - xp} XP para o nível ${level + 1}.`}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { alignSelf: 'center', paddingHorizontal: 8, borderRadius: 4, backgroundColor: colors.track },
  text: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 20, color: colors.surface },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  lane: { height: 12, backgroundColor: colors.line, borderRightWidth: 4, borderRightColor: colors.finish },
  done: { height: 12, backgroundColor: colors.track, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
});
