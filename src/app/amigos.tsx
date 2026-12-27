import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CompetitionRow } from '../components/Competition';
import { ProfileForm } from '../components/ProfileForm';
import { PushSettings } from '../components/PushSettings';
import { Button, ErrorText, Field, Screen, T } from '../components/ui';
import { durationLabel, metricLabel, normalizeHandle, startOfToday, type Social } from '../lib/compete';
import { formatKm } from '../lib/format';
import { invitesFor, useAction, useSocial } from '../lib/social';
import { useStore } from '../lib/store';
import { colors, fonts } from '../theme';

export default function Friends() {
  const { sync, syncNow } = useStore();
  const { social, failed } = useSocial();
  // Traz pedidos, convites e placares novos sempre que a tela abre.
  useFocusEffect(useCallback(() => { void syncNow(); }, [syncNow]));
  const offline = failed || sync.status === 'offline';
  return (
    <Screen title="Amigos">
      <T variant="title" accessibilityRole="header">Amigos</T>
      {!sync.code ? (
        <>
          <T>Para adicionar amigos e competir, suas corridas precisam estar na nuvem. Ative a sincronização e volte aqui.</T>
          <Button label="Ir para Ajustes" onPress={() => router.push('/ajustes')} />
        </>
      ) : !social ? (
        <T variant="soft" accessibilityLiveRegion="polite">
          {offline ? 'Sem conexão com a nuvem agora. Confira a internet e abra esta tela de novo.' : 'Carregando'}
        </T>
      ) : !social.profile ? (
        <>
          <T>Crie seu perfil para adicionar amigos pelo @ e competir com eles.</T>
          <ProfileForm />
        </>
      ) : (
        <FriendsHome social={social} handle={social.profile.handle} />
      )}
    </Screen>
  );
}

function FriendsHome({ social, handle }: { social: Social; handle: string }) {
  const [typed, setTyped] = useState('');
  const add = useAction();
  const answer = useAction();
  const invites = invitesFor(social);
  const others = social.competitions.filter((c) => !invites.includes(c));

  function requestFriend() {
    const clean = normalizeHandle(typed);
    if (!clean) return add.setError('Digite o @ da pessoa, por exemplo @maria.');
    return add.run({ action: 'requestFriend', handle: clean }, () => setTyped(''));
  }

  return (
    <>
      <View style={styles.me}>
        <T>Seu @ é <T style={{ fontFamily: fonts.bodyBold }}>@{handle}</T></T>
        <Link href="/perfil" style={styles.link}>Editar perfil</Link>
      </View>

      {(invites.length > 0 || social.incoming.length > 0) && (
        <View style={{ gap: 16 }}>
          {invites.map((c) => (
            <View key={c.id} style={styles.invite}>
              <T style={{ fontFamily: fonts.bodyBold }}>{c.opponent.name} convidou você para competir</T>
              <T>{metricLabel(c)}, {durationLabel(c)}{c.gpsOnly ? ', só corridas com GPS' : ''}. Começa hoje, se você aceitar.</T>
              <Answer
                busy={answer.busy}
                onAnswer={(accept) => answer.run({ action: 'answerCompetition', id: c.id, accept, startsAt: startOfToday(new Date()) })}
              />
            </View>
          ))}
          {social.incoming.map((p) => (
            <View key={p.handle} style={styles.invite}>
              <T style={{ fontFamily: fonts.bodyBold }}>{p.name} quer ser seu amigo</T>
              <T>@{p.handle} vai ver seus totais de corrida, se você aceitar.</T>
              <Answer busy={answer.busy} onAnswer={(accept) => answer.run({ action: 'answerFriend', handle: p.handle, accept })} />
            </View>
          ))}
          <ErrorText>{answer.error}</ErrorText>
        </View>
      )}

      {others.length > 0 && (
        <View>
          <T variant="heading" style={styles.heading}>Competições</T>
          {others.map((c) => <CompetitionRow key={c.id} competition={c} />)}
        </View>
      )}

      <View>
        <T variant="heading" style={styles.heading}>Seus amigos</T>
        {social.friends.length === 0 && <T variant="soft">Nenhum amigo ainda. Adicione pelo @ e espere a pessoa aceitar.</T>}
        {social.friends.map((f) => (
          <Link key={f.handle} href={{ pathname: '/amigo/[handle]', params: { handle: f.handle } }} asChild>
            <Pressable style={styles.row}>
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: fonts.bodyMedium }}>{f.name}</T>
                <T variant="soft">@{f.handle}</T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T variant="number" style={{ fontSize: 22, lineHeight: 28 }}>{formatKm(f.week.distanceM)} km</T>
                <T variant="soft">em 7 dias</T>
              </View>
            </Pressable>
          </Link>
        ))}
        {social.outgoing.map((p) => (
          <View key={p.handle} style={styles.row}>
            <View style={{ flex: 1 }}>
              <T style={{ fontFamily: fonts.bodyMedium }}>{p.name}</T>
              <T variant="soft">@{p.handle}</T>
            </View>
            <T variant="soft">Pedido enviado</T>
          </View>
        ))}
      </View>

      <View style={{ gap: 12 }}>
        <Field
          label="Adicionar amigo pelo @" value={typed} onChangeText={setTyped} onSubmitEditing={requestFriend}
          autoCapitalize="none" autoCorrect={false} autoComplete="off" placeholder="@maria"
        />
        <ErrorText>{add.error}</ErrorText>
        <Button label="Enviar pedido de amizade" disabled={add.busy} onPress={requestFriend} />
      </View>

      <PushSettings pushKey={social.pushKey} />
    </>
  );
}

function Answer({ busy, onAnswer }: { busy: boolean; onAnswer: (accept: boolean) => void }) {
  return (
    <View style={styles.answer}>
      <View style={{ flex: 1 }}><Button kind="secondary" label="Recusar" disabled={busy} onPress={() => onAnswer(false)} /></View>
      <View style={{ flex: 1 }}><Button label="Aceitar" disabled={busy} onPress={() => onAnswer(true)} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  me: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 16 },
  link: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 10 },
  heading: { paddingBottom: 6 },
  invite: { padding: 16, gap: 8, borderRadius: 8, backgroundColor: '#FFF1BF' },
  answer: { flexDirection: 'row', gap: 12, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
