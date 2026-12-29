import { StyleSheet, View } from 'react-native';

import { NeedsSocial } from '../components/NeedsSocial';
import { PhotoField } from '../components/PhotoField';
import { ProfileForm } from '../components/ProfileForm';
import { Button, ConfirmButton, ErrorText, goBack, Screen, T } from '../components/ui';
import { useAction, useSocial } from '../lib/social';
import { colors } from '../theme';

export default function ProfileScreen() {
  const { social } = useSocial();
  const remove = useAction();
  if (!social?.profile) return <NeedsSocial />;
  return (
    <Screen title="Editar perfil">
      <T variant="title" accessibilityRole="header">Editar perfil</T>
      <PhotoField profile={social.profile} />
      <ProfileForm initial={social.profile} onSaved={goBack} />
      {social.blocked.length > 0 && (
        <View>
          <T variant="heading" style={{ paddingBottom: 6 }}>Pessoas bloqueadas</T>
          {social.blocked.map((p) => (
            <View key={p.handle} style={styles.row}>
              <View style={{ flex: 1 }}>
                <T>{p.name}</T>
                <T variant="soft">@{p.handle}</T>
              </View>
              <Button kind="secondary" label="Desbloquear" disabled={remove.busy} onPress={() => void remove.run({ action: 'unblock', handle: p.handle })} />
            </View>
          ))}
        </View>
      )}
      <ErrorText>{remove.error}</ErrorText>
      <ConfirmButton
        label="Apagar perfil"
        question="Apagar seu perfil, seus amigos e suas competições? Suas corridas continuam salvas."
        confirm="Apagar"
        onConfirm={() => remove.run({ action: 'deleteProfile' })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
