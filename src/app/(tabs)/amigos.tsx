import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '../../components/Avatar';
import { CompetitionRow } from '../../components/Competition';
import { RecentRuns, RunningNow } from '../../components/Feed';
import { LeagueInvite, LeagueRow } from '../../components/League';
import { GroupRow } from '../../components/Group';
import { ProfileForm } from '../../components/ProfileForm';
import { LevelTag } from '../../components/Level';
import { PushSettings } from '../../components/PushSettings';
import { SafetyLink } from '../../components/SafetyLink';
import { Button, ErrorText, Screen, T } from '../../components/ui';
import { durationLabel, metricLabel, startOfToday, type Social } from '../../lib/compete';
import { formatKm, formatPeriod } from '../../lib/format';
import { groupInvites, invitesFor, leagueInvites, useAction, useSocial } from '../../lib/social';
import { useStore } from '../../lib/store';
import { colors, fonts } from '../../theme';

const REFRESH_MS = 2 * 60_000;

export default function Friends() {
  const { sync, cloud, syncNow, startSync } = useStore();
  const { social, failed, act } = useSocial();
  // Traz pedidos, convites e placares novos sempre que a tela abre.
  useFocusEffect(useCallback(() => { void syncNow(); }, [syncNow]));
  // Amigos precisa da conta na nuvem, mesmo antes da primeira corrida.
  const [unreachable, setUnreachable] = useState(false);
  const starting = !sync.code && cloud === 'cloud';
  useFocusEffect(useCallback(() => {
    if (starting) startSync().then(() => setUnreachable(false), () => setUnreachable(true));
  }, [starting, startSync]));
  // Com a tela aberta, confere de tempos em tempos quem está correndo.
  const known = Boolean(social?.friends.length);
  useFocusEffect(useCallback(() => {
    if (!known) return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') act({ action: 'state' }).catch(() => undefined);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [known, act]));
  const offline = failed || (starting && unreachable) || sync.status === 'offline';
  return (
    <Screen title="Amigos" back={false} tab>
      <View style={styles.head}>
        <T variant="title" accessibilityRole="header">Amigos</T>
        {social?.profile && <Link href="/adicionar" style={styles.link}>Adicionar</Link>}
      </View>
      {!sync.code && !starting ? (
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
        <FriendsHome social={social} />
      )}
    </Screen>
  );
}

function FriendsHome({ social }: { social: Social }) {
  const answer = useAction();
  const invites = invitesFor(social);
  const groupInvitations = groupInvites(social);
  const leagueInvitations = leagueInvites(social);
  const leagues = social.leagues.filter((l) => l.status !== 'invited');
  const { elite } = useSocial();
  const groups = social.groups.filter((g) => g.status !== 'invited');
  const others = social.competitions.filter((c) => !invites.includes(c));

  return (
    <>
      {social.suspended && (
        <T accessibilityRole="alert">
          Seu perfil está suspenso por causa de uma denúncia. Ele não aparece na lista nem na busca e não pode enviar pedidos. Suas corridas e seus amigos continuam aqui.
        </T>
      )}
      {social.openReports !== null && <Link href="/administrar" style={styles.link}>Administrar Elite e apoio</Link>}
      {social.openReports !== null && (
        <Link href="/denuncias" style={styles.link}>
          {social.openReports > 0 ? `Denúncias (${social.openReports})` : 'Denúncias'}
        </Link>
      )}

      {(invites.length + groupInvitations.length + leagueInvitations.length > 0 || social.incoming.length > 0) && (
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
          {leagueInvitations.map((l) => <LeagueInvite key={l.id} league={l} />)}
          {social.incoming.map((p) => (
            <View key={p.handle} style={styles.invite}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Avatar name={p.name} photo={p.photo} elite={p.elite} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontFamily: fonts.bodyBold }}>{p.name} quer ser seu amigo</T>
                  {p.place && <T variant="soft">{p.place}</T>}
                </View>
              </View>
              <T>@{p.handle} vai ver seus totais de corrida, se você aceitar.</T>
              <Link href={{ pathname: '/amigo/[handle]', params: { handle: p.handle } }} style={styles.link}>Ver perfil</Link>
              <Answer busy={answer.busy} onAnswer={(accept) => answer.run({ action: 'answerFriend', handle: p.handle, accept })} />
              <SafetyLink person={p} />
            </View>
          ))}
          <ErrorText>{answer.error}</ErrorText>
        </View>
      )}

      <RunningNow running={social.running} />
      <RecentRuns social={social} />

      {(social.friends.length > 0 || leagues.length > 0) && (
        <View>
          <T variant="heading" style={styles.heading}>Competições</T>
          {leagues.map((l) => <LeagueRow key={l.id} league={l} />)}
          {groups.map((g) => <GroupRow key={g.id} group={g} />)}
          {others.map((c) => <CompetitionRow key={c.id} competition={c} />)}
          {others.length + groups.length + leagues.length === 0 && <T variant="soft">Nenhuma ainda. Abra um amigo na lista abaixo para competir com ele, ou crie {elite ? 'um grupo ou uma liga' : 'um grupo'}.</T>}
          <View style={{ paddingTop: 12, gap: 12 }}>
            <Button kind="secondary" label="Criar competição em grupo" onPress={() => router.push('/grupo/novo')} />
            {elite && <Button kind="secondary" label="Criar uma liga" onPress={() => router.push('/liga/nova')} />}
            <Link href="/competicoes" style={styles.link}>Qual competição escolher?</Link>
          </View>
        </View>
      )}

      <View>
        <T variant="heading" style={styles.heading}>Seus amigos</T>
        {social.friends.length === 0 && (
          <View style={{ gap: 12 }}>
            <T variant="soft">Nenhum amigo ainda. Mande seu convite ou busque alguém pelo nome ou pelo @.</T>
            <Button label="Adicionar amigos" onPress={() => router.push('/adicionar')} />
          </View>
        )}
        {social.friends.map((f) => (
          <Link key={f.handle} href={{ pathname: '/amigo/[handle]', params: { handle: f.handle } }} asChild>
            <Pressable style={styles.row}>
              <Avatar name={f.name} photo={f.photo} elite={f.elite} />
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
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
  link: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 10 },
  heading: { paddingBottom: 6 },
  invite: { padding: 16, gap: 8, borderRadius: 8, backgroundColor: colors.finishSoft },
  answer: { flexDirection: 'row', gap: 12, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
