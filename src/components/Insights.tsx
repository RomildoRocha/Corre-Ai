import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDay, formatDuration, formatKm, formatKmShort } from '../lib/format';
import { compareRun, personalRecords, predictTimes, type PersonalRecord } from '../lib/insights';
import type { Run } from '../lib/types';
import { colors, fonts } from '../theme';
import { T } from './ui';

const recordValue = ({ kind, value }: PersonalRecord) =>
  kind === 'distance' ? `${formatKm(value)} km` : kind === 'pace' ? `${formatDuration(Math.round(value))}/km` : formatDuration(value);

export function Records({ runs }: { runs: Run[] }) {
  const records = personalRecords(runs);
  if (records.length === 0) return null;
  return (
    <View>
      <T variant="heading" style={{ paddingBottom: 6 }}>Seus recordes</T>
      {records.map((record) => (
        <Link key={record.label} href={{ pathname: '/corrida/[id]', params: { id: record.run.id } }} asChild>
          <Pressable style={styles.row}>
            <View style={{ flex: 1 }}>
              <T style={{ fontFamily: fonts.bodyMedium }}>{record.label}</T>
              <T variant="soft">{formatDay(record.run.startedAt)} de {new Date(record.run.startedAt).getFullYear()}</T>
            </View>
            <T variant="number" style={styles.value}>{recordValue(record)}</T>
          </Pressable>
        </Link>
      ))}
      <T variant="soft" style={styles.note}>
        Os tempos por distância usam o ritmo médio de cada corrida que chegou até ela.
      </T>
    </View>
  );
}

const RECORD_NAMES: Record<PersonalRecord['kind'], (label: string) => string> = {
  distance: () => 'maior distância',
  pace: () => 'melhor ritmo',
  time: (label) => `melhor tempo em ${label.toLowerCase()}`,
};

const joinList = (items: string[]) => {
  const text = items.length > 1 ? `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}` : items[0];
  return text[0].toUpperCase() + text.slice(1);
};

export function RunComparison({ run, runs }: { run: Run; runs: Run[] }) {
  const c = compareRun(run, runs);
  if (!c) {
    return (
      <View>
        <T variant="heading">Comparação</T>
        <T variant="soft">Registre mais uma corrida para comparar esta com as outras.</T>
      </View>
    );
  }
  const held = personalRecords(runs).filter((r) => r.run.id === run.id).map((r) => RECORD_NAMES[r.kind](r.label));
  const paceText = c.paceDiffS === 0
    ? 'No mesmo ritmo'
    : `${formatDuration(Math.abs(c.paceDiffS))}/km mais ${c.paceDiffS < 0 ? 'rápida' : 'lenta'}`;
  const km = formatKmShort(Math.abs(c.distanceDiffM));
  const distanceText = km === '0' ? 'Mesma distância' : `${km} km mais ${c.distanceDiffM > 0 ? 'longa' : 'curta'}`;
  return (
    <View>
      <T variant="heading" style={{ paddingBottom: 6 }}>
        {c.count === 1 ? 'Comparada com a sua outra corrida' : `Comparada com a média das outras ${c.count} corridas`}
      </T>
      <Row label={paceText} detail={c.count === 1 ? 'Ritmo da outra' : 'Ritmo médio das outras'} value={`${formatDuration(Math.round(c.averagePaceS))}/km`} />
      <Row label={distanceText} detail={c.count === 1 ? 'Distância da outra' : 'Distância média das outras'} value={`${formatKm(c.averageDistanceM)} km`} />
      {held.length > 0 && (
        <View style={styles.record}>
          <T style={{ fontFamily: fonts.bodyBold }}>{held.length === 1 ? 'Recorde pessoal' : 'Recordes pessoais'}</T>
          <T>{joinList(held)}</T>
        </View>
      )}
    </View>
  );
}

export function Predictions({ run }: { run: Run }) {
  const times = predictTimes(run);
  if (times.length === 0) return null;
  return (
    <View>
      <T variant="heading" style={{ paddingBottom: 6 }}>Previsão para outras distâncias</T>
      {times.map(({ label, seconds }) => <Row key={label} label={label} value={formatDuration(seconds)} />)}
      <T variant="soft" style={styles.note}>
        Estimativa a partir desta corrida, supondo o mesmo esforço e treino para a distância. Quanto mais longe dela, menos precisa.
      </T>
    </View>
  );
}

function Row({ label, detail, value }: { label: string; detail?: string; value: string }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <T style={{ fontFamily: fonts.bodyMedium }}>{label}</T>
        {detail && <T variant="soft">{detail}</T>}
      </View>
      <T variant="number" style={styles.value}>{value}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  value: { fontSize: 24, lineHeight: 30 },
  note: { paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  record: { marginTop: 6, padding: 14, borderRadius: 8, backgroundColor: colors.finishSoft },
});
