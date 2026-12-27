import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Race, timeLeft } from '../../components/Competition';
import { NeedsSocial } from '../../components/NeedsSocial';
import { ConfirmButton, ErrorText, Screen, T } from '../../components/ui';
import { durationLabel, metricLabel, METRICS, resultText } from '../../lib/compete';
import { formatDay } from '../../lib/format';
import { useAction, useSocial } from '../../lib/social';

export default function CompetitionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { social } = useSocial();
  const { run, error } = useAction();
  const c = social?.competitions.find((x) => x.id === id);
  if (!c) return <NeedsSocial />;
  const started = c.startsAt && c.endsAt;

  return (
    <Screen title={`${metricLabel(c)} com ${c.opponent.name}`}>
      <View style={{ gap: 4 }}>
        <T variant="title" accessibilityRole="header">{started ? resultText(c) : `Convite para ${c.opponent.name}`}</T>
        <T variant="soft">
          {metricLabel(c)}, {durationLabel(c)}{c.silent ? ', silenciosa' : ''}. {timeLeft(c, new Date())}.
        </T>
        {c.startsAt && c.endsAt && (
          <T variant="soft">
            {c.days === 1
              ? `Vale para ${formatDay(c.startsAt)}`
              : `De ${formatDay(c.startsAt)} a ${formatDay(new Date(Date.parse(c.endsAt) - 1).toISOString())}`}
          </T>
        )}
      </View>
      {started && <Race competition={c} />}
      <T variant="soft">
        {METRICS.find((m) => m.value === c.metric)?.detail}
        {c.gpsOnly ? ' Só contam corridas gravadas com GPS.' : ''}
        {started ? ' O placar muda quando cada um sincroniza as corridas.' : ''}
      </T>
      <ErrorText>{error}</ErrorText>
      <ConfirmButton
        label={c.status === 'pending' ? 'Cancelar convite' : c.status === 'active' ? 'Encerrar competição' : 'Apagar competição'}
        question={c.silent || c.status === 'pending' || c.status === 'declined'
          ? 'Apagar? Não dá para desfazer.'
          : `Apagar? Ela some para você e para ${c.opponent.name}.`}
        confirm="Apagar"
        onConfirm={() => run({ action: 'removeCompetition', id: c.id })}
      />
    </Screen>
  );
}
