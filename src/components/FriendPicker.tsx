import { Pressable, StyleSheet, View } from 'react-native';

import type { Friend } from '../lib/compete';
import { colors, fonts } from '../theme';
import { Avatar } from './Avatar';
import { T } from './ui';

/** Os amigos, para marcar quem vai participar. */
export function FriendPicker({ friends, picked, onChange }: { friends: Friend[]; picked: string[]; onChange: (picked: string[]) => void }) {
  if (friends.length === 0) return <T variant="soft">Você ainda não tem amigos aqui para convidar. Adicione alguém primeiro.</T>;
  return friends.map((f) => {
    const checked = picked.includes(f.handle);
    return (
      <Pressable
        key={f.handle} accessibilityRole="checkbox" accessibilityState={{ checked }} aria-checked={checked} accessibilityLabel={f.name}
        onPress={() => onChange(checked ? picked.filter((h) => h !== f.handle) : [...picked, f.handle])}
        style={styles.friend}>
        <View style={[styles.box, checked && styles.boxOn]}>
          {checked && <T style={styles.check}>✓</T>}
        </View>
        <Avatar name={f.name} photo={f.photo} elite={f.elite} size={40} />
        <View style={{ flex: 1 }}>
          <T>{f.name}</T>
          <T variant="soft">@{f.handle}</T>
        </View>
      </Pressable>
    );
  });
}

const styles = StyleSheet.create({
  friend: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  box: {
    width: 28, height: 28, borderRadius: 6, borderWidth: 2, borderColor: colors.inkSoft, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.track, borderColor: colors.track },
  check: { color: colors.surface, fontFamily: fonts.bodyBold, lineHeight: 22 },
});
