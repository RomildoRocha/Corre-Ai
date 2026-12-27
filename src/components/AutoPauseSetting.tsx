import { View } from 'react-native';

import { Choices, T } from './ui';

export function AutoPauseSetting({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <Choices
        label="Pausa automática" options={[{ value: 'sim', label: 'Ligada' }, { value: 'nao', label: 'Desligada' }]}
        value={on ? 'sim' : 'nao'} onChange={(v) => onChange(v === 'sim')}
      />
      <T variant="soft">
        {on ? 'Quando você para, como no semáforo, o tempo para também. Em uma prova, deixe desligada.' : 'O tempo conta até você tocar em Parar.'}
      </T>
    </View>
  );
}
