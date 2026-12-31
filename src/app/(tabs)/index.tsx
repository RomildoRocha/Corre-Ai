import { Link, useFocusEffect, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AndroidDownload } from '../../components/AndroidDownload';
import { CloudCard } from '../../components/CloudCard';
import { CompetitionRow, Race, timeLeft } from '../../components/Competition';
import { GroupRow } from '../../components/Group';
import { LatestRuns, RUNS_AT_ONCE } from '../../components/LatestRuns';
import { Missions } from '../../components/Missions';
import { PlanCard } from '../../components/PlanCard';
import { RecordingNow } from '../../components/RecordingNow';
import { StreakCard } from '../../components/Streak';
import { Screen, T } from '../../components/ui';
import { UpdateNotice } from '../../components/UpdateNotice';
import { WeekScene } from '../../components/WeekScene';
import { closestContest, metricLabel, resultText, type Competition } from '../../lib/compete';
import { useSocial } from '../../lib/social';
import { newestFirst, weeklyTotals } from '../../lib/stats';
import { useStore } from '../../lib/store';
import { missionsOf, NO_HELPING, streakOf } from '../../lib/weekly';
import { colors } from '../../theme';

export default function Home() {
  const { runs, goalM } = useStore();
  const { social, elite } = useSocial();
  const wide = useWindowDimensions().width >= 900;
  const focused = useIsFocused();
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));

  const [week] = weeklyTotals(runs, 1, now);
  const latest = useMemo(() => newestFirst(runs), [runs]);
  const [shown, setShown] = useState(RUNS_AT_ONCE);
  const more = () => { if (shown < latest.length) setShown(shown + RUNS_AT_ONCE); };
  const contest = social && closestContest(social);

  const scene = <WeekScene distanceM={week.distanceM} goalM={goalM} framed={wide} />;

  return (
    <Screen title="Corre Aí" back={false} tab wide={wide} hero={wide ? undefined : scene} onEnd={more}>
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
          {/* Antes das corridas: a lista delas pode ser bem comprida. */}
          {contest && (
            <View>
              <T variant="heading" style={{ paddingBottom: 6 }}>Competição mais disputada</T>
              {contest.group && <GroupRow group={contest.group} />}
              {contest.duel && <Duel competition={contest.duel} now={now} />}
            </View>
          )}
          {!wide && <AndroidDownload />}
          {latest.length > 0 ? <LatestRuns runs={latest} now={now} shown={shown} onMore={more} /> : (
            <View>
              <T variant="heading">Nenhuma corrida ainda</T>
              <T variant="soft">Toque em Correr para gravar a primeira com o GPS do celular, e ela aparece aqui.</T>
            </View>
          )}
        </View>
      </View>
    </Screen>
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
  duel: { gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
