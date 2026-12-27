import { Redirect } from 'expo-router';

import { useSocial } from '../lib/social';
import { useStore } from '../lib/store';
import { Screen, T } from './ui';

/** Para telas abertas direto por uma notificação: espera carregar antes de decidir que o item não existe. */
export function NeedsSocial() {
  const { sync } = useStore();
  const { social, failed } = useSocial();
  if (social || failed || !sync.code || sync.status === 'offline') return <Redirect href="/amigos" />;
  return (
    <Screen title="Carregando">
      <T variant="soft" accessibilityLiveRegion="polite">Carregando</T>
    </Screen>
  );
}
