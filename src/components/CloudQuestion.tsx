import { Link, router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { HAS_GOOGLE } from '../lib/google';
import { useSession } from '../lib/session';
import { useStore } from '../lib/store';
import { colors, fonts } from '../theme';
import { GoogleButton } from './GoogleButton';
import { Sheet } from './Sheet';
import { Button, T } from './ui';

const TABS = ['/', '/amigos', '/gravar', '/conquistas', '/perfil'];

/** Na primeira vez, e para quem já usava sem a nuvem: onde guardar as corridas. Durante a gravação, espera. */
export function CloudQuestion() {
  const { runs, cloud, chooseCloud } = useStore();
  const { rec, ready } = useSession();
  const pathname = usePathname();
  if (cloud !== 'ask' || !ready || rec.status !== 'idle' || !TABS.includes(pathname)) return null;
  const link = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.tap}><T style={styles.link}>{label}</T></Pressable>
  );
  return (
    // Fechar sem escolher deixaria as corridas sem cópia sem a pessoa saber.
    <Sheet label="Onde guardar suas corridas" onClose={() => undefined}>
      <T variant="title" accessibilityRole="header">Guarde suas corridas na nuvem</T>
      <T>
        Assim você não perde nada se trocar de celular ou desinstalar o app.
        {runs.length > 0 && ` Hoje, ${runs.length === 1 ? 'sua corrida está' : `suas ${runs.length} corridas estão`} só neste aparelho.`}
      </T>
      <T variant="soft">
        Vão para a nuvem suas corridas, trajetos e anotações. O trajeto pode mostrar onde você mora, e nenhuma outra pessoa o vê no app.{' '}
        <Link href="/privacidade" style={styles.link}>Privacidade e termos</Link>
      </T>
      <View style={{ gap: 12 }}>
        {HAS_GOOGLE && <GoogleButton label="Continuar com o Google" />}
        <Button kind={HAS_GOOGLE ? 'secondary' : 'primary'} label={HAS_GOOGLE ? 'Continuar sem o Google' : 'Continuar'} onPress={() => void chooseCloud(true)} />
        <T variant="soft">
          {HAS_GOOGLE
            ? 'Com o Google, você recupera tudo entrando de novo. Sem ele, precisa guardar o código que fica em Ajustes.'
            : 'Para recuperar tudo em outro celular, guarde o código que fica em Ajustes.'}
        </T>
      </View>
      <View>
        {link('Já tenho um código', () => router.push('/ajustes'))}
        {link('Guardar só neste aparelho', () => void chooseCloud(false))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  tap: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { color: colors.track, fontFamily: fonts.bodyBold },
});
