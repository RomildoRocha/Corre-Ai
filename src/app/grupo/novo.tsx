import { Link, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CompetitionOptions, DEFAULT_RULES } from '../../components/CompetitionOptions';
import { FriendPicker } from '../../components/FriendPicker';
import { NeedsSocial } from '../../components/NeedsSocial';
import { Button, ErrorText, Field, Screen, T } from '../../components/ui';
import { MAX_GROUP_FRIENDS, startOfToday } from '../../lib/compete';
import { useAction, useSocial } from '../../lib/social';
import { colors, fonts } from '../../theme';

export default function NewGroup() {
  const { social } = useSocial();
  const { run, busy, error, setError } = useAction();
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [rules, setRules] = useState(DEFAULT_RULES);
  if (!social?.profile) return <NeedsSocial />;

  function create() {
    if (name.trim() === '') return setError('Dê um nome para o grupo.');
    if (picked.length === 0) return setError('Escolha pelo menos um amigo.');
    if (picked.length > MAX_GROUP_FRIENDS) return setError(`Um grupo pode ter até ${MAX_GROUP_FRIENDS} amigos.`);
    return run(
      { action: 'createGroup', name: name.trim(), handles: picked, ...rules, startsAt: startOfToday(new Date()) },
      () => router.dismissTo('/amigos'),
    );
  }

  return (
    <Screen title="Competição em grupo">
      <View style={{ gap: 4 }}>
        <T variant="title" accessibilityRole="header">Competição em grupo</T>
        <T variant="soft">Um desafio rápido: começa hoje, vale uma regra só e acaba quando o prazo termina.</T>
        <Link href="/competicoes" style={{ color: colors.track, fontFamily: fonts.bodyBold, paddingVertical: 8 }}>Qual competição escolher?</Link>
      </View>
      <Field label="Nome do grupo" value={name} onChangeText={setName} maxLength={40} placeholder="Corrida de domingo" />
      <View>
        <T variant="heading" style={{ paddingBottom: 6 }}>Quem vai participar?</T>
        <FriendPicker friends={social.friends} picked={picked} onChange={setPicked} />
      </View>
      <CompetitionOptions rules={rules} onChange={setRules} group />
      <ErrorText>{error}</ErrorText>
      <View style={{ gap: 8 }}>
        <Button label="Criar e convidar" disabled={busy} onPress={create} />
        <T variant="soft">
          Começa hoje. Quem aceitar vê o nome e os totais de todos que participam, mesmo de quem não é seu amigo.
        </T>
      </View>
    </Screen>
  );
}
