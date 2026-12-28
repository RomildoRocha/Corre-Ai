import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDay, formatDuration, formatKm, formatPace } from '../lib/format';
import type { Run } from '../lib/types';
import { tooFast } from '../lib/valid';
import { colors, fonts } from '../theme';
import { ManualSeal, Seal } from './ManualSeal';
import { T } from './ui';

export function RunRow({ run }: { run: Run }) {
  return (
    <Link href={{ pathname: '/corrida/[id]', params: { id: run.id } }} asChild>
      <Pressable style={styles.run}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <T style={{ fontFamily: fonts.bodyMedium }}>{formatDay(run.startedAt)}</T>
            {run.source === 'manual' ? <ManualSeal /> : tooFast(run) && <Seal text="Velocidade suspeita" />}
          </View>
          <T variant="soft" numberOfLines={1}>
            {formatDuration(run.durationS)}, ritmo {formatPace(run.distanceM, run.durationS)}/km
          </T>
        </View>
        <T variant="number" style={{ fontSize: 28, lineHeight: 34 }}>{formatKm(run.distanceM)} km</T>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  run: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
