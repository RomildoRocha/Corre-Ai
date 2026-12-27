import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatKmShort, formatPace, toDateInput } from '../lib/format';
import type { Week } from '../lib/stats';
import { colors } from '../theme';
import { T } from './ui';

const HEIGHT = 120;
const dayMonth = (d: Date) => toDateInput(d).slice(0, 5);

export function WeeksChart({ weeks, goalM }: { weeks: Week[]; goalM: number }) {
  const [picked, setPicked] = useState<number | null>(null);
  const index = picked ?? weeks.length - 1;
  const week = weeks[index];
  const max = Math.max(goalM, ...weeks.map((w) => w.distanceM));
  const end = new Date(week.start);
  end.setDate(end.getDate() + 6);

  return (
    <View style={{ gap: 12 }}>
      <View>
        <T variant="heading">Quilômetros por semana</T>
        <T variant="soft" accessibilityLiveRegion="polite">
          {dayMonth(week.start)} a {dayMonth(end)}: {formatKmShort(week.distanceM)} km
          {week.count > 0 &&
            ` em ${week.count} ${week.count === 1 ? 'corrida' : 'corridas'}, ritmo ${formatPace(week.distanceM, week.durationS)}/km`}
        </T>
      </View>
      <View>
        <View style={styles.plot}>
          {weeks.map((w, i) => (
            <Pressable
              key={w.start.getTime()}
              accessibilityRole="button"
              accessibilityState={{ selected: i === index }}
              accessibilityLabel={`Semana de ${dayMonth(w.start)}: ${formatKmShort(w.distanceM)} km`}
              onPress={() => setPicked(i)}
              onHoverIn={() => setPicked(i)}
              onHoverOut={() => setPicked(null)}
              style={styles.slot}>
              <View style={[
                styles.bar,
                { height: (w.distanceM / max) * HEIGHT, backgroundColor: i === index ? colors.track : colors.trackSoft },
              ]} />
            </Pressable>
          ))}
          <View pointerEvents="none" style={[styles.goal, { bottom: (goalM / max) * HEIGHT }]} />
        </View>
        <View style={styles.axis}>
          <T variant="soft" style={styles.small}>{dayMonth(weeks[0].start)}</T>
          <T variant="soft" style={styles.small}>tracejado: meta de {formatKmShort(goalM)} km</T>
          <T variant="soft" style={styles.small}>esta semana</T>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { height: HEIGHT + 8, flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '70%', maxWidth: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  goal: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.inkSoft },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  small: { fontSize: 13, lineHeight: 18 },
});
