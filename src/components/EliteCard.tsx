import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ELITE_AT } from '../lib/elite';
import { useSocial } from '../lib/social';
import { colors, fonts } from '../theme';
import { T } from './ui';

/** Uma raia para cada convidado que já somou 1 km, até a linha de chegada. */
export function EliteLane({ ran }: { ran: number }) {
  return (
    <View aria-hidden style={styles.lane}>
      {Array.from({ length: ELITE_AT }, (_, i) => <View key={i} style={[styles.step, i < ran && { backgroundColor: colors.finish }]} />)}
      <View style={styles.finish} />
    </View>
  );
}

/** A entrada da Elite no Perfil. */
export function EliteCard() {
  const { social, elite } = useSocial();
  const ran = social?.invited.ran ?? 0;
  return (
    <Link href="/elite" asChild>
      <Pressable style={styles.card}>
        <T style={styles.name}>{elite ? 'Você é da Elite' : 'Entre na Elite'}</T>
        <T style={styles.text}>
          {elite ? 'Plano de treino, análises, retrospectiva e visual exclusivo.' : `Traga ${ELITE_AT} pessoas para correr pelo menos 1 km cada e libere plano de treino, análises, retrospectiva e troféus exclusivos.`}
        </T>
        {!elite && social?.profile && <EliteLane ran={ran} />}
        {!elite && social?.profile && <T style={styles.text}>{ran} de {ELITE_AT} convidados já somaram 1 km</T>}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8, padding: 18, borderRadius: 22, backgroundColor: colors.ink },
  name: { fontFamily: fonts.number, fontSize: 30, lineHeight: 34, color: colors.finish },
  text: { fontSize: 15, lineHeight: 21, color: colors.surface },
  lane: { flexDirection: 'row', gap: 4, height: 16, marginVertical: 4 },
  step: { flex: 1, backgroundColor: colors.trackDeep, transform: [{ skewX: '-18deg' }] },
  finish: { width: 7, backgroundColor: colors.surface },
});
