import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MIN_SEARCH, type People, type Person, type Social } from '../lib/compete';
import { errorText, useAction, useSocial } from '../lib/social';
import { colors, fonts } from '../theme';
import { Avatar } from './Avatar';
import { LevelTag } from './Level';
import { SafetyLink } from './SafetyLink';
import { Button, ErrorText, Field, T } from './ui';

export function FriendSearch({ social }: { social: Social }) {
  const { search } = useSocial();
  const { run, busy, error, setError } = useAction();
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  /** Resultado de uma busca; null mostra a lista de perfis públicos. */
  const [found, setFound] = useState<People | null>(null);
  const [everyone, setEveryone] = useState<People | null>(null);

  useEffect(() => {
    let current = true;
    search('').then((list) => { if (current) setEveryone(list); }, () => undefined);
    return () => { current = false; };
  }, [search]);

  async function load(task: () => Promise<void>) {
    setError(null);
    setLoading(true);
    try {
      await task();
    } catch (e) {
      setError(errorText(e));
    }
    setLoading(false);
  }

  function submit() {
    if (text.trim() === '') return setFound(null);
    if (text.trim().replace(/^@/, '').length < MIN_SEARCH) return setError(`Digite pelo menos ${MIN_SEARCH} letras.`);
    return load(async () => setFound(await search(text)));
  }

  const showMore = () => load(async () => {
    const shown = everyone?.people ?? [];
    const next = await search('', shown.length);
    // Se alguém entrou na lista no meio do caminho, a página seguinte pode repetir gente.
    const fresh = next.people.filter((p) => !has(shown, p));
    setEveryone({ people: [...shown, ...fresh], more: next.more && fresh.length > 0 });
  });

  // Quem já tem algum laço comigo aparece no alto da tela, não precisa se repetir aqui.
  const known = [...social.friends, ...social.incoming, ...social.outgoing, ...social.blocked];
  const list = found ?? (everyone && { ...everyone, people: everyone.people.filter((p) => !has(known, p)) });

  return (
    <View style={{ gap: 12 }}>
      <Field
        label="Buscar pessoa por nome ou @" value={text}
        onChangeText={(t) => { setText(t); if (t === '') setFound(null); }}
        onSubmitEditing={() => void submit()}
        autoCapitalize="none" autoCorrect={false} autoComplete="off" maxLength={60} placeholder="Maria ou @maria"
      />
      <ErrorText>{error}</ErrorText>
      <Button label="Buscar" disabled={loading} onPress={() => void submit()} />
      {list && (
        <View accessibilityLiveRegion="polite">
          <T variant="heading" style={{ paddingTop: 12, paddingBottom: 6 }}>{found ? 'Resultado da busca' : 'Pessoas no Corre Aí'}</T>
          {list.people.length === 0 && (
            <T variant="soft">
              {found
                ? 'Ninguém encontrado. A pessoa pode ter escolhido não aparecer pelo nome: peça o @ completo ou que ela envie o pedido para você.'
                : 'Ninguém novo por aqui. Quem escolher aparecer para todos fica nesta lista.'}
            </T>
          )}
          {list.people.map((p) => (
            <PersonRow
              key={p.handle} person={p} social={social} busy={busy}
              onAdd={() => void run({ action: 'requestFriend', handle: p.handle }, () => { setFound(null); setText(''); })}
            />
          ))}
          {list.more && (found ? (
            <T variant="soft">Há mais resultados. Digite o nome completo ou o @.</T>
          ) : (
            <Button kind="secondary" label="Mostrar mais pessoas" disabled={loading} onPress={() => void showMore()} />
          ))}
        </View>
      )}
    </View>
  );
}

const has = (list: Person[], p: Person) => list.some((x) => x.handle === p.handle);

function PersonRow({ person: p, social, busy, onAdd }: { person: Person; social: Social; busy: boolean; onAdd: () => void }) {
  return (
    <View style={styles.row}>
      <Avatar name={p.name} photo={p.photo} elite={p.elite} />
      <View style={{ flex: 1 }}>
        <Link href={{ pathname: '/amigo/[handle]', params: { handle: p.handle } }} asChild>
          <Pressable accessibilityLabel={`Ver perfil de ${p.name}`}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <T style={{ flexShrink: 1, fontFamily: fonts.bodyMedium, color: colors.track }}>{p.name}</T>
              <LevelTag xp={p.xp} />
            </View>
            <T variant="soft">@{p.handle}</T>
            {p.place && <T variant="soft">{p.place}</T>}
          </Pressable>
        </Link>
        <SafetyLink person={p} />
      </View>
      {has(social.friends, p) ? (
        <T variant="soft">Já é amigo</T>
      ) : has(social.outgoing, p) ? (
        <T variant="soft">Pedido enviado</T>
      ) : (
        <Button kind="secondary" label={has(social.incoming, p) ? 'Aceitar pedido' : 'Adicionar'} disabled={busy} onPress={onAdd} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
