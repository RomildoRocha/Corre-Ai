import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CompetitionOptions, DEFAULT_RULES } from '../../components/CompetitionOptions';
import { NeedsSocial } from '../../components/NeedsSocial';
import { Button, ErrorText, Screen, T } from '../../components/ui';
import { startOfToday } from '../../lib/compete';
import { useAction, useSocial } from '../../lib/social';

export default function NewCompetition() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const { social } = useSocial();
  const { run, busy, error } = useAction();
  const [rules, setRules] = useState(DEFAULT_RULES);
  const friend = social?.friends.find((f) => f.handle === handle);
  if (!friend) return <NeedsSocial />;

  const create = (silent: boolean) =>
    run(
      { action: 'createCompetition', handle: friend.handle, ...rules, silent, startsAt: startOfToday(new Date()) },
      () => router.dismissTo('/amigos'),
    );

  return (
    <Screen title={`Competir com ${friend.name}`}>
      <T variant="title" accessibilityRole="header">Competir com {friend.name}</T>
      <CompetitionOptions rules={rules} onChange={setRules} />
      <ErrorText>{error}</ErrorText>
      <View style={{ gap: 8 }}>
        <Button label="Enviar convite" disabled={busy} onPress={() => create(false)} />
        <T variant="soft">Começa no dia em que {friend.name} aceitar. Os dois acompanham o placar.</T>
      </View>
      <View style={{ gap: 8 }}>
        <Button kind="secondary" label="Competir em silêncio" disabled={busy || !friend.allowsSilent} onPress={() => create(true)} />
        <T variant="soft">
          {friend.allowsSilent
            ? `Começa hoje, e só você vê. ${friend.name} não recebe aviso, então não vale medalha.`
            : `${friend.name} só aceita competir por convite.`}
        </T>
      </View>
    </Screen>
  );
}
