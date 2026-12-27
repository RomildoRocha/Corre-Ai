import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { NeedsSocial } from '../../components/NeedsSocial';
import { Button, Choices, ErrorText, Screen, T } from '../../components/ui';
import { DURATIONS, METRICS, startOfToday, type Metric } from '../../lib/compete';
import { useAction, useSocial } from '../../lib/social';

export default function NewCompetition() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const { social } = useSocial();
  const { run, busy, error } = useAction();
  const [days, setDays] = useState(7);
  const [counts, setCounts] = useState<'all' | 'gps'>('all');
  const [metric, setMetric] = useState<Metric>('general');
  const friend = social?.friends.find((f) => f.handle === handle);
  if (!friend) return <NeedsSocial />;

  const create = (silent: boolean) =>
    run(
      { action: 'createCompetition', handle: friend.handle, metric, days, silent, gpsOnly: counts === 'gps', startsAt: startOfToday(new Date()) },
      () => router.dismissTo('/amigos'),
    );

  return (
    <Screen title={`Competir com ${friend.name}`}>
      <T variant="title" accessibilityRole="header">Competir com {friend.name}</T>
      <Choices label="Quanto tempo vai durar?" options={DURATIONS} value={days} onChange={setDays} />
      <View style={{ gap: 8 }}>
        <Choices label="O que vale?" options={METRICS} value={metric} onChange={setMetric} />
        <T variant="soft" accessibilityLiveRegion="polite">{METRICS.find((m) => m.value === metric)?.detail}</T>
      </View>
      <View style={{ gap: 8 }}>
        <Choices
          label="Quais corridas contam?"
          options={[{ value: 'all', label: 'Todas' }, { value: 'gps', label: 'Só com GPS' }]}
          value={counts} onChange={setCounts}
        />
        <T variant="soft" accessibilityLiveRegion="polite">
          {counts === 'gps'
            ? 'Corridas digitadas, ou com distância, tempo ou data alterados à mão, não contam.'
            : 'Contam as gravadas com GPS e as digitadas.'}
        </T>
      </View>
      <ErrorText>{error}</ErrorText>
      <View style={{ gap: 8 }}>
        <Button label="Enviar convite" disabled={busy} onPress={() => create(false)} />
        <T variant="soft">Começa no dia em que {friend.name} aceitar. Os dois acompanham o placar.</T>
      </View>
      <View style={{ gap: 8 }}>
        <Button kind="secondary" label="Competir em silêncio" disabled={busy || !friend.allowsSilent} onPress={() => create(true)} />
        <T variant="soft">
          {friend.allowsSilent
            ? `Começa hoje, e só você vê. ${friend.name} não recebe aviso.`
            : `${friend.name} só aceita competir por convite.`}
        </T>
      </View>
    </Screen>
  );
}
