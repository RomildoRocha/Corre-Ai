import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { eliteOnly } from '../components/EliteOnly';
import { RunImage } from '../components/RunImage';
import { Button, Choices, Screen, T } from '../components/ui';
import { buildRecapCard, type Background, type Format } from '../lib/card';
import { formatDuration, formatFullDate, formatKm, formatKmShort, formatPace } from '../lib/format';
import { recapOf, recapPeriods, type RecapKind } from '../lib/recap';
import { siteUrl } from '../lib/share';
import { useStore } from '../lib/store';

const BACKGROUNDS: { value: Background; label: string }[] = [
  { value: 'ouro', label: 'Raia de ouro' }, { value: 'pista', label: 'Raias' }, { value: 'montanha', label: 'Montanha' },
  { value: 'estadio', label: 'Estádio' }, { value: 'amanhecer', label: 'Amanhecer' }, { value: 'noite', label: 'Noite' },
];

function Recap() {
  const { runs } = useStore();
  const [kind, setKind] = useState<RecapKind>('mes');
  // Quantos períodos atrás; só entram os que têm corrida.
  const [back, setBack] = useState(0);
  const [format, setFormat] = useState<Format>('story');
  const [background, setBackground] = useState<Background>('ouro');
  const periods = useMemo(() => recapPeriods(runs, kind), [runs, kind]);
  const period = periods[Math.min(back, periods.length - 1)];
  const recap = useMemo(() => (period ? recapOf(runs, kind, period) : null), [runs, kind, period]);
  const shapes = useMemo(() => (recap ? buildRecapCard(recap, format, background) : []), [recap, format, background]);

  if (!recap) {
    return (
      <Screen title="Retrospectiva">
        <T variant="title" accessibilityRole="header">Retrospectiva</T>
        <T>Ela aparece aqui depois da sua primeira corrida.</T>
      </Screen>
    );
  }
  const { before, longest, fastest } = recap;
  const change = before === null ? null : recap.distanceM - before;
  const past = kind === 'mes' ? 'no mês anterior' : 'no ano anterior';
  return (
    <Screen title="Retrospectiva">
      <T variant="title" accessibilityRole="header">Retrospectiva</T>
      <Choices label="Período" options={[{ value: 'mes', label: 'Mês' }, { value: 'ano', label: 'Ano' }]} value={kind} onChange={(k) => { setKind(k); setBack(0); }} />
      {periods.length > 1 && (
        <View style={styles.row}>
          <View style={styles.fill}><Button kind="secondary" label="Anterior" disabled={back >= periods.length - 1} onPress={() => setBack(back + 1)} /></View>
          <View style={styles.fill}><Button kind="secondary" label="Seguinte" disabled={back === 0} onPress={() => setBack(back - 1)} /></View>
        </View>
      )}
      <RunImage
        shapes={shapes} format={format} photo={null}
        text={`${recap.title}: ${formatKm(recap.distanceM, 1)} km em ${recap.runs} ${recap.runs === 1 ? 'corrida' : 'corridas'}. Feito com o Corre Aí: ${siteUrl()}`}
      />
      <Choices label="Formato" options={[{ value: 'story', label: 'Story e status' }, { value: 'feed', label: 'Feed' }]} value={format} onChange={setFormat} />
      <Choices label="Fundo" options={BACKGROUNDS} value={background} onChange={setBackground} />
      <View style={{ gap: 6 }}>
        <T variant="heading">{recap.title}</T>
        {change !== null && before !== null && (
          <T>
            {Math.abs(change) < 100 ? `A mesma distância que ${past}.` : `${formatKmShort(Math.abs(change))} km a ${change > 0 ? 'mais' : 'menos'} que ${past}, que teve ${formatKmShort(before)} km.`}
          </T>
        )}
        <T>A mais longa foi em {formatFullDate(longest.startedAt)}: {formatKm(longest.distanceM)} km em {formatDuration(longest.durationS)}.</T>
        {fastest && <T>O melhor ritmo foi em {formatFullDate(fastest.startedAt)}: {formatPace(fastest.distanceM, fastest.durationS)}/km.</T>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 12 }, fill: { flex: 1 } });

export default eliteOnly(Recap);
