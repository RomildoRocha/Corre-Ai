import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { daysLeft, type Mission } from '../lib/weekly';
import { colors, fonts } from '../theme';
import { T } from './ui';

export function Missions({ missions, now }: { missions: Mission[]; now: Date }) {
  const days = daysLeft(now);
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.head}>
        <T variant="heading">Missões da semana</T>
        <T variant="soft">{days === 1 ? 'Último dia' : `${days} dias restantes`}</T>
      </View>
      <View style={styles.cards}>
        {missions.map((m) => {
          const card = (
            <>
              <Ring mission={m} />
              <T maxFontSizeMultiplier={1.3} style={styles.title}>{m.title}</T>
              <T variant="soft" maxFontSizeMultiplier={1.3} style={styles.detail}>{m.detail}</T>
            </>
          );
          const label = `${m.title}. ${m.detail}. ${m.done ? 'Ganhou' : 'Vale'} 1 XP.`;
          return m.kind === 'amigo' && !m.done
            ? <Pressable key={m.kind} accessibilityRole="link" accessibilityLabel={label} onPress={() => router.navigate('/amigos')} style={styles.card}>{card}</Pressable>
            : <View key={m.kind} accessible accessibilityLabel={label} style={styles.card}>{card}</View>;
        })}
      </View>
      <T variant="soft">Cada missão cumprida vale 1 XP.</T>
    </View>
  );
}

const ROUND = 2 * Math.PI * 28;

function Ring({ mission: { goal, progress, done } }: { mission: Mission }) {
  return (
    <View style={styles.ring}>
      <Svg width={66} height={66} viewBox="0 0 66 66" aria-hidden>
        {done ? (
          <>
            <Circle cx={33} cy={33} r={32} fill={colors.finish} />
            <Path d="M20 34l9 9 18-20" fill="none" stroke={colors.ink} strokeWidth={6} />
          </>
        ) : (
          <>
            <Circle cx={33} cy={33} r={28} fill="none" stroke={colors.trackEmpty} strokeWidth={8} />
            {progress > 0 && <Circle cx={33} cy={33} r={28} fill="none" stroke={colors.track} strokeWidth={8} strokeDasharray={[progress * ROUND, ROUND]} transform="rotate(-90 33 33)" />}
            {!goal && <Path d="M33 45C23 38 21 33 21 29c0-7 9-8 12-2 3-6 12-5 12 2 0 4-2 9-12 16z" fill={colors.ink} />}
          </>
        )}
      </Svg>
      {!done && goal !== '' && <T allowFontScaling={false} style={styles.goal}>{goal}</T>}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12 },
  cards: { flexDirection: 'row', gap: 8 },
  card: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 14, paddingHorizontal: 6, borderRadius: 18, backgroundColor: colors.surface },
  ring: { width: 66, height: 66, marginBottom: 6 },
  goal: { position: 'absolute', left: 0, right: 0, top: 19, textAlign: 'center', fontFamily: fonts.number, fontSize: 22, lineHeight: 28 },
  title: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 19, textAlign: 'center' },
  detail: { fontSize: 14, lineHeight: 18, textAlign: 'center' },
});
