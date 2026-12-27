import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { stopBackgroundGps } from '../lib/gps';
import { SocialProvider } from '../lib/social';
import { StoreProvider } from '../lib/store';
import { colors } from '../theme';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, BarlowCondensed_600SemiBold,
  });
  const [failed, setFailed] = useState(false);
  // Se o app fechou no meio de uma corrida, ela volta pausada: o GPS não pode seguir ligado.
  useEffect(() => { void stopBackgroundGps(); }, []);
  const onError = useCallback(() => setFailed(true), []);

  if (failed) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 32, backgroundColor: colors.background }}>
        <Text style={{ fontSize: 17, color: colors.ink }}>
          Não foi possível ler suas corridas neste aparelho. Feche e abra o app de novo. Se você usa uma janela anônima, abra em uma janela normal.
        </Text>
      </View>
    );
  }
  if (!fontsLoaded && !fontError) return null;
  return (
    <StoreProvider onError={onError}>
      <StatusBar style="dark" />
      <SocialProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
      </SocialProvider>
    </StoreProvider>
  );
}
