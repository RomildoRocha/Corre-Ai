import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { GROUP_GENERAL } from '../../components/CompetitionOptions';
import { ContestMedals } from '../../components/ContestMedals';
import { groupStanding, groupTime, Ranking } from '../../components/Group';
import { NeedsSocial } from '../../components/NeedsSocial';
import { ConfirmButton, ErrorText, Screen, T } from '../../components/ui';
import { formatPeriod } from '../../lib/format';
import { useAction, useSocial } from '../../lib/social';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { social } = useSocial();
  const { run, error } = useAction();
  const g = social?.groups.find((x) => x.id === id && x.status !== 'invited');
  if (!g) return <NeedsSocial />;

  return (
    <Screen title={g.name}>
      <View style={{ gap: 4 }}>
        <T variant="title" accessibilityRole="header">{g.name}</T>
        <T>{groupStanding(g)}</T>
        <T variant="soft">{groupTime(g)}. {formatPeriod(g.startsAt, g.endsAt)}</T>
      </View>
      <Ranking group={g} />
      <ContestMedals id={g.id} />
      {g.metric === 'general' && <T variant="soft">{GROUP_GENERAL}</T>}
      <ErrorText>{error}</ErrorText>
      <ConfirmButton
        label={g.mine ? 'Apagar grupo' : 'Sair do grupo'}
        question={g.mine ? 'Apagar o grupo? Ele some para todos que participam.' : 'Sair do grupo? Seus números deixam de aparecer no placar.'}
        confirm={g.mine ? 'Apagar' : 'Sair'}
        onConfirm={() => run({ action: 'leaveGroup', id: g.id })}
      />
    </Screen>
  );
}
