import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CompetitionRow, metricValue } from '../../components/Competition';
import { NeedsSocial } from '../../components/NeedsSocial';
import { SafetyLink } from '../../components/SafetyLink';
import { Button, ConfirmButton, ErrorText, Screen, Stat, T } from '../../components/ui';
import type { Totals } from '../../lib/compete';
import { formatDuration, formatKm } from '../../lib/format';
import { useAction, useSocial } from '../../lib/social';

export default function FriendScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const { social } = useSocial();
  const { run, error } = useAction();
  const friend = social?.friends.find((f) => f.handle === handle);
  if (!friend) return <NeedsSocial />;
  const between = social?.competitions.filter((c) => c.opponent.handle === handle) ?? [];

  return (
    <Screen title={friend.name}>
      <View>
        <T variant="title" accessibilityRole="header">{friend.name}</T>
        <T variant="soft">@{friend.handle}</T>
        {friend.place && <T variant="soft">{friend.place}</T>}
      </View>
      <Button
        label="Convidar para competir"
        onPress={() => router.push({ pathname: '/competir/[handle]', params: { handle: friend.handle } })}
      />
      <Period title="Últimos 7 dias" totals={friend.week} />
      <Period title="Últimos 30 dias" totals={friend.month} />
      <Stat label="Corrida mais longa" value={formatKm(friend.longestM)} unit="km" />
      {between.length > 0 && (
        <View>
          <T variant="heading" style={{ paddingBottom: 6 }}>Competições entre vocês</T>
          {between.map((c) => <CompetitionRow key={c.id} competition={c} />)}
        </View>
      )}
      <ErrorText>{error}</ErrorText>
      <ConfirmButton
        label="Desfazer amizade"
        question={`Desfazer a amizade com ${friend.name}? As competições entre vocês também são apagadas.`}
        confirm="Desfazer"
        onConfirm={() => run({ action: 'removeFriend', handle: friend.handle })}
      />
      <SafetyLink person={friend} />
    </Screen>
  );
}

function Period({ title, totals }: { title: string; totals: Totals }) {
  return (
    <View style={{ gap: 8 }}>
      <T variant="heading">{title}</T>
      {totals.count === 0 ? (
        <T variant="soft">Nenhuma corrida.</T>
      ) : (
        <View style={styles.stats}>
          <Stat label="Distância" value={formatKm(totals.distanceM)} unit="km" />
          <Stat label="Tempo" value={formatDuration(totals.durationS)} />
          <Stat label="Ritmo médio" value={metricValue('pace', totals)} />
          <Stat label="Corridas" value={String(totals.count)} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, rowGap: 12 } });
