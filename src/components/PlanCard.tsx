import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDuration, formatKmShort } from '../lib/format';
import { planWeek, PLAN_DISTANCES, type PlanGoal, type Workout } from '../lib/plan';
import type { Run } from '../lib/types';
import { usePlan } from '../lib/usePlan';
import { colors, fonts } from '../theme';
import { T } from './ui';

export const goalName = ({ meters, targetS }: PlanGoal): string => {
  const distance = PLAN_DISTANCES.find((d) => d.value === meters)?.label ?? `${formatKmShort(meters)} km`;
  return targetS === null ? distance : `${distance} em ${formatDuration(targetS)}`;
};

const NAMES: Record<Workout['kind'], string> = { leve: 'Corrida leve', ritmo: 'Corrida de ritmo', longo: 'Corrida longa', meta: 'Dia da meta' };
export const workoutName = (w: Workout): string => `${NAMES[w.kind]}: ${formatKmShort(w.distanceM)} km`;

/** O próximo treino da semana, no Início. Some para quem não tem plano. */
export function PlanCard({ runs, now }: { runs: Run[]; now: Date }) {
  const goal = usePlan();
  if (!goal) return null;
  const { workouts, reached } = planWeek(goal, runs, now);
  const done = workouts.filter((w) => w.run).length;
  const next = workouts.find((w) => !w.run);
  return (
    <Link href="/plano" asChild>
      <Pressable style={styles.card}>
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: fonts.bodyBold, fontSize: 17 }}>{reached ? 'Você chegou à sua meta' : next ? workoutName(next) : 'Treinos da semana feitos'}</T>
          <T variant="soft">Plano para {goalName(goal).toLowerCase()}</T>
        </View>
        <T variant="number" style={{ fontSize: 26, lineHeight: 32 }}>{done} de {workouts.length}</T>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 22, backgroundColor: colors.surface },
});
