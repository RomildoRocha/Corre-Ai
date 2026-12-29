import { StyleSheet, View } from 'react-native';

import { formatMoney, goalProgress, type SupportPage } from '../lib/support';
import { colors, fonts } from '../theme';
import { T } from './ui';

/** Cada meta é uma raia. O que chega completa uma de cada vez, de cima para baixo. */
export function GoalLanes({ page }: { page: Pick<SupportPage, 'goals' | 'raisedCents'> }) {
  return (
    <View>
      {goalProgress(page).map((g, i) => (
        <View key={i} style={styles.goal}>
          <View style={styles.line}>
            <T style={styles.name}>{g.title}</T>
            <T style={styles.amount}>{formatMoney(g.cents)}</T>
          </View>
          {g.detail !== '' && <T variant="soft">{g.detail}</T>}
          <View aria-hidden style={styles.lane}>
            <View style={[styles.done, { width: `${(100 * g.gotCents) / g.cents}%` }]} />
            <View style={styles.finish} />
          </View>
          <T variant="soft">{g.done ? 'Meta alcançada.' : g.gotCents > 0 ? `${formatMoney(g.gotCents)} até agora, ${falta(g.cents - g.gotCents)}.` : `${capital(falta(g.cents))}.`}</T>
        </View>
      ))}
    </View>
  );
}

const falta = (cents: number) => `${cents === 100 ? 'falta' : 'faltam'} ${formatMoney(cents)}`;
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

const styles = StyleSheet.create({
  goal: { gap: 4, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.line },
  line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  name: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 17 },
  amount: { fontFamily: fonts.number, fontSize: 24, lineHeight: 28 },
  lane: { height: 16, marginVertical: 4, backgroundColor: colors.line, overflow: 'hidden' },
  done: { height: '100%', backgroundColor: colors.track },
  finish: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 5, backgroundColor: colors.finish },
});
