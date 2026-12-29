import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Avatar } from '../../components/Avatar';
import { EliteShelf, MedalShelf, TrophyShelf } from '../../components/Awards';
import { EliteCard } from '../../components/EliteCard';
import { Records } from '../../components/Insights';
import { LevelProgress } from '../../components/Level';
import { RunRow } from '../../components/RunRow';
import { Button, Screen, T } from '../../components/ui';
import { WeeksChart } from '../../components/WeeksChart';
import { eliteLevels, trophyLevels } from '../../lib/achievements';
import { medalLevels } from '../../lib/medals';
import { useSocial } from '../../lib/social';
import { newestFirst, weeklyTotals } from '../../lib/stats';
import { useStore } from '../../lib/store';
import { missionXp, NO_HELPING } from '../../lib/weekly';
import { totalXp } from '../../lib/xp';
import { colors, fonts } from '../../theme';

const LATEST = 3;

export default function MyProfileScreen() {
  const { runs, goalM } = useStore();
  const { social, elite } = useSocial();
  const wide = useWindowDimensions().width >= 900;
  const [now] = useState(() => new Date());
  const profile = social?.profile;
  const place = [profile?.city, profile?.state].filter(Boolean).join(', ');
  const trophies = trophyLevels(runs, undefined, social?.invited.ran);
  const medals = medalLevels(social?.results ?? []);
  const openTrophy = (tipo: string) => router.navigate({ pathname: '/conquistas', params: { tipo } });
  return (
    <Screen title="Perfil" back={false} tab wide={wide}>
      <View style={styles.head}>
        {profile && (
          <Pressable accessibilityRole="button" accessibilityLabel={profile.photo ? 'Trocar foto de perfil' : 'Colocar foto de perfil'} onPress={() => router.push('/editar-perfil')}>
            <Avatar name={profile.name} photo={profile.photo} elite={elite === true} size={76} />
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          <T variant="title" accessibilityRole="header">{profile?.name ?? 'Seu perfil'}</T>
          {profile && <T variant="soft">@{profile.handle}</T>}
          {place !== '' && <T variant="soft">{place}</T>}
        </View>
        <Link href="/ajustes" style={styles.link}>Ajustes</Link>
      </View>
      <View style={wide ? styles.columns : styles.stack}>
        <View style={[styles.stack, wide && styles.column]}>
          <LevelProgress xp={totalXp(trophies, medals, missionXp(runs, social?.missions ?? NO_HELPING, now))} />
          <EliteCard />
          {elite && <EliteShelf levels={eliteLevels(runs)} onPick={openTrophy} />}
          <TrophyShelf levels={trophies} onPick={openTrophy} />
          <MedalShelf levels={medals} onPick={openTrophy} />
          {profile ? <Button kind="secondary" label="Editar perfil" onPress={() => router.push('/editar-perfil')} /> : (
            <View style={{ gap: 12 }}>
              <T>Crie seu perfil em Amigos para outras pessoas verem seus troféus e para competir.</T>
              <Button label="Ir para Amigos" onPress={() => router.navigate('/amigos')} />
            </View>
          )}
        </View>
        {runs.length > 0 && (
          <View style={[styles.stack, wide && styles.column]}>
            <WeeksChart weeks={weeklyTotals(runs, 12, now)} goalM={goalM} />
            <View>
              <View style={styles.head}>
                <T variant="heading" style={{ paddingVertical: 10 }}>Minhas corridas</T>
                {runs.length > LATEST && <Link href="/corridas" style={styles.link}>Ver todas</Link>}
              </View>
              {newestFirst(runs).slice(0, LATEST).map((run) => <RunRow key={run.id} run={run} />)}
            </View>
            <Records runs={runs} />
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 },
  link: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 10 },
  columns: { flexDirection: 'row', gap: 56, alignItems: 'flex-start' },
  column: { flex: 1 },
  stack: { gap: 28 },
});
