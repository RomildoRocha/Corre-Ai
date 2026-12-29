import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { eliteOnly } from '../components/EliteOnly';
import { PaceChart } from '../components/PaceChart';
import { RouteLine } from '../components/RouteMap';
import { Screen, T } from '../components/ui';
import { paceByMonth, paceOf, predictions, routeGroups, type RouteGroup } from '../lib/analysis';
import { formatDuration, formatFullDate, formatKm, formatPace } from '../lib/format';
import { loadTrack } from '../lib/storage';
import { newestFirst } from '../lib/stats';
import { useStore } from '../lib/store';
import type { Run } from '../lib/types';
import { colors, fonts } from '../theme';

/** Os trajetos mais novos bastam para a comparação, e lê-los todos demoraria. */
const MAX_TRACKS = 80;
const SHOWN = 6;

function Analysis() {
  const { runs, sync } = useStore();
  const [now] = useState(() => new Date());
  const [groups, setGroups] = useState<RouteGroup[] | null>(null);
  useEffect(() => {
    let current = true;
    const latest = newestFirst(runs).filter((r) => r.source === 'gps').slice(0, MAX_TRACKS);
    void Promise.all(latest.map(async (run) => ({ run, segments: (await loadTrack(run.id).catch(() => null))?.segments ?? [] })))
      .then((tracks) => { if (current) setGroups(routeGroups(tracks)); });
    return () => { current = false; };
    // Os trajetos podem chegar depois, na sincronização.
  }, [runs, sync.lastAt]);
  const months = paceByMonth(runs, 12, now);
  const times = predictions(runs, now);
  return (
    <Screen title="Análises">
      <T variant="title" accessibilityRole="header">Análises</T>
      {months.some((m) => m.paceS !== null) ? <PaceChart months={months} /> : <T>O gráfico aparece depois de uma corrida com GPS de 1 km ou mais.</T>}

      <View>
        <T variant="heading" style={{ paddingBottom: 6 }}>Previsão para provas</T>
        {times.length === 0 && <T variant="soft">Grave uma corrida de 1,5 km ou mais para ver a previsão. Vale a dos últimos 90 dias.</T>}
        {times.map(({ label, meters, seconds, slowS, changeS }) => (
          <View key={label} style={styles.row}>
            <View style={{ flex: 1 }}>
              <T style={{ fontFamily: fonts.bodyMedium }}>{label}</T>
              <T variant="soft">Ritmo de {formatPace(meters, seconds)}/km{slowS > seconds ? `, até ${formatDuration(slowS)} se cansar no fim` : ''}</T>
              {changeS !== null && Math.abs(changeS) >= 5 && <T variant="soft">{formatDuration(Math.abs(changeS))} mais {changeS < 0 ? 'rápido' : 'lento'} que há 3 meses</T>}
            </View>
            <T variant="number" style={styles.value}>{formatDuration(seconds)}</T>
          </View>
        ))}
        {times.length > 0 && (
          <T variant="soft" style={styles.note}>
            Sai da corrida dos últimos 90 dias que dá o melhor tempo em cada distância. Quanto mais longe do que você já correu, menos precisa.
          </T>
        )}
      </View>

      <View style={{ gap: 20 }}>
        <View>
          <T variant="heading">No mesmo trajeto</T>
          <T variant="soft" accessibilityLiveRegion="polite">
            {groups === null ? 'Comparando seus trajetos' : groups.length === 0 ? 'Quando você repetir um caminho, no mesmo sentido, as corridas aparecem aqui lado a lado.' : 'Os caminhos que você repetiu, do mais corrido para o menos.'}
          </T>
        </View>
        {groups?.slice(0, 5).map((g) => <SameRoute key={g.best.id} group={g} />)}
      </View>
    </Screen>
  );
}

function SameRoute({ group: { runs, best, segments } }: { group: RouteGroup }) {
  const average = runs.reduce((sum, r) => sum + r.distanceM, 0) / runs.length;
  const gain = Math.round(paceOf(runs[0]) - paceOf(runs[runs.length - 1]));
  return (
    <View style={styles.card}>
      <View style={styles.route}><RouteLine segments={segments} color={colors.track} width={300} height={120} stroke={5} /></View>
      <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
        <T style={styles.head}>{runs.length} corridas de {formatKm(average, 1)} km</T>
        <T variant="soft">{Math.abs(gain) < 2 ? 'O ritmo da última é o mesmo da primeira.' : `A última foi ${formatDuration(Math.abs(gain))}/km mais ${gain < 0 ? 'rápida' : 'lenta'} que a primeira.`}</T>
        {runs.slice(0, SHOWN).map((r) => <RouteRun key={r.id} run={r} best={best} />)}
        {runs.length > SHOWN && <T variant="soft" style={styles.note}>E mais {runs.length - SHOWN} antes destas.</T>}
      </View>
    </View>
  );
}

function RouteRun({ run, best }: { run: Run; best: Run }) {
  const slower = Math.round(paceOf(run) - paceOf(best));
  return (
    <Link href={{ pathname: '/corrida/[id]', params: { id: run.id } }} asChild>
      <Pressable style={styles.row}>
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: fonts.bodyMedium }}>{formatFullDate(run.startedAt)}</T>
          <T variant="soft">{formatDuration(run.durationS)}, {run.id === best.id ? 'a mais rápida' : slower === 0 ? 'igual à mais rápida' : `${formatDuration(slower)}/km a mais que a melhor`}</T>
        </View>
        <T variant="number" style={styles.value}>{formatPace(run.distanceM, run.durationS)}</T>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  value: { fontSize: 24, lineHeight: 30 },
  note: { paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  card: { borderRadius: 22, overflow: 'hidden', backgroundColor: colors.surface },
  route: { alignItems: 'center', paddingVertical: 10, marginBottom: 12, backgroundColor: colors.meadow },
  head: { fontFamily: fonts.bodyBold, fontSize: 17 },
});

export default eliteOnly(Analysis);
