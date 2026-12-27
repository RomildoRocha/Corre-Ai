import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { useSocial } from '../lib/social';
import { useStore } from '../lib/store';
import { Screen, T } from './ui';

/** Para telas abertas direto por uma notificação: espera carregar antes de decidir que o item não existe. */
export function NeedsSocial() {
  const { sync } = useStore();
  const { social, failed } = useSocial();
  const missing = Boolean(social) || failed || !sync.code || sync.status === 'offline';
  // Volta para a tela Amigos que já está aberta, em vez de empilhar outra.
  useFocusEffect(useCallback(() => { if (missing) router.dismissTo('/amigos'); }, [missing]));
  return (
    <Screen title="Carregando">
      <T variant="soft" accessibilityLiveRegion="polite">{missing ? 'Voltando para Amigos' : 'Carregando'}</T>
    </Screen>
  );
}
