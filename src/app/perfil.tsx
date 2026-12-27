import { Link, router } from 'expo-router';
import { View } from 'react-native';

import { MedalShelf, TrophyShelf } from '../components/Awards';
import { Button, Screen, T } from '../components/ui';
import { trophyLevels } from '../lib/achievements';
import { medalLevels } from '../lib/medals';
import { useSocial } from '../lib/social';
import { useStore } from '../lib/store';
import { colors, fonts } from '../theme';

export default function MyProfileScreen() {
  const { runs } = useStore();
  const { social } = useSocial();
  const profile = social?.profile;
  const place = [profile?.city, profile?.state].filter(Boolean).join(', ');
  return (
    <Screen title="Perfil">
      <View>
        <T variant="title" accessibilityRole="header">{profile?.name ?? 'Seu perfil'}</T>
        {profile && <T variant="soft">@{profile.handle}</T>}
        {place !== '' && <T variant="soft">{place}</T>}
      </View>
      <TrophyShelf levels={trophyLevels(runs, undefined, social?.invited.ran)} />
      <MedalShelf levels={medalLevels(social?.results ?? [])} />
      <T variant="soft">Troféus e medalhas contam só corridas gravadas com GPS.</T>
      <Link href="/conquistas" style={{ color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 10 }}>
        Ver o que falta para cada uma
      </Link>
      {profile ? (
        <>
          <T variant="soft">Seus amigos e quem pode encontrar você também veem estes troféus e medalhas.</T>
          <Button kind="secondary" label="Editar perfil" onPress={() => router.push('/editar-perfil')} />
        </>
      ) : (
        <>
          <T>Crie seu perfil em Amigos para outras pessoas verem seus troféus e para competir.</T>
          <Button label="Ir para Amigos" onPress={() => router.push('/amigos')} />
        </>
      )}
    </Screen>
  );
}
