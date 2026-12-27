import { Link, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ProfileForm } from '../../components/ProfileForm';
import { Button, ErrorText, Screen, T } from '../../components/ui';
import { normalizeHandle, type Person } from '../../lib/compete';
import { useAction, useSocial } from '../../lib/social';
import { useStore } from '../../lib/store';
import { colors, fonts } from '../../theme';

/** Aonde chega quem abre um link de convite, com ou sem perfil. */
export default function Invite() {
  const params = useLocalSearchParams<{ handle: string }>();
  const handle = normalizeHandle(params.handle);
  const { sync, startSync } = useStore();
  const { social, failed } = useSocial();
  const { run, busy, error } = useAction();
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  async function start() {
    setStarting(true);
    setStartError(null);
    try {
      await startSync();
    } catch {
      setStartError('Não foi possível falar com a nuvem. Confira a internet e tente de novo.');
    }
    setStarting(false);
  }

  const home = <Button kind="secondary" label="Ir para o início" onPress={() => router.replace('/')} />;
  const has = (list: Person[] | undefined) => list?.some((p) => p.handle === handle) ?? false;

  function step() {
    if (!handle) return <T>Este link de convite não está completo. Peça outro para a pessoa.</T>;
    if (!sync.code) {
      return (
        <>
          <T>
            O Corre Aí registra suas corridas a pé, com GPS ou digitando, e deixa você competir com amigos. É grátis e não pede e-mail.
          </T>
          <T variant="soft">
            Para ter amigos, suas corridas são guardadas na nuvem. Leia como cuidamos dos seus dados em{' '}
            <Link href="/privacidade" style={{ color: colors.track, fontFamily: fonts.bodyBold }}>Privacidade e termos</Link>.
          </T>
          <ErrorText>{startError}</ErrorText>
          <Button label="Começar" disabled={starting} onPress={() => void start()} />
          <Button kind="secondary" label="Já uso em outro aparelho" onPress={() => router.push('/ajustes')} />
        </>
      );
    }
    if (!social) {
      return failed || sync.status === 'offline'
        ? <T>Sem conexão com a nuvem agora. Confira a internet e abra o link de novo.</T>
        : <T variant="soft" accessibilityLiveRegion="polite">Carregando</T>;
    }
    if (!social.profile) {
      return (
        <>
          <T>Agora crie seu perfil. Depois você já pode adicionar @{handle}.</T>
          <ProfileForm />
        </>
      );
    }
    if (social.profile.handle === handle) return <><T>Este é o seu link de convite. Envie para quem você quer chamar.</T>{home}</>;
    if (has(social.friends)) return <><T>Você e @{handle} já são amigos.</T><Button label="Ver amigos" onPress={() => router.replace('/amigos')} /></>;
    if (has(social.outgoing)) {
      return (
        <>
          <T accessibilityLiveRegion="polite">Pedido enviado para @{handle}. Quando a pessoa aceitar, vocês podem competir.</T>
          <Button label="Ver amigos" onPress={() => router.replace('/amigos')} />
          {home}
        </>
      );
    }
    return (
      <>
        <T>Se @{handle} aceitar, vocês veem os totais de corrida um do outro e podem competir.</T>
        <ErrorText>{error}</ErrorText>
        <Button label={`Adicionar @${handle}`} disabled={busy} onPress={() => void run({ action: 'requestFriend', handle })} />
        {home}
      </>
    );
  }

  return (
    <Screen title="Convite para o Corre Aí" back={false}>
      <View>
        <T variant="title" accessibilityRole="header">{handle ? `@${handle} chamou você para correr` : 'Convite para o Corre Aí'}</T>
      </View>
      {step()}
    </Screen>
  );
}
