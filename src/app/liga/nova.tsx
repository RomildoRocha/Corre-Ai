import { Link, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { eliteOnly } from '../../components/EliteOnly';
import { FriendPicker } from '../../components/FriendPicker';
import { LeagueName, STAY_RULE, TEST_NOTICE } from '../../components/League';
import { NeedsSocial } from '../../components/NeedsSocial';
import { Button, Check, Choices, ErrorText, Field, Screen, T } from '../../components/ui';
import { LEAGUE_SIZES, LEAGUE_WEEKS, MAX_LEAGUE_INVITES } from '../../lib/league';
import { useAction, useSocial } from '../../lib/social';
import { colors, fonts } from '../../theme';

function NewLeague() {
  const { social } = useSocial();
  const { run, busy, error, setError } = useAction();
  const [name, setName] = useState('');
  const [size, setSize] = useState<number>(LEAGUE_SIZES[0]);
  const [picked, setPicked] = useState<string[]>([]);
  const [agreed, setAgreed] = useState(false);
  if (!social?.profile) return <NeedsSocial />;

  function create() {
    if (name.trim() === '') return setError('Dê um nome para a liga.');
    if (picked.length > MAX_LEAGUE_INVITES) return setError(`Convide até ${MAX_LEAGUE_INVITES} amigos por vez.`);
    if (!agreed) return setError('Marque que você entendeu a regra de saída.');
    return run({ action: 'createLeague', name: name.trim(), size, handles: picked }, () => router.dismissTo('/amigos'));
  }

  return (
    <Screen title="Criar uma liga">
      <View style={{ gap: 8 }}>
        <LeagueName name="Criar uma liga" />
        <T>Um campeonato entre amigos, em temporadas de {LEAGUE_WEEKS} semanas. Depois da primeira temporada, a tabela se divide em Série A e Série B.</T>
        <T variant="soft">{TEST_NOTICE}</T>
        <Link href="/liga/como" style={styles.link}>Como funciona a liga</Link>
      </View>
      <Field label="Nome da liga" value={name} onChangeText={setName} maxLength={40} placeholder="Corredores do bairro" />
      <View style={{ gap: 8 }}>
        <Choices label="Quantas pessoas, contando você?" options={LEAGUE_SIZES.map((value) => ({ value: value as number, label: String(value) }))} value={size} onChange={setSize} />
        <T variant="soft">A liga começa na segunda-feira depois que a última vaga for preenchida.</T>
      </View>
      <View>
        <T variant="heading">Quem você quer chamar?</T>
        <T variant="soft" style={{ paddingBottom: 6 }}>Convide mais gente do que cabe, se quiser: entra quem aceitar primeiro. Dá para chamar outros depois. Quem você convida não precisa ser da Elite.</T>
        <FriendPicker friends={social.friends} picked={picked} onChange={setPicked} />
      </View>
      <Check label={STAY_RULE} checked={agreed} onChange={setAgreed} />
      <ErrorText>{error}</ErrorText>
      <View style={{ gap: 8 }}>
        <Button label={picked.length > 0 ? 'Criar e convidar' : 'Criar a liga'} disabled={busy} onPress={create} />
        <T variant="soft">Quem participa vê o nome e as somas de cada semana de todos, mesmo de quem não é seu amigo.</T>
      </View>
    </Screen>
  );
}

export default eliteOnly(NewLeague);

const styles = StyleSheet.create({ link: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 8 } });
