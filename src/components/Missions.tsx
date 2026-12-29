import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { daysLeft, type Mission } from '../lib/weekly';
import { colors, fonts } from '../theme';
import { T } from './ui';

export function Missions({ missions, now }: { missions: Mission[]; now: Date }) {
  const days = daysLeft(now);
  return (
    <View>
      <View style={styles.head}>
        <T variant="heading">Missões da semana</T>
        <T variant="soft">{days === 1 ? 'Último dia' : `${days} dias restantes`}</T>
      </View>
      {missions.map((m) => {
        const row = (
          <>
            <Ring progress={m.progress} done={m.done} />
            <View style={{ flex: 1 }}>
              <T style={{ fontFamily: fonts.bodyMedium }}>{m.title}</T>
              <T variant="soft">{m.detail}</T>
            </View>
            <View style={[styles.xp, m.done && styles.won]}>
              <T maxFontSizeMultiplier={1.3} style={[styles.xpText, m.done && { color: colors.ink }]}>+1 XP</T>
            </View>
          </>
        );
        const label = `${m.title}. ${m.detail}. ${m.done ? 'Ganhou' : 'Vale'} 1 XP.`;
        return m.kind === 'amigo' && !m.done
          ? <Pressable key={m.kind} accessibilityRole="link" accessibilityLabel={label} onPress={() => router.navigate('/amigos')} style={styles.row}>{row}</Pressable>
          : <View key={m.kind} accessible accessibilityLabel={label} style={styles.row}>{row}</View>;
      })}
    </View>
  );
}

const ROUND = 2 * Math.PI * 12;

function Ring({ progress, done }: { progress: number; done: boolean }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28" aria-hidden>
      {done ? (
        <>
          <Circle cx={14} cy={14} r={14} fill={colors.track} />
          <Path d="M8 14.500l4 4 8-9" fill="none" stroke={colors.surface} strokeWidth={3} />
        </>
      ) : (
        <>
          <Circle cx={14} cy={14} r={12} fill="none" stroke={colors.trackEmpty} strokeWidth={4} />
          {progress > 0 && <Circle cx={14} cy={14} r={12} fill="none" stroke={colors.track} strokeWidth={4} strokeDasharray={[progress * ROUND, ROUND]} transform="rotate(-90 14 14)" />}
        </>
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12, paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.line },
  xp: { borderRadius: 4, paddingHorizontal: 7 },
  won: { backgroundColor: colors.finish },
  xpText: { fontFamily: fonts.number, fontSize: 18, lineHeight: 25, color: colors.inkSoft },
});
