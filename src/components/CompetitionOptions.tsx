import { View } from 'react-native';

import { DURATIONS, METRICS, type Metric } from '../lib/compete';
import { fonts } from '../theme';
import { Choices, T } from './ui';

/** As competições antigas podiam contar também corridas digitadas; as novas são sempre só com GPS. */
export type Rules = { days: number; metric: Metric; gpsOnly: true };
export const DEFAULT_RULES: Rules = { days: 7, metric: 'general', gpsOnly: true };

export const GROUP_GENERAL = 'Em distância, tempo e ritmo, você ganha um ponto por pessoa que superar. Vence quem somar mais. Em distância e ritmo, diferença de até 1% é empate, sem ponto.';

export function CompetitionOptions({ rules, onChange, group }: { rules: Rules; onChange: (rules: Rules) => void; group?: boolean }) {
  const { days, metric } = rules;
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
        <T style={{ fontFamily: fonts.bodyBold }}>Vale medalha</T>
        <T variant="soft">Contam as corridas gravadas com GPS. As rápidas demais para uma pessoa ficam de fora.</T>
        {group && (
          <T variant="soft">
            Grupos vencidos precisa de 3 pessoas ou mais, e Pódio, de 5 ou mais. Você conta, e só entra na soma quem aceitar.
          </T>
        )}
      </View>
    </>
  );
}
