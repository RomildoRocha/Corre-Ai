import { View } from 'react-native';

import { Choices, T } from './ui';

export function VoiceSetting({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <Choices
        label="Voz a cada quilômetro" options={[{ value: 'sim', label: 'Ligada' }, { value: 'nao', label: 'Desligada' }]}
        value={on ? 'sim' : 'nao'} onChange={(v) => onChange(v === 'sim')}
      />
      <T variant="soft">{on ? 'O celular fala o ritmo e o tempo. Aumente o volume antes de sair.' : 'A corrida é gravada em silêncio.'}</T>
    </View>
  );
}
