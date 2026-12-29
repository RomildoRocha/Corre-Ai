import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '../../components/Avatar';
import { EliteShelf, MedalShelf, TrophyShelf } from '../../components/Awards';
import { CompetitionRow, metricValue } from '../../components/Competition';
import { LevelProgress } from '../../components/Level';
import { ManualSeal } from '../../components/ManualSeal';
import { NeedsSocial } from '../../components/NeedsSocial';
import { SafetyLink } from '../../components/SafetyLink';
import { Button, ConfirmButton, ErrorText, Screen, Stat, T } from '../../components/ui';
import type { Person, PersonProfile, Totals } from '../../lib/compete';
import { formatDuration, formatKm } from '../../lib/format';
import { errorText, useAction, useSocial } from '../../lib/social';
import { fonts } from '../../theme';

export default function PersonScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const { social, loadPerson } = useSocial();
  const { run, busy, error } = useAction();
  const [loaded, setLoaded] = useState<PersonProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Busca de novo a cada visita e a cada sincronização, para os troféus estarem sempre em dia.
  useFocusEffect(useCallback(() => {
    if (!social?.profile) return undefined;
    let current = true;
    loadPerson(handle).then(
      (profile) => { if (current) { setLoaded(profile); setLoadError(null); } },
      (e) => { if (current) setLoadError(errorText(e)); },
    );
    return () => { current = false; };
  }, [handle, social, loadPerson]));

  if (!social?.profile) return <NeedsSocial />;
  if (handle === social.profile.handle) return <Redirect href="/perfil" />;
  const is = (p: Person) => p.handle === handle;
  const friend = social.friends.find(is);
  const profile = loaded && is(loaded.person) ? loaded : null;
  const person = friend ?? profile?.person ?? social.incoming.find(is) ?? social.outgoing.find(is);
  if (!person) {
    return (
      <Screen title="Perfil">
        {loadError ? <ErrorText>{loadError}</ErrorText> : <T variant="soft" accessibilityLiveRegion="polite">Carregando</T>}
      </Screen>
    );
  }
  const between = social.competitions.filter((c) => is(c.opponent));

  return (
    <Screen title={person.name}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Avatar name={person.name} photo={person.photo} elite={person.elite} size={76} />
        <View style={{ flex: 1 }}>
          <T variant="title" accessibilityRole="header">{person.name}</T>
          <T variant="soft">@{person.handle}</T>
          {person.elite && <T style={{ fontFamily: fonts.bodyBold }}>É da Elite</T>}
          {person.place && <T variant="soft">{person.place}</T>}
        </View>
      </View>
      {(profile?.person.xp ?? person.xp) !== undefined && <LevelProgress xp={profile?.person.xp ?? person.xp ?? 0} />}
      {profile?.person.elite && <EliteShelf levels={profile.trophies} />}
      <TrophyShelf levels={profile?.trophies ?? null} />
      <MedalShelf levels={profile?.medals ?? null} />
      <ErrorText>{loadError ?? error}</ErrorText>
      {friend ? (
        <>
          <Button
            label="Convidar para competir"
            onPress={() => router.push({ pathname: '/competir/[handle]', params: { handle } })}
          />
          <Period title="Últimos 7 dias" totals={friend.week} />
          <Period title="Últimos 30 dias" totals={friend.month} />
          <Stat label="Corrida mais longa com GPS" value={formatKm(friend.longestM)} unit="km" />
        </>
      ) : social.outgoing.some(is) ? (
        <T variant="soft">Pedido de amizade enviado.</T>
      ) : (
        <Button
          label={social.incoming.some(is) ? 'Aceitar pedido de amizade' : 'Adicionar como amigo'} disabled={busy}
          onPress={() => void run({ action: 'requestFriend', handle })}
        />
      )}
      {between.length > 0 && (
        <View>
          <T variant="heading" style={{ paddingBottom: 6 }}>Competições entre vocês</T>
          {between.map((c) => <CompetitionRow key={c.id} competition={c} />)}
        </View>
      )}
      {friend && (
        <ConfirmButton
          label="Desfazer amizade"
          question={`Desfazer a amizade com ${friend.name}? As competições entre vocês também são apagadas.`}
          confirm="Desfazer"
          onConfirm={() => run({ action: 'removeFriend', handle }, () => router.dismissTo('/amigos'))}
        />
      )}
      <SafetyLink person={person} />
    </Screen>
  );
}

function Period({ title, totals }: { title: string; totals: Totals }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <T variant="heading">{title}</T>
        <ManualSeal count={totals.manual ?? 0} />
      </View>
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
