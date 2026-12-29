import { Link, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { eliteOnly } from '../components/EliteOnly';
import { goalName, workoutName } from '../components/PlanCard';
import { Button, Choices, ConfirmButton, ErrorText, Field, Screen, T } from '../components/ui';
import { formatDuration, formatFullDate } from '../lib/format';
import { parseTarget, planWeek, PLAN_DISTANCES, type PlanGoal, type Workout } from '../lib/plan';
import { useStore } from '../lib/store';
import { changePlan, usePlan } from '../lib/usePlan';
import { colors, fonts } from '../theme';

function PlanScreen() {
  const goal = usePlan();
  return (
    <Screen title="Plano de treino">
      <T variant="title" accessibilityRole="header">Plano de treino</T>
      {goal === undefined ? <T variant="soft">Carregando</T> : goal ? <Week goal={goal} /> : <NewPlan />}
    </Screen>
  );
}

function NewPlan() {
  const [meters, setMeters] = useState(5000);
  const [kind, setKind] = useState<'distancia' | 'tempo'>('distancia');
  const [minutes, setMinutes] = useState('');
  const [days, setDays] = useState<PlanGoal['days']>(3);
  const [error, setError] = useState<string | null>(null);

  function start() {
    const targetS = kind === 'tempo' ? parseTarget(minutes, meters) : null;
    if (kind === 'tempo' && targetS === null) return setError('Digite o tempo em minutos, por exemplo 60.');
    if (targetS === 'rapido') return setError('Esse tempo é mais rápido que o dos recordistas. Escolha um maior.');
    changePlan({ meters, targetS, days, since: new Date().toISOString() });
  }

  return (
    <>
      <T>Diga aonde quer chegar. A cada segunda-feira, o app olha o que você correu e monta os treinos da semana. Se você faltar, a semana seguinte não aumenta.</T>
      <Choices label="Distância" options={PLAN_DISTANCES} value={meters} onChange={setMeters} />
      <Choices label="Objetivo" options={[{ value: 'distancia', label: 'Completar' }, { value: 'tempo', label: 'Fazer em um tempo' }]} value={kind} onChange={(k) => { setKind(k); setError(null); }} />
      {kind === 'tempo' && <Field label="Em quanto tempo?" suffix="minutos" value={minutes} onChangeText={setMinutes} inputMode="decimal" maxLength={5} />}
      <Choices<PlanGoal['days']> label="Dias de corrida por semana" options={[{ value: 2, label: '2 dias' }, { value: 3, label: '3 dias' }, { value: 4, label: '4 dias' }]} value={days} onChange={setDays} />
      <ErrorText>{error}</ErrorText>
      <Button label="Montar meu plano" onPress={start} />
      <T variant="soft">O plano é uma conta feita com as suas corridas e não substitui um profissional. Se faz tempo que você não se exercita ou se tem algum problema de saúde, fale com um médico antes. Sentiu dor, pare.</T>
    </>
  );
}

const HOW: Record<Workout['kind'], string> = {
  leve: 'Num ritmo em que dá para conversar.',
  ritmo: 'Mais rápido que o normal. Comece devagar e acelere depois do primeiro quilômetro.',
  longo: 'Devagar, do começo ao fim. Pode caminhar se precisar.',
  meta: 'Você está pronto para tentar.',
};

function Week({ goal }: { goal: PlanGoal }) {
  const { runs } = useStore();
  const [now] = useState(() => new Date());
  const { workouts, week, recovery, weeksLeft, predictedS, reached } = planWeek(goal, runs, now);
  if (reached) {
    return (
      <>
        <View style={styles.reached}>
          <T variant="number" style={{ fontSize: 36, lineHeight: 40 }}>Meta cumprida: {goalName(goal).toLowerCase()}</T>
          <T>Foi em {formatFullDate(reached.startedAt)}, em {formatDuration(reached.durationS)}.</T>
        </View>
        <Button label="Ver a corrida" onPress={() => router.push({ pathname: '/corrida/[id]', params: { id: reached.id } })} />
        <Button kind="secondary" label="Escolher outra meta" onPress={() => changePlan(null)} />
      </>
    );
  }
  const next = workouts.find((w) => !w.run);
  return (
    <>
      <View style={styles.goal}>
        <T style={styles.goalName}>{goalName(goal)}</T>
        <T style={styles.goalText}>
          {goal.targetS === null
            ? weeksLeft <= 1 ? 'A distância já cabe no treino desta semana.' : `No seu passo, faltam umas ${weeksLeft} semanas.`
            : predictedS === null ? 'Grave uma corrida de 1,5 km ou mais para o app calcular seu tempo de hoje.'
              : predictedS <= goal.targetS ? 'Pelas suas corridas, você já tem ritmo para isso.' : `Hoje sua previsão é de ${formatDuration(predictedS)}. Faltam ${formatDuration(predictedS - goal.targetS)}.`}
        </T>
      </View>
      <View>
        <T variant="heading">Semana {week}{recovery ? ', mais leve' : ''}</T>
        <T variant="soft" style={{ paddingBottom: 8 }}>
          {recovery ? 'A cada quatro semanas, uma diminui para o corpo se recuperar.' : 'Em qualquer dia e ordem, com um dia de descanso entre um treino e outro.'}
        </T>
        {workouts.map((w, i) => (
          <View key={i} style={styles.workout}>
            <View style={[styles.box, w.run && { backgroundColor: colors.track }]}>{w.run && <T style={styles.check}>✓</T>}</View>
            <View style={{ flex: 1 }}>
              <T style={{ fontFamily: fonts.bodyBold, fontSize: 17 }}>{workoutName(w)}</T>
              {w.run
                ? <Link href={{ pathname: '/corrida/[id]', params: { id: w.run.id } }} style={styles.link}>Feito em {formatFullDate(w.run.startedAt)}</Link>
                : <T variant="soft">{w.paceS === null ? '' : `Ritmo de ${formatDuration(Math.round(w.paceS))}/km ou melhor. `}{HOW[w.kind]}</T>}
            </View>
          </View>
        ))}
      </View>
      {next ? <Button label="Correr agora" onPress={() => router.navigate('/gravar')} /> : <T style={{ fontFamily: fonts.bodyBold }}>Semana completa. Os próximos treinos chegam na segunda-feira.</T>}
      <T variant="soft">Contam as corridas gravadas com GPS. O plano fica guardado só neste aparelho. Sentiu dor, pare e procure um profissional.</T>
      <ConfirmButton label="Trocar a meta" question="Trocar a meta apaga este plano. Suas corridas continuam salvas." confirm="Trocar" onConfirm={() => changePlan(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  goal: { gap: 4, padding: 18, borderRadius: 22, backgroundColor: colors.ink },
  goalName: { fontFamily: fonts.number, fontSize: 36, lineHeight: 40, color: colors.finish },
  goalText: { color: colors.surface },
  reached: { gap: 6, padding: 18, borderRadius: 22, backgroundColor: colors.finish },
  workout: { flexDirection: 'row', gap: 14, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  box: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.track, alignItems: 'center', justifyContent: 'center' },
  check: { color: colors.surface, fontFamily: fonts.bodyBold, lineHeight: 22 },
  link: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21 },
});

export default eliteOnly(PlanScreen);
