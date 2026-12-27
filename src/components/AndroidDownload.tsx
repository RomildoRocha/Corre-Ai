import { router } from 'expo-router';

import { APK_URL, siteDevice } from '../lib/android';
import { Button } from './ui';

/** Só aparece no site. No iPhone o arquivo não serve. */
export function AndroidDownload() {
  const device = siteDevice();
  if (device === null || device === 'iphone') return null;
  function open() {
    // No computador, a página explica como abrir no celular.
    if (device === 'android') window.location.assign(APK_URL);
    router.push('/baixar');
  }
  return <Button kind="secondary" label="Baixar para Android" onPress={open} />;
}
