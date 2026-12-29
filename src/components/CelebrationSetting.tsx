import { useState } from 'react';
import { View } from 'react-native';

import { prizeOf } from '../lib/celebrate';
import { useLook } from '../lib/look';
import { useSocial } from '../lib/social';
import { useCelebrationSound } from '../lib/useSetting';
import { Celebration } from './Celebration';
import { Button, Choices, T } from './ui';

const EXAMPLES = [prizeOf('trofeu', 'Passada', 3), prizeOf('trofeu', 'Passada', 5), prizeOf('trofeu', 'Passada', 7)].filter((p) => p !== null);

export function CelebrationSetting() {
  const [on, change] = useCelebrationSound();
  const { elite } = useSocial();
  const { party } = useLook(elite === true);
  const [showing, setShowing] = useState<number | null>(null);
  const [next, setNext] = useState(0);
  const close = () => setShowing(null);
  return (
    <View style={{ gap: 8 }}>
      <Choices
        label="Som da comemoração" options={[{ value: 'sim', label: 'Ligado' }, { value: 'nao', label: 'Desligado' }]}
        value={on ? 'sim' : 'nao'} onChange={(v) => change(v === 'sim')}
      />
      <T variant="soft">
        {on ? 'A torcida toca quando você ganha uma conquista. Com o celular no silencioso, ela não toca.' : 'A comemoração aparece sem som.'}
      </T>
      <Button kind="secondary" label="Ver um exemplo" onPress={() => { setShowing(next); setNext((next + 1) % EXAMPLES.length); }} />
      <T variant="soft">São três tamanhos de comemoração. Cada toque mostra o seguinte.</T>
      {showing !== null && <Celebration prizes={[EXAMPLES[showing]]} sound={on} party={party} onClose={close} onShare={close} />}
    </View>
  );
}
