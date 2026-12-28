import { useState } from 'react';
import { Platform, StyleSheet, Switch, View } from 'react-native';

import { shareNow } from '../lib/session';
import { useAction, useSocial } from '../lib/social';
import { saveShareRuns } from '../lib/storage';
import { colors, fonts } from '../theme';
import { Sheet } from './Sheet';
import { Button, ErrorText, T } from './ui';

/** No navegador, a bolinha ligada tem uma cor própria, que os tipos do React Native não conhecem. */
const WEB_THUMB = Platform.OS === 'web' ? { activeThumbColor: colors.surface } : {};

function useShareRuns() {
  const action = useAction();
  const set = (share: boolean) => {
    // Desligar vale na hora neste aparelho, mesmo sem internet.
    if (!share) void saveShareRuns(false).catch(() => undefined);
    void action.run({ action: 'shareRuns', share }, () => {
      void saveShareRuns(share).then(() => shareNow(), () => undefined);
    });
  };
  return { ...action, set };
}

export function ShareRunsSetting() {
  const { social } = useSocial();
  const { busy, error, set } = useShareRuns();
  if (!social?.profile) return null;
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: fonts.bodyMedium }}>Aparecer para os amigos</T>
          <T variant="soft">Eles veem que você está correndo e suas corridas recentes, nunca onde.</T>
        </View>
        <Switch
          {...WEB_THUMB}
          accessibilityLabel="Aparecer para os amigos" value={social.shareRuns === true} disabled={busy} onValueChange={set}
          trackColor={{ false: colors.trackSoft, true: colors.track }} thumbColor={colors.surface}
        />
      </View>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

/** Feita uma vez só, a quem já tem um amigo. */
export function ShareRunsQuestion() {
  const { social } = useSocial();
  const { busy, error, set } = useShareRuns();
  const [closed, setClosed] = useState(false);
  if (closed || !social?.profile || social.shareRuns !== null || social.friends.length === 0) return null;
  return (
    <Sheet label="Quer que seus amigos vejam quando você corre?" onClose={() => setClosed(true)}>
      <T variant="title" style={{ fontSize: 32, lineHeight: 36 }}>Quer que seus amigos vejam quando você corre?</T>
      <T>Eles veem que você está correndo e há quanto tempo. No fim, veem a distância, o tempo e o ritmo. As corridas dos últimos 14 dias também aparecem.</T>
      <T style={{ fontFamily: fonts.bodyBold }}>Nunca mostramos onde você está nem o seu trajeto.</T>
      <T>Você pode mudar isso antes de cada corrida.</T>
      <ErrorText>{error}</ErrorText>
      <View style={{ gap: 12 }}>
        <Button label="Mostrar aos amigos" disabled={busy} onPress={() => set(true)} />
        <Button kind="secondary" label="Agora não" disabled={busy} onPress={() => { setClosed(true); set(false); }} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 16 } });
