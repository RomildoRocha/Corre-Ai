import { Platform } from 'react-native';

/** Vai junto na publicação do site, fora do git. Veja o README. */
export const APK_URL = '/corre-ai.apk';

/** Abre o convite no aplicativo instalado; sem ele, o Chrome vai para a página de baixar. */
export const openInApp = (handle: string, code: string) => window.location.assign(
  `intent://convite/${handle}?c=${code}#Intent;scheme=corridas;package=app.correai.corridas;S.browser_fallback_url=${encodeURIComponent(`${window.location.origin}/baixar`)};end`,
);

/** Onde o site está aberto. No próprio aplicativo não há o que baixar. */
export function siteDevice(): 'android' | 'iphone' | 'computer' | null {
  if (Platform.OS !== 'web') return null;
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  // O iPad se apresenta como Mac, mas tem tela de toque.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
  return 'computer';
}
