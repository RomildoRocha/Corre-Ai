import { Link, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '../../components/Avatar';
import { FriendPicker } from '../../components/FriendPicker';
import { chase, inTable, LeagueName, LeagueTable, leagueTime, mySeries, pointsText, seasonEnd, whoIs } from '../../components/League';
import { NeedsSocial } from '../../components/NeedsSocial';
import { Button, Check, Choices, ConfirmButton, ErrorText, Screen, T } from '../../components/ui';
import type { Friend } from '../../lib/compete';
import { LEAGUE_SIZES, leagueNeeds, leagueTable, seated, SERIES_NAMES, type League, type Series } from '../../lib/league';
import { useAction, useSocial } from '../../lib/social';
import { colors, fonts } from '../../theme';

export default function LeagueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { social } = useSocial();
  const l = social?.leagues.find((x) => x.id === id && x.status !== 'invited');
  if (!social || !l) return <NeedsSocial />;
  const running = l.status === 'active' || l.status === 'closing';
  return (
    <Screen title={l.name}>
      <View style={{ gap: 8 }}>
        <LeagueName name={l.name} />
        <T variant="soft">{leagueTime(l)}.</T>
        {l.startsAt && (l.status === 'active' || l.status === 'scheduled') && <T style={{ fontFamily: fonts.bodyBold }}>{seasonEnd(l.startsAt)}</T>}
      </View>
      {running && l.members.find((m) => m.me)?.state === 'in' ? <Tables league={l} /> : <Waiting league={l} running={running} />}
      <Links league={l} />
      <People league={l} friends={social.friends} />
      <Options league={l} />
    </Screen>
  );
}

function Tables({ league: l }: { league: League }) {
  const [picked, setSeries] = useState<Series>(mySeries(l));
  const split = mySeries(l) !== 0;
  const series = split ? picked || 1 : 0;
  const mine = leagueTable(inTable(l, mySeries(l)));
  const me = mine.find((r) => r.member.me);
  return (
    <>
      {split && (
        <View style={styles.tabs} accessibilityRole="radiogroup" accessibilityLabel="Série">
          {([1, 2] as const).map((s) => (
            <View key={s} style={{ flex: 1 }}>
              <Button kind={series === s ? 'primary' : 'secondary'} label={SERIES_NAMES[s]} onPress={() => setSeries(s)} />
            </View>
          ))}
        </View>
      )}
      <LeagueTable league={l} series={series} />
      {me && (
        <View style={styles.note}>
          <T style={{ fontFamily: fonts.bodyBold }}>Você está em {me.place}º{split && ` na ${SERIES_NAMES[mySeries(l)]}`}, com {pointsText(me.points)}</T>
          <T>{chase(mine)}</T>
        </View>
      )}
      <Button label="Ver a semana" onPress={() => router.push({ pathname: '/liga/semana', params: { id: l.id, serie: String(series) } })} />
      <T variant="soft">
        Os pontos desta semana ainda mudam, conforme as pessoas correm e sincronizam. No empate, fica na frente quem somou mais km.
        {l.members.some((m) => whoIs(m).absent) && ' Os pontos de quem saiu ficam parados, e qualquer pessoa pode ultrapassar.'}
      </T>
    </>
  );
}

function Waiting({ league: l, running }: { league: League; running: boolean }) {
  const people = seated(l);
  const needs = leagueNeeds(l);
  return (
    <>
      <View style={styles.note}>
        <T style={{ fontFamily: fonts.bodyBold }}>{people.length} de {l.size} pessoas</T>
        <T>
          {running ? 'Esta temporada já estava em andamento quando você entrou. Você joga a partir da próxima.'
            : l.status === 'scheduled' ? 'Está tudo certo. Os pontos começam a valer na segunda-feira.'
              : needs < l.size && people.length < needs ? `A liga continua quando tiver ${needs} pessoas. Começa na segunda-feira seguinte.`
                : 'A liga começa na segunda-feira depois que a última vaga for preenchida.'}
        </T>
      </View>
      <View>
        {people.map((m) => (
          <View key={m.id} style={styles.person}>
            <Avatar name={m.name} photo={m.photo} elite={m.elite} size={40} />
            <T style={{ flex: 1, fontFamily: m.me ? fonts.bodyBold : fonts.body }}>{m.me ? 'Você' : m.name}</T>
          </View>
        ))}
      </View>
    </>
  );
}

function Links({ league: l }: { league: League }) {
  return (
    <View>
      {l.last && <Link href={{ pathname: '/liga/fim', params: { id: l.id } }} style={styles.link}>Como terminou a temporada {l.last.cycle}</Link>}
      <Link href="/liga/como" style={styles.link}>Como funciona a liga</Link>
      <Link href="/liga/opiniao" style={styles.link}>Contar o que achei</Link>
    </View>
  );
}

/** Quem ainda não respondeu, os próximos a jogar e o convite para as vagas que sobraram. */
function People({ league: l, friends }: { league: League; friends: Friend[] }) {
  const { run, busy, error } = useAction();
  const [inviting, setInviting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const names = (state: 'invited' | 'next') => l.members.filter((m) => m.state === state && !m.me).map((m) => m.name).join(', ');
  const people = seated(l);
  const known = l.members.map((m) => m.handle);
  const sizes = LEAGUE_SIZES.filter((s) => s >= people.length);
  return (
    <View style={{ gap: 12 }}>
      {names('next') !== '' && <T variant="soft">Entram na próxima temporada: {names('next')}.</T>}
      {names('invited') !== '' && <T variant="soft">Ainda não responderam: {names('invited')}.</T>}
      {people.length < l.size && (inviting ? (
        <>
          <View><FriendPicker friends={friends.filter((f) => !known.includes(f.handle))} picked={picked} onChange={setPicked} /></View>
          <Button
            label="Enviar convites" disabled={busy || picked.length === 0}
            onPress={() => void run({ action: 'inviteLeague', id: l.id, handles: picked }, () => { setPicked([]); setInviting(false); })}
          />
        </>
      ) : <Button kind="secondary" label="Convidar mais amigos" onPress={() => setInviting(true)} />)}
      {l.mine && l.status === 'waiting' && sizes.length > 1 && (
        <>
          <Choices label="Tamanho da liga" options={sizes.map((value) => ({ value: value as number, label: `${value} pessoas` }))} value={l.size} onChange={(size) => void run({ action: 'resizeLeague', id: l.id, size })} />
          <T variant="soft">Se estiver difícil completar, diminua.</T>
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

function Options({ league: l }: { league: League }) {
  const { run, busy, error } = useAction();
  const playing = (l.status === 'active' || l.status === 'closing') && l.members.find((m) => m.me)?.state === 'in';
  return (
    <View style={{ gap: 12 }}>
      <Check label="Receber os avisos desta liga" checked={!l.muted} onChange={(on) => void run({ action: 'muteLeague', id: l.id, muted: !on })} />
      <ErrorText>{error}</ErrorText>
      {!playing ? (
        <ConfirmButton
          label="Sair da liga" confirm="Sair" question="Sair da liga? A temporada ainda não começou para você, então sua vaga fica livre para outra pessoa."
          onConfirm={() => void run({ action: 'leaveLeague', id: l.id })}
        />
      ) : l.leaving ? (
        <>
          <T>Você sai da liga quando esta temporada acabar. Até lá, seus pontos continuam valendo.</T>
          <Button kind="secondary" label="Desistir de sair" disabled={busy} onPress={() => void run({ action: 'leaveLeague', id: l.id, stay: true })} />
        </>
      ) : (
        <ConfirmButton
          label="Sair no fim da temporada" confirm="Sair no fim" question="Sair quando esta temporada acabar? Até lá, você continua na tabela, para a disputa não ficar injusta com os outros."
          onConfirm={() => void run({ action: 'leaveLeague', id: l.id })}
        />
      )}
      {playing && (
        <ConfirmButton
          quiet label="Preciso parar de aparecer agora" confirm="Parar agora" agree="Entendo que não volto nesta temporada"
          question="Seu nome, sua foto e suas próximas corridas somem da liga na hora. A linha fica na tabela como “Saiu da liga”, com os pontos parados. Você só pode voltar com outro convite, na próxima temporada."
          onConfirm={() => void run({ action: 'leaveLeague', id: l.id, now: true })}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 10 },
  note: { padding: 16, gap: 2, borderRadius: 14, backgroundColor: colors.finishSoft },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  link: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 11 },
});
