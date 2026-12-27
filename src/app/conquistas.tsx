import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Screen, T } from '../components/ui';
import { achievements, currentStreak } from '../lib/achievements';
import { formatFullDate } from '../lib/format';
import { useStore } from '../lib/store';
import { colors, fonts } from '../theme';

export default function Achievements() {
  const { runs } = useStore();
  const all = achievements(runs);
  const won = all.filter((a) => a.run);
  const next = all.filter((a) => !a.run);
  const streak = currentStreak(runs, new Date());
  return (
    <Screen title="Conquistas">
      <View>
        <T variant="title" accessibilityRole="header">Conquistas</T>
        <T variant="soft">{won.length} de {all.length}</T>
      </View>
      <View>
        <T variant="heading">
          {streak === 0 ? 'Comece uma sequência' : streak === 1 ? '1 semana na sequência' : `${streak} semanas seguidas correndo`}
        </T>
        <T variant="soft">Corra pelo menos uma vez por semana, de segunda a domingo, para manter a sequência.</T>
      </View>
      {won.length > 0 && (
        <View>
          <T variant="heading" style={styles.heading}>Você já conquistou</T>
          {won.map((a) => (
            <View key={a.id} style={styles.row}>
              <Medal won />
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: fonts.bodyMedium }}>{a.label}</T>
                {a.run && <T variant="soft">{formatFullDate(a.run.startedAt)}</T>}
              </View>
            </View>
          ))}
        </View>
      )}
      <View>
        <T variant="heading" style={styles.heading}>Próximas</T>
        {next.map((a) => (
          <View key={a.id} style={styles.row}>
            <Medal won={false} />
            <View style={{ flex: 1, gap: 6 }}>
              <View>
                <T style={{ fontFamily: fonts.bodyMedium }}>{a.label}</T>
                <T variant="soft">{a.detail}</T>
              </View>
              <View style={styles.lane}>
                <View style={[styles.done, { width: `${Math.floor(a.progress * 100)}%` }]} />
              </View>
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

function Medal({ won }: { won: boolean }) {
  return (
    <Svg width={40} height={48} viewBox="0 0 40 48">
      <Path d="M10 2h20l-6 18h-8z" fill={won ? colors.track : colors.trackEmpty} />
      <Circle cx={20} cy={31} r={14} fill={won ? colors.finish : colors.background} stroke={won ? colors.track : colors.trackEmpty} strokeWidth={3} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  heading: { paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  lane: { height: 8, borderRadius: 4, backgroundColor: colors.line },
  done: { height: 8, borderRadius: 4, backgroundColor: colors.track },
});
