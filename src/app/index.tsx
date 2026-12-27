import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AndroidDownload } from '../components/AndroidDownload';
import { CompetitionRow } from '../components/Competition';
import { GroupRow } from '../components/Group';
import { Records } from '../components/Insights';
import { ManualSeal, Seal } from '../components/ManualSeal';
import { Mark } from '../components/Mark';
import { RecordingNow } from '../components/RecordingNow';
import { Button, Screen, T } from '../components/ui';
import { UpdateNotice } from '../components/UpdateNotice';
import { WeeksChart } from '../components/WeeksChart';
import { WeekTrack } from '../components/WeekTrack';
import { achievements, currentStreak } from '../lib/achievements';
import { formatDay, formatDuration, formatKm, formatKmShort, formatMonth, formatPace } from '../lib/format';
import { groupByMonth, weeklyTotals } from '../lib/stats';
import { useSocial, waitingCount } from '../lib/social';
import { earnedCount, medals } from '../lib/medals';
import { useStore } from '../lib/store';
import type { Run } from '../lib/types';
import { tooFast } from '../lib/valid';
import { colors, fonts } from '../theme';

export default function Home() {
  const { runs, goalM } = useStore();
  const { social } = useSocial();
  const wide = useWindowDimensions().width >= 900;
  const [now, setNow] = useState(() => new Date());

  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
    }, []),
  );

  // Pedidos e convites esperando uma resposta minha.
  const waiting = social ? waitingCount(social) : 0;
  const playing = social?.competitions.filter((c) => c.status === 'active') ?? [];
  const groups = social?.groups.filter((g) => g.status === 'active') ?? [];
  const streak = currentStreak(runs, now);
  const personal = achievements(runs, now, social?.invited.ran);
  const contestMedals = earnedCount(medals(social?.results ?? []));
  const weeks = weeklyTotals(runs, 12, now);

  return (
    <Screen title="Corre Aí" back={false} wide={wide}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <Mark size={38} />
          <T variant="title" accessibilityRole="header">Corre Aí</T>
        </View>
        <View style={styles.links}>
          <Link href="/perfil" style={styles.link}>Perfil</Link>
          <Link href="/amigos" style={styles.link}>{waiting > 0 ? `Amigos (${waiting})` : 'Amigos'}</Link>
          <Link href="/ajustes" style={styles.link}>Ajustes</Link>
        </View>
      </View>
      <UpdateNotice />
      <View style={wide ? styles.columns : styles.stack}>
        <View style={[styles.stack, wide && styles.column]}>
          <WeekTrack distanceM={weeks[weeks.length - 1].distanceM} goalM={goalM} />
          <View style={styles.actions}>
            <RecordingNow />
            <Button kind="secondary" label="Digitar uma corrida" onPress={() => router.push('/nova')} />
            <AndroidDownload />
          </View>
          {playing.length + groups.length > 0 && (
            <View>
              <T variant="heading" style={{ paddingBottom: 6 }}>Competições em andamento</T>
              {groups.map((g) => <GroupRow key={g.id} group={g} />)}
              {playing.map((c) => <CompetitionRow key={c.id} competition={c} />)}
            </View>
          )}
          {runs.length > 0 && <WeeksChart weeks={weeks} goalM={goalM} />}
          {runs.length > 0 && (
            <View>
              <T variant="heading">Conquistas</T>
              <T variant="soft">
                {personal.filter((a) => a.done).length} de {personal.length} particulares
                {contestMedals > 0 ? ` e ${contestMedals} de competição` : ''}
                {streak > 1 ? `. ${streak} semanas seguidas correndo` : ''}
              </T>
              <Link href="/conquistas" style={styles.link}>Ver conquistas</Link>
            </View>
          )}
          {runs.length > 0 && <Records runs={runs} />}
        </View>
        <View style={[styles.stack, wide && styles.column]}>
          {runs.length === 0 && (
            <View>
              <T variant="heading">Nenhuma corrida ainda</T>
              <T variant="soft">Grave a próxima com o GPS do celular ou digite uma que você já fez. Ela aparece aqui.</T>
            </View>
          )}
          {groupByMonth(runs).map((month) => (
            <View key={month.key}>
              <View style={styles.month}>
                <T variant="heading">{formatMonth(month.date)}</T>
                <T variant="soft">{formatKmShort(month.distanceM)} km</T>
              </View>
              {month.runs.map((run) => <RunRow key={run.id} run={run} />)}
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}

function RunRow({ run }: { run: Run }) {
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
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  header: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, justifyContent: 'space-between', alignItems: 'center' },
  links: { flexDirection: 'row', gap: 20 },
  link: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 10 },
  columns: { flexDirection: 'row', gap: 56, alignItems: 'flex-start' },
  column: { flex: 1 },
  stack: { gap: 28 },
  actions: { gap: 12 },
  month: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingBottom: 6 },
  run: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
