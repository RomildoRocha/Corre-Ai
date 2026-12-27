import { Platform } from 'react-native';

/** Sempre a última versão publicada no GitHub. */
export const APK_URL = 'https://github.com/RomildoRocha/Corre-Ai/releases/latest/download/corre-ai.apk';

/** Onde o site está aberto. No próprio aplicativo não há o que baixar. */
export function siteDevice(): 'android' | 'iphone' | 'computer' | null {
  if (Platform.OS !== 'web') return null;
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  // O iPad se apresenta como Mac, mas tem tela de toque.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
  return 'computer';
}
