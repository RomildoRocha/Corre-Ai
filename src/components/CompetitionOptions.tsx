import { View } from 'react-native';

import { DURATIONS, METRICS, type Metric } from '../lib/compete';
import { fonts } from '../theme';
import { Choices, T } from './ui';

export type Rules = { days: number; metric: Metric; gpsOnly: boolean };
export const DEFAULT_RULES: Rules = { days: 7, metric: 'general', gpsOnly: true };

export const GROUP_GENERAL = 'Em distância, tempo e ritmo, você ganha um ponto por pessoa que superar. Vence quem somar mais. Em distância e ritmo, diferença de até 1% é empate, sem ponto.';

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
          options={[{ value: 'gps', label: 'Só com GPS' }, { value: 'all', label: 'Todas' }]}
          value={gpsOnly ? 'gps' : 'all'} onChange={(v) => onChange({ ...rules, gpsOnly: v === 'gps' })}
        />
        <View accessibilityLiveRegion="polite">
          <T style={{ fontFamily: fonts.bodyBold }}>{gpsOnly ? 'Vale medalha' : 'Não vale medalha'}</T>
          <T variant="soft">
            {gpsOnly
              ? 'Não contam as rápidas demais para uma pessoa nem as digitadas em versões antigas do app.'
              : 'Contam também as rápidas demais para uma pessoa e as digitadas em versões antigas do app.'}
          </T>
          {gpsOnly && group && (
            <T variant="soft">
              Grupos vencidos precisa de 3 pessoas ou mais, e Pódio, de 5 ou mais. Você conta, e só entra na soma quem aceitar.
            </T>
          )}
        </View>
      </View>
    </>
  );
}
