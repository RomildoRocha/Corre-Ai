import { Platform } from 'react-native';

/** Vai junto na publicação do site, fora do git. Veja o README. */
export const APK_URL = '/corre-ai.apk';

/** Onde o site está aberto. No próprio aplicativo não há o que baixar. */
export function siteDevice(): 'android' | 'iphone' | 'computer' | null {
  if (Platform.OS !== 'web') return null;
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  // O iPad se apresenta como Mac, mas tem tela de toque.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
  return 'computer';
}
