import { useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';

import { useSession } from '../lib/session';
import { useStore } from '../lib/store';
import { hasUpdate, updateUrl } from '../lib/update';
import { colors, fonts } from '../theme';
import { Button, ErrorText, T } from './ui';

export function UpdateNotice() {
  const { rec } = useSession();
  const { runs, sync } = useStore();
  const onlyHere = runs.length > 0 && sync.status !== 'ok' && sync.status !== 'syncing';
  const [available, setAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const check = () => { void hasUpdate().then(setAvailable); };
    check();
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') check(); });
    return () => appState.remove();
  }, []);

  // Instalar fecha o aplicativo: durante uma corrida, melhor nem oferecer.
  if (!available || rec.status !== 'idle') return null;
  return (
    <View style={styles.card}>
      <View>
        <T variant="heading">Tem versão nova do Corre Aí</T>
        <T variant="soft">Baixe, abra o arquivo e toque em Atualizar. Suas corridas continuam aqui.</T>
        {onlyHere && <T style={{ fontFamily: fonts.bodyBold }}>Não desinstale o app atual: ainda há corridas sem cópia na nuvem.</T>}
      </View>
      <ErrorText>{error}</ErrorText>
      <Button
        label="Baixar atualização"
        onPress={() => { Linking.openURL(updateUrl()).catch(() => setError(`Não foi possível abrir. Entre em ${updateUrl()}`)); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 16, borderRadius: 8, backgroundColor: colors.finishSoft },
});
