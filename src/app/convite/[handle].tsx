import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ProfileForm } from '../../components/ProfileForm';
import { Button, ErrorText, Screen, T } from '../../components/ui';
import { normalizeHandle, type Person } from '../../lib/compete';
import { APK_URL, openInApp, siteDevice } from '../../lib/android';
import { useAction, useSocial } from '../../lib/social';
import { saveInvite } from '../../lib/storage';
import { useStore } from '../../lib/store';
import { colors, fonts } from '../../theme';

/** Aonde chega quem abre um link de convite, com ou sem perfil. */
export default function Invite() {
  const params = useLocalSearchParams<{ handle: string; c?: string }>();
  const handle = normalizeHandle(params.handle);
  // Só os links com o código fazem a amizade valer na hora. Os antigos continuam enviando um pedido.
  const code = /^[0-9a-f]{12}$/.test(params.c ?? '') ? params.c : undefined;
  const { sync, startSync } = useStore();
  const { social, failed } = useSocial();
  const { run, busy, error } = useAction();
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [saved, setSaved] = useState(!code);

  // Guarda o convite para a amizade valer mesmo que a pessoa crie o perfil em outra hora.
  useEffect(() => {
    if (!handle || !code) return;
    saveInvite(handle, code).catch(() => undefined).then(() => setSaved(true));
  }, [handle, code]);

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
          {code && <T>Quando você criar seu perfil, você e @{handle} já ficam amigos.</T>}
          {code && siteDevice() === 'android' && (
            <View style={{ gap: 12 }}>
              <T variant="heading">No aplicativo</T>
              <T variant="soft">Baixe, abra o arquivo e instale. Depois volte para esta página e abra o convite no aplicativo.</T>
              <Button label="1. Baixar o aplicativo" onPress={() => window.location.assign(APK_URL)} />
              <Button label="2. Já instalei, abrir o convite" onPress={() => openInApp(handle, code)} />
              <Link href="/baixar" style={{ color: colors.track, fontFamily: fonts.bodyBold, paddingVertical: 10 }}>Ajuda para instalar</Link>
              <T variant="heading">Ou aqui no site</T>
            </View>
          )}
          <Button
            kind={code && siteDevice() === 'android' ? 'secondary' : 'primary'} label="Começar"
            disabled={starting || !saved} onPress={() => void start()}
          />
          <Button kind="secondary" label="Já uso em outro aparelho" onPress={() => router.push('/ajustes')} />
        </>
      );
    }
    if (!social) {
      return failed || sync.status === 'offline'
        ? <T>Sem conexão com a nuvem agora. Confira a internet e abra o link de novo.</T>
        : <T variant="soft" accessibilityLiveRegion="polite">Carregando</T>;
    }
    if (!social.profile && !saved) return null;
    if (!social.profile) {
      return (
        <>
          {!code && <T>Agora crie seu perfil. Depois você já pode adicionar @{handle}.</T>}
          {code && <T>Agora crie seu perfil.</T>}
          <ProfileForm />
        </>
      );
    }
    if (social.profile.handle === handle) return <><T>Este é o seu link de convite. Envie para quem você quer chamar.</T>{home}</>;
    if (has(social.friends)) return <><T>Você e @{handle} já são amigos.</T><Button label="Ver amigos" onPress={() => router.replace('/amigos')} /></>;
    if (code) {
      return (
        <>
          <T>Vocês passam a ver os totais de corrida um do outro e podem competir.</T>
          <ErrorText>{error}</ErrorText>
          <Button label={`Virar amigo de @${handle}`} disabled={busy} onPress={() => void run({ action: 'acceptInvite', code })} />
          {home}
        </>
      );
    }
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
