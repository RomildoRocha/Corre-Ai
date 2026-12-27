import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CompetitionRow } from '../components/Competition';
import { FriendSearch } from '../components/FriendSearch';
import { GroupRow } from '../components/Group';
import { ProfileForm } from '../components/ProfileForm';
import { LevelTag } from '../components/Level';
import { InviteLink } from '../components/InviteLink';
import { PushSettings } from '../components/PushSettings';
import { SafetyLink } from '../components/SafetyLink';
import { Button, ErrorText, Screen, T } from '../components/ui';
import { durationLabel, metricLabel, startOfToday, type Social } from '../lib/compete';
import { formatKm, formatPeriod } from '../lib/format';
import { groupInvites, invitesFor, useAction, useSocial } from '../lib/social';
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
          <T>Crie seu perfil para encontrar amigos e competir com eles.</T>
          <ProfileForm />
        </>
      ) : (
        <FriendsHome social={social} handle={social.profile.handle} />
      )}
    </Screen>
  );
}

function FriendsHome({ social, handle }: { social: Social; handle: string }) {
  const answer = useAction();
  const invites = invitesFor(social);
  const groupInvitations = groupInvites(social);
  const groups = social.groups.filter((g) => g.status !== 'invited');
  const others = social.competitions.filter((c) => !invites.includes(c));

  return (
    <>
      <View style={styles.me}>
        <T>Seu @ é <T style={{ fontFamily: fonts.bodyBold }}>@{handle}</T></T>
        <Link href="/perfil" style={styles.link}>Ver meu perfil</Link>
      </View>

      {social.suspended && (
        <T accessibilityRole="alert">
          Seu perfil está suspenso por causa de uma denúncia. Ele não aparece na lista nem na busca e não pode enviar pedidos. Suas corridas e seus amigos continuam aqui.
        </T>
      )}
      {social.openReports !== null && (
        <Link href="/denuncias" style={styles.link}>
          {social.openReports > 0 ? `Denúncias (${social.openReports})` : 'Denúncias'}
        </Link>
      )}

      {(invites.length + groupInvitations.length > 0 || social.incoming.length > 0) && (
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
          {groupInvitations.map((g) => (
            <View key={g.id} style={styles.invite}>
              <T style={{ fontFamily: fonts.bodyBold }}>{g.members.find((m) => m.creator)?.name} chamou você para o grupo “{g.name}”</T>
              <T>
                {metricLabel(g)}, {durationLabel(g)}{g.gpsOnly ? ', só corridas com GPS' : ''}. {formatPeriod(g.startsAt, g.endsAt)}.
              </T>
              <T variant="soft">
                Convidados: {g.members.filter((m) => !m.me).map((m) => m.name).join(', ')}. Se você aceitar, todos que participam veem seu nome e seus totais nesse período.
              </T>
              <Answer busy={answer.busy} onAnswer={(accept) => answer.run({ action: 'answerGroup', id: g.id, accept })} />
            </View>
          ))}
          {social.incoming.map((p) => (
            <View key={p.handle} style={styles.invite}>
              <T style={{ fontFamily: fonts.bodyBold }}>{p.name} quer ser seu amigo</T>
              {p.place && <T variant="soft">{p.place}</T>}
              <T>@{p.handle} vai ver seus totais de corrida, se você aceitar.</T>
              <Link href={{ pathname: '/amigo/[handle]', params: { handle: p.handle } }} style={styles.link}>Ver perfil</Link>
              <Answer busy={answer.busy} onAnswer={(accept) => answer.run({ action: 'answerFriend', handle: p.handle, accept })} />
              <SafetyLink person={p} />
            </View>
          ))}
          <ErrorText>{answer.error}</ErrorText>
        </View>
      )}

      {others.length + groups.length > 0 && (
        <View>
          <T variant="heading" style={styles.heading}>Competições</T>
          {groups.map((g) => <GroupRow key={g.id} group={g} />)}
          {others.map((c) => <CompetitionRow key={c.id} competition={c} />)}
        </View>
      )}

      <View>
        <T variant="heading" style={styles.heading}>Seus amigos</T>
        {social.friends.length === 0 && <T variant="soft">Nenhum amigo ainda. Encontre alguém na lista de pessoas ou busque pelo @.</T>}
        {social.friends.map((f) => (
          <Link key={f.handle} href={{ pathname: '/amigo/[handle]', params: { handle: f.handle } }} asChild>
            <Pressable style={styles.row}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <T style={{ flexShrink: 1, fontFamily: fonts.bodyMedium }}>{f.name}</T>
                  <LevelTag xp={f.xp} />
                </View>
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

      {social.friends.length > 0 && (
        <Button label="Criar competição em grupo" onPress={() => router.push('/grupo/novo')} />
      )}

      {social.profile && social.inviteCode && (
        <InviteLink key={social.inviteCode} profile={social.profile} code={social.inviteCode} invited={social.invited} />
      )}

      <PushSettings pushKey={social.pushKey} />

      <FriendSearch social={social} />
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
  invite: { padding: 16, gap: 8, borderRadius: 8, backgroundColor: colors.finishSoft },
  answer: { flexDirection: 'row', gap: 12, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
