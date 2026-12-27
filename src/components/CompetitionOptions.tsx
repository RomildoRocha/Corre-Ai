import { View } from 'react-native';

import { DURATIONS, METRICS, type Metric } from '../lib/compete';
import { Choices, T } from './ui';

export type Rules = { days: number; metric: Metric; gpsOnly: boolean };
export const DEFAULT_RULES: Rules = { days: 7, metric: 'general', gpsOnly: false };

export const GROUP_GENERAL = 'Em distância, tempo e ritmo, você ganha um ponto por pessoa que superar. Vence quem somar mais.';

export function CompetitionOptions({ rules, onChange, group }: { rules: Rules; onChange: (rules: Rules) => void; group?: boolean }) {
  const { days, metric, gpsOnly } = rules;
  return (
    <>
      <Choices label="Quanto tempo vai durar?" options={DURATIONS} value={days} onChange={(v) => onChange({ ...rules, days: v })} />
      <View style={{ gap: 8 }}>
        <Choices label="O que vale?" options={METRICS} value={metric} onChange={(v) => onChange({ ...rules, metric: v })} />
        <T variant="soft" accessibilityLiveRegion="polite">
          {group && metric === 'general' ? GROUP_GENERAL : METRICS.find((m) => m.value === metric)?.detail}
        </T>
      </View>
      <View style={{ gap: 8 }}>
        <Choices
          label="Quais corridas contam?"
          options={[{ value: 'all', label: 'Todas' }, { value: 'gps', label: 'Só com GPS' }]}
          value={gpsOnly ? 'gps' : 'all'} onChange={(v) => onChange({ ...rules, gpsOnly: v === 'gps' })}
        />
        <T variant="soft" accessibilityLiveRegion="polite">
          {gpsOnly
            ? 'Corridas digitadas, ou com distância, tempo ou data alterados à mão, e as rápidas demais para uma pessoa não contam. Vale medalha.'
            : 'Contam as gravadas com GPS e as digitadas. Não vale medalha.'}
        </T>
      </View>
    </>
  );
}
