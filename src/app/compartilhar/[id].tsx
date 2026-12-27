import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { RunImage } from '../../components/RunImage';
import { Choices, Screen, T } from '../../components/ui';
import { loadTrack } from '../../lib/storage';
import { useStore } from '../../lib/store';
import type { Track } from '../../lib/types';

export default function ShareRun() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { runs } = useStore();
  const run = runs.find((r) => r.id === id);
  const [track, setTrack] = useState<Track | null>(null);
  const [route, setRoute] = useState<'nao' | 'sim'>('nao');

  useEffect(() => {
    let current = true;
    loadTrack(id).then((t) => { if (current) setTrack(t); }, () => undefined);
    return () => { current = false; };
  }, [id]);

  if (!run) return <Redirect href="/" />;

  return (
    <Screen title="Compartilhar corrida">
      <T variant="title" accessibilityRole="header">Compartilhar corrida</T>
      {track !== null && track.segments.length > 0 && (
        <View style={{ gap: 8 }}>
          <Choices
            label="Mostrar o desenho do trajeto?" options={[{ value: 'nao', label: 'Não' }, { value: 'sim', label: 'Sim' }]}
            value={route} onChange={setRoute}
          />
          <T variant="soft">O desenho não tem mapa nem nome de rua, mas quem conhece a região pode reconhecer onde você corre.</T>
        </View>
      )}
      <RunImage run={run} segments={route === 'sim' && track ? track.segments : null} />
    </Screen>
  );
}
