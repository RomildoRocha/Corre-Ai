import { Link, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { HAS_GOOGLE } from '../lib/google';
import { loadCloudSeen, saveCloudSeen } from '../lib/storage';
import { useStore } from '../lib/store';
import { colors, fonts } from '../theme';
import { GoogleButton } from './GoogleButton';
import { Button, T } from './ui';

/** A nuvem já vem ligada: este cartão conta isso antes da primeira corrida e mostra como recuperar tudo ou recusar. */
export function CloudCard() {
  const { sync, cloud, chooseCloud } = useStore();
  const [seen, setSeen] = useState(true);
  useEffect(() => { loadCloudSeen().then(setSeen, () => undefined); }, []);
  // Quem já entrou com o Google não precisa mais deste cartão, nem ao abrir o app sem internet.
  useEffect(() => { if (sync.google) saveCloudSeen().catch(() => undefined); }, [sync.google]);
  // O resultado do último envio. Enquanto um novo está em andamento, o cartão não pisca.
  const [reached, setReached] = useState<boolean | null>(null);
  const now = sync.status === 'ok' ? true : sync.status === 'offline' ? false : reached;
  if (now !== reached) setReached(now);
  // Só a nuvem sabe se a conta já abre com o Google, e sem internet não dá para entrar: até ela responder, não oferece.
  const waiting = sync.code || sync.status !== 'idle' ? now !== true : false;
  if (seen || cloud !== 'cloud' || sync.google || waiting) return null;
  const close = () => { setSeen(true); saveCloudSeen().catch(() => undefined); };
  const link = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.tap}><T style={styles.link}>{label}</T></Pressable>
  );
  return (
    <View style={styles.card}>
      <View style={{ gap: 6 }}>
        <T variant="heading">Suas corridas são guardadas na nuvem</T>
        <T>
          {HAS_GOOGLE
            ? 'O envio é automático. Entre com o Google para recuperar tudo se trocar de celular ou desinstalar o app.'
            : 'O envio é automático. Para recuperar tudo em outro celular, guarde o código que fica em Ajustes.'}
        </T>
        <T variant="soft">
          Vão as corridas, os trajetos e as anotações. O trajeto pode mostrar onde você mora, e nenhuma outra pessoa o vê no app.{' '}
          <Link href="/privacidade" style={styles.link}>Privacidade e termos</Link>
        </T>
      </View>
      {HAS_GOOGLE && <GoogleButton />}
      <Button kind={HAS_GOOGLE ? 'secondary' : 'primary'} label={HAS_GOOGLE ? 'Continuar sem o Google' : 'Entendi'} onPress={close} />
      {!sync.code && (
        <View>
          {link('Já tenho um código', () => router.push('/ajustes'))}
          {link('Guardar só neste aparelho', () => { close(); void chooseCloud(false); })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14, padding: 16, borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.trackEmpty },
  tap: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { color: colors.track, fontFamily: fonts.bodyBold },
});
