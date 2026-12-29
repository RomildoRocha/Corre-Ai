import { StyleSheet, View } from 'react-native';

import { Shield, streakLabel, WeekBlocks } from '../components/Streak';
import { Screen, T } from '../components/ui';
import { startOfWeek } from '../lib/stats';
import { useStore } from '../lib/store';
import { MAX_SHIELDS, SHIELD_EVERY, streakOf } from '../lib/weekly';
import { colors, fonts } from '../theme';

const WEEKS = 12;
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export default function StreakScreen() {
  const { runs } = useStore();
  const now = new Date();
  const streak = streakOf(runs, now, WEEKS);
  const { count, best, shields, toShield } = streak;
  // Cada mês ocupa a largura das semanas que começam nele.
  const months: { name: string; weeks: number }[] = [];
  for (let i = WEEKS - 1; i >= 0; i--) {
    const monday = startOfWeek(now);
    monday.setDate(monday.getDate() - 7 * i);
    const name = MONTHS[monday.getMonth()];
    const last = months.at(-1);
    if (last?.name === name) last.weeks += 1;
    else months.push({ name, weeks: 1 });
  }
  return (
    <Screen title="Sequência">
      <View style={{ alignItems: 'center' }}>
        <T maxFontSizeMultiplier={1.2} style={styles.number}>{count}</T>
        <T variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>{streakLabel(count)}</T>
        <T variant="soft" style={{ textAlign: 'center' }}>
          {best === 0 ? 'Grave uma corrida para começar.' : best > count ? `Sua melhor sequência é de ${best} ${best === 1 ? 'semana' : 'semanas'}.` : 'Esta é a sua melhor sequência.'}
        </T>
      </View>
      <View style={{ gap: 8 }}>
        <T variant="heading">Últimas {WEEKS} semanas</T>
        <WeekBlocks weeks={streak.weeks} height={44} />
        <View style={styles.months} aria-hidden>
          {months.map((m) => <T key={m.name} variant="soft" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ flex: m.weeks }}>{m.weeks > 1 ? m.name : ''}</T>)}
        </View>
      </View>
      <View>
        <T variant="heading" style={{ paddingBottom: 8 }}>Suas proteções</T>
        <View style={[styles.row, { flexDirection: 'row', alignItems: 'center', gap: 14 }]}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {Array.from({ length: MAX_SHIELDS }, (_, i) => <Shield key={i} size={28} full={i < shields} color={i < shields ? colors.track : colors.trackSoft} />)}
          </View>
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: fonts.bodyBold }}>Você tem {shields} de {MAX_SHIELDS}</T>
            <T variant="soft">
              {toShield === null ? 'É o máximo que dá para guardar.' : `${toShield === 1 ? 'Falta 1 semana' : `Faltam ${toShield} semanas`} para ganhar ${shields === 0 ? 'uma' : 'outra'}.`}
            </T>
          </View>
        </View>
        <View style={styles.row}><T variant="soft">Se você passar uma semana sem correr, uma proteção é usada sozinha e a sequência continua. Essa semana não soma.</T></View>
        <View style={styles.row}><T variant="soft">Você ganha uma a cada {SHIELD_EVERY} semanas corridas. Basta uma corrida gravada com GPS para a semana contar. O troféu Constância não usa proteções.</T></View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  number: { fontFamily: fonts.number, fontSize: 120, lineHeight: 126, color: colors.track },
  months: { flexDirection: 'row', gap: 4 },
  row: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
