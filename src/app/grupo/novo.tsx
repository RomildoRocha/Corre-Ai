import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CompetitionOptions, DEFAULT_RULES } from '../../components/CompetitionOptions';
import { NeedsSocial } from '../../components/NeedsSocial';
import { Button, ErrorText, Field, Screen, T } from '../../components/ui';
import { MAX_GROUP_FRIENDS, startOfToday } from '../../lib/compete';
import { useAction, useSocial } from '../../lib/social';
import { colors, fonts } from '../../theme';

export default function NewGroup() {
  const { social } = useSocial();
  const { run, busy, error, setError } = useAction();
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [rules, setRules] = useState(DEFAULT_RULES);
  if (!social?.profile) return <NeedsSocial />;

  function create() {
    if (name.trim() === '') return setError('Dê um nome para o grupo.');
    if (picked.length === 0) return setError('Escolha pelo menos um amigo.');
    if (picked.length > MAX_GROUP_FRIENDS) return setError(`Um grupo pode ter até ${MAX_GROUP_FRIENDS} amigos.`);
    return run(
      { action: 'createGroup', name: name.trim(), handles: picked, ...rules, startsAt: startOfToday(new Date()) },
      () => router.dismissTo('/amigos'),
    );
  }

  return (
    <Screen title="Competição em grupo">
      <T variant="title" accessibilityRole="header">Competição em grupo</T>
      <Field label="Nome do grupo" value={name} onChangeText={setName} maxLength={40} placeholder="Corrida de domingo" />
      <View>
        <T variant="heading" style={{ paddingBottom: 6 }}>Quem vai participar?</T>
        {social.friends.length === 0 && <T variant="soft">Você ainda não tem amigos aqui. Adicione alguém primeiro.</T>}
        {social.friends.map((f) => {
          const checked = picked.includes(f.handle);
          return (
            <Pressable
              key={f.handle} accessibilityRole="checkbox" accessibilityState={{ checked }} aria-checked={checked} accessibilityLabel={f.name}
              onPress={() => setPicked(checked ? picked.filter((h) => h !== f.handle) : [...picked, f.handle])}
              style={styles.friend}>
              <View style={[styles.box, checked && styles.boxOn]}>
                {checked && <T style={styles.check}>✓</T>}
              </View>
              <View style={{ flex: 1 }}>
                <T>{f.name}</T>
                <T variant="soft">@{f.handle}</T>
              </View>
            </Pressable>
          );
        })}
      </View>
      <CompetitionOptions rules={rules} onChange={setRules} group />
      <ErrorText>{error}</ErrorText>
      <View style={{ gap: 8 }}>
        <Button label="Criar e convidar" disabled={busy} onPress={create} />
        <T variant="soft">
          Começa hoje. Quem aceitar vê o nome e os totais de todos que participam, mesmo de quem não é seu amigo.
        </T>
      </View>
    </Screen>
  );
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
