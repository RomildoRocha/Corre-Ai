import { StyleSheet, View } from 'react-native';

import { FriendSearch } from '../components/FriendSearch';
import { InviteLink } from '../components/InviteLink';
import { NeedsSocial } from '../components/NeedsSocial';
import { Screen, T } from '../components/ui';
import { useSocial } from '../lib/social';
import { colors, fonts } from '../theme';

export default function AddFriends() {
  const { social } = useSocial();
  if (!social?.profile) return <NeedsSocial />;
  return (
    <Screen title="Adicionar amigos">
      <View>
        <T variant="title" accessibilityRole="header">Adicionar amigos</T>
        <T>Seu @ é <T style={{ fontFamily: fonts.bodyBold }}>@{social.profile.handle}</T></T>
      </View>
      {social.inviteCode && (
        <InviteLink canRenew key={social.inviteCode} profile={social.profile} code={social.inviteCode} invited={social.invited} />
      )}
      <FriendSearch social={social} />
      {social.outgoing.length > 0 && (
        <View>
          <T variant="heading" style={{ paddingBottom: 6 }}>Pedidos enviados</T>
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
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
