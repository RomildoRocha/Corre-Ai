import { StyleSheet, View } from 'react-native';

import { RunRow } from '../components/RunRow';
import { Screen, T } from '../components/ui';
import { formatKmShort, formatMonth } from '../lib/format';
import { groupByMonth } from '../lib/stats';
import { useStore } from '../lib/store';

export default function AllRuns() {
  const { runs } = useStore();
  return (
    <Screen title="Minhas corridas">
      <T variant="title" accessibilityRole="header">Minhas corridas</T>
      {runs.length === 0 && <T variant="soft">Nenhuma corrida ainda. A próxima aparece aqui.</T>}
      {groupByMonth(runs).map((month) => (
        <View key={month.key}>
          <View style={styles.month}>
            <T variant="heading">{formatMonth(month.date)}</T>
            <T variant="soft">{formatKmShort(month.distanceM)} km</T>
          </View>
          {month.runs.map((run) => <RunRow key={run.id} run={run} />)}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  month: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingBottom: 6 },
});
