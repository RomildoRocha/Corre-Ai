import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AndroidDownload } from '../../components/AndroidDownload';
import { CloudCard } from '../../components/CloudCard';
import { CompetitionRow, Race, timeLeft } from '../../components/Competition';
import { GroupRow } from '../../components/Group';
import { ManualSeal } from '../../components/ManualSeal';
import { Mark } from '../../components/Mark';
import { Missions } from '../../components/Missions';
import { RecordingNow } from '../../components/RecordingNow';
import { RouteLine } from '../../components/RouteMap';
import { StreakCard } from '../../components/Streak';
import { Screen, T } from '../../components/ui';
import { UpdateNotice } from '../../components/UpdateNotice';
import { WeekTrack } from '../../components/WeekTrack';
import { closestContest, metricLabel, resultText, type Competition } from '../../lib/compete';
import { formatDuration, formatKm, formatPace, formatWhen } from '../../lib/format';
import { useSocial } from '../../lib/social';
import { newestFirst, weeklyTotals } from '../../lib/stats';
import { loadTrack } from '../../lib/storage';
import { useStore } from '../../lib/store';
import type { Run, Track } from '../../lib/types';
import { missionsOf, NO_HELPING, streakOf } from '../../lib/weekly';
import { colors } from '../../theme';

export default function Home() {
  const { runs, goalM } = useStore();
  const { social } = useSocial();
  const wide = useWindowDimensions().width >= 900;
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));

  const [week] = weeklyTotals(runs, 1, now);
  const last = newestFirst(runs)[0];
  const contest = social && closestContest(social);

  return (
    <Screen title="Corre Aí" back={false} tab wide={wide}>
      <View style={styles.brand}>
        <Mark size={38} />
        <T variant="title" accessibilityRole="header">Corre Aí</T>
      </View>
      <UpdateNotice />
      <CloudCard />
      <View style={wide ? styles.columns : styles.stack}>
        <View style={[styles.stack, wide && styles.column]}>
          <WeekTrack distanceM={week.distanceM} goalM={goalM} />
          <RecordingNow />
          <StreakCard streak={streakOf(runs, now)} />
          {wide && <AndroidDownload />}
        </View>
        <View style={[styles.stack, wide && styles.column]}>
          <Missions missions={missionsOf(runs, social?.missions ?? NO_HELPING, now)} now={now} />
          {last ? <LastRun key={last.id} run={last} now={now} /> : (
            <View>
              <T variant="heading">Nenhuma corrida ainda</T>
              <T variant="soft">Toque em Correr para gravar a primeira com o GPS do celular, e ela aparece aqui.</T>
            </View>
          )}
          {contest && (
            <View>
              <T variant="heading" style={{ paddingBottom: 6 }}>Competição mais disputada</T>
              {contest.group && <GroupRow group={contest.group} />}
              {contest.duel && <Duel competition={contest.duel} now={now} />}
            </View>
          )}
        </View>
      </View>
      {!wide && <AndroidDownload />}
    </Screen>
  );
}

function LastRun({ run, now }: { run: Run; now: Date }) {
  const { sync } = useStore();
  const [track, setTrack] = useState<Track | null>(null);
  useEffect(() => {
    let current = true;
    loadTrack(run.id).then((t) => { if (current) setTrack(t); }, () => undefined);
    return () => { current = false; };
    // O trajeto pode chegar depois da corrida, na sincronização.
  }, [run.id, sync.lastAt]);
  const route = (track?.segments ?? []).some((s) => s.length > 1);
  return (
    <View style={{ gap: 8 }}>
      <T variant="heading">Última corrida</T>
      <Link href={{ pathname: '/corrida/[id]', params: { id: run.id } }} asChild>
        <Pressable style={styles.card}>
          {track && route && <View style={{ width: 100 }}><RouteLine segments={track.segments} color={colors.track} width={100} height={62} stroke={3} /></View>}
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <T variant="number" style={{ fontSize: 30, lineHeight: 36 }}>{formatKm(run.distanceM)} km</T>
              {run.source === 'manual' && <ManualSeal />}
            </View>
            <T variant="soft">{formatWhen(run.startedAt, now)}</T>
            <T variant="soft">{formatDuration(run.durationS)}, ritmo {formatPace(run.distanceM, run.durationS)}/km</T>
          </View>
        </Pressable>
      </Link>
    </View>
  );
}

function Duel({ competition: c, now }: { competition: Competition; now: Date }) {
  // A geral soma três placares; aqui basta o resumo.
  if (c.metric === 'general') return <CompetitionRow competition={c} />;
  return (
    <Link href={{ pathname: '/competicao/[id]', params: { id: c.id } }} asChild>
      <Pressable accessibilityLabel={`${metricLabel(c)} com ${c.opponent.name}. ${resultText(c)}. ${timeLeft(c, now)}`} style={styles.duel}>
        <Race competition={c} />
        <T variant="soft">{resultText(c)}. {timeLeft(c, now)}</T>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  columns: { flexDirection: 'row', gap: 56, alignItems: 'flex-start' },
  column: { flex: 1 },
  stack: { gap: 28 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 16, borderRadius: 12, backgroundColor: colors.surface },
  duel: { gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
