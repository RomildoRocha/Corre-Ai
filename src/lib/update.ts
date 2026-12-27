import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { APK_URL } from './android';
import { siteUrl } from './share';
import { isNewer } from './version';

export const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0';
export const updateUrl = () => siteUrl() + APK_URL;

/** Fora da Play Store o aplicativo não se atualiza sozinho. O site se atualiza, então lá não há o que avisar. */
export async function hasUpdate(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    const res = await fetch(`${siteUrl()}/versao.json`, { cache: 'no-store' });
    const { android } = (await res.json()) as { android?: unknown };
    return isNewer(android, APP_VERSION);
  } catch {
    return false;
  }
}
