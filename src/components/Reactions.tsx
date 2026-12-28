import { Pressable, StyleSheet, View } from 'react-native';

import { REACTIONS, type FeedRun } from '../lib/compete';
import { useAction, useSocial } from '../lib/social';
import { colors, fonts } from '../theme';
import { ErrorText, T } from './ui';

/** Na corrida de um amigo: um toque reage, outro toque no mesmo tira. */
export function ReactionButtons({ run: r }: { run: FeedRun }) {
  const { run, busy, error } = useAction();
  return (
    <View style={styles.space}>
      <View style={styles.line}>
        {REACTIONS.map(({ kind, emoji, label }) => {
          const mine = r.myReaction === kind;
          const count = r.reactions[kind] ?? 0;
          return (
            <Pressable
              key={kind} accessibilityRole="button" accessibilityState={{ selected: mine }} aria-pressed={mine} disabled={busy}
              accessibilityLabel={`${label}, na corrida de ${r.person.name}${count > 0 ? `, ${count}` : ''}`}
              onPress={() => void run({ action: 'react', handle: r.person.handle, run: r.run, kind: mine ? null : kind })}
              style={({ pressed }) => [styles.button, mine && styles.mine, pressed && { opacity: 0.6 }]}>
              <T style={styles.emoji}>{emoji}</T>
              {count > 0 && <T style={{ fontFamily: fonts.bodyBold }}>{count}</T>}
            </Pressable>
          );
        })}
      </View>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

/** Na minha corrida: quem reagiu, e com o quê. */
export function MyReactions({ id }: { id: string }) {
  const { social } = useSocial();
  const mine = social?.reactions.filter((r) => r.run === id) ?? [];
  if (mine.length === 0) return null;
  return (
    <View style={{ gap: 4 }}>
      <T variant="heading">Reações dos amigos</T>
      {REACTIONS.map(({ kind, emoji, label }) => {
        const names = mine.filter((r) => r.kind === kind).map((r) => r.name);
        return names.length > 0 && <T key={kind} accessibilityLabel={`${label}: ${names.join(', ')}`}>{emoji} {names.join(', ')}</T>;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  space: { paddingLeft: 62, paddingBottom: 12, gap: 6 },
  line: { flexDirection: 'row', gap: 8 },
  button: {
    minWidth: 48, minHeight: 44, borderRadius: 22, paddingHorizontal: 12, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.trackEmpty, backgroundColor: colors.surface,
  },
  mine: { borderColor: colors.track, backgroundColor: colors.trackEmpty },
  // Sem a fonte do app, que não tem estes desenhos.
  emoji: { fontFamily: undefined, fontSize: 19, lineHeight: 26 },
});
