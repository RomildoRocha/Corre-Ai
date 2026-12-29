import { Link, useFocusEffect, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AndroidDownload } from '../../components/AndroidDownload';
import { CloudCard } from '../../components/CloudCard';
import { CompetitionRow, Race, timeLeft } from '../../components/Competition';
import { GroupRow } from '../../components/Group';
import { ManualSeal } from '../../components/ManualSeal';
import { Missions } from '../../components/Missions';
import { PlanCard } from '../../components/PlanCard';
import { RecordingNow } from '../../components/RecordingNow';
import { RouteLine } from '../../components/RouteMap';
import { StreakCard } from '../../components/Streak';
import { Screen, T } from '../../components/ui';
import { UpdateNotice } from '../../components/UpdateNotice';
import { WeekScene } from '../../components/WeekScene';
import { closestContest, metricLabel, resultText, type Competition } from '../../lib/compete';
import { formatDuration, formatKm, formatPace, formatWhen } from '../../lib/format';
import { useLook } from '../../lib/look';
import { useSocial } from '../../lib/social';
import { newestFirst, weeklyTotals } from '../../lib/stats';
import { loadTrack } from '../../lib/storage';
import { useStore } from '../../lib/store';
import type { Run, Track } from '../../lib/types';
import { missionsOf, NO_HELPING, streakOf } from '../../lib/weekly';
import { colors } from '../../theme';

export default function Home() {
  const { runs, goalM } = useStore();
  const { social, elite } = useSocial();
  const { scene: chosen } = useLook(elite === true);
  const wide = useWindowDimensions().width >= 900;
  const focused = useIsFocused();
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));

  const [week] = weeklyTotals(runs, 1, now);
  const last = newestFirst(runs)[0];
  const contest = social && closestContest(social);

  const scene = <WeekScene distanceM={week.distanceM} goalM={goalM} framed={wide} scene={chosen} />;

  return (
    <Screen title="Corre Aí" back={false} tab wide={wide} hero={wide ? undefined : scene}>
      {focused && !wide && <StatusBar style="light" />}
      <View style={wide ? styles.columns : styles.stack}>
        <View style={[styles.stack, wide && styles.column]}>
          {wide && scene}
          <View style={[styles.over, wide && { marginHorizontal: 16 }]}>
            <RecordingNow />
            <UpdateNotice />
            <CloudCard />
            <StreakCard streak={streakOf(runs, now)} />
            {elite && <PlanCard runs={runs} now={now} />}
          </View>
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
    <View style={{ gap: 10 }}>
      <T variant="heading">Última corrida</T>
      <Link href={{ pathname: '/corrida/[id]', params: { id: run.id } }} asChild>
        <Pressable style={styles.card}>
          {track && route && (
            <View style={styles.route}>
              <View style={StyleSheet.absoluteFill}>
                <Svg width="100%" height="100%" viewBox="0 0 340 180" preserveAspectRatio="xMidYMid slice" aria-hidden>
                  {[40, 80, 120, 160, 200, 240].map((r) => <Circle key={r} cx={300} cy={170} r={r} fill="none" stroke={colors.meadowLine} strokeWidth={14} />)}
                </Svg>
              </View>
              <RouteLine segments={track.segments} color={colors.track} width={340} height={170} stroke={6} />
            </View>
          )}
          <View style={styles.result}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <T variant="number" style={{ fontSize: 36, lineHeight: 42 }}>{formatKm(run.distanceM)} km</T>
              {run.source === 'manual' && <ManualSeal />}
            </View>
            <View>
              <T variant="soft">{formatWhen(run.startedAt, now)}</T>
              <T variant="soft">{formatDuration(run.durationS)}, ritmo {formatPace(run.distanceM, run.durationS)}/km</T>
            </View>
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
  /** O primeiro cartão cobre o pé da cena. */
  over: { marginTop: -56, marginHorizontal: -4, gap: 16 },
  columns: { flexDirection: 'row', gap: 40, alignItems: 'flex-start' },
  column: { flex: 1 },
  stack: { gap: 28 },
  card: { borderRadius: 22, overflow: 'hidden', backgroundColor: colors.surface },
  route: { alignItems: 'center', paddingVertical: 10, backgroundColor: colors.meadow },
  result: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 14, paddingHorizontal: 18, paddingVertical: 14 },
  duel: { gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
