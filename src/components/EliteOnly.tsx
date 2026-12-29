import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';

import { useSocial } from '../lib/social';
import { useStore } from '../lib/store';
import { Screen, T } from './ui';

/** Uma tela só da Elite. Quem abre o endereço sem ser vê como entrar. */
export function eliteOnly(Content: ComponentType) {
  return function EliteOnly() {
    const { elite, social, failed } = useSocial();
    const { sync } = useStore();
    if (elite) return <Content />;
    // Em um aparelho novo, a resposta da nuvem ainda pode chegar.
    if (elite === null || (sync.code && !social && !failed && sync.status !== 'offline')) {
      return <Screen title="Elite"><T variant="soft" accessibilityLiveRegion="polite">Carregando</T></Screen>;
    }
    return <Redirect href="/elite" />;
  };
}
