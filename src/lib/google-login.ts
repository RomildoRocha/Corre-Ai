import { SITE } from './site';

/** Público por natureza: aparece no endereço da página de login. Vazio, o app não oferece o Google. */
export const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID
  || '503457413202-redobpjfgpug7bmu9gtb06a4h84taft4.apps.googleusercontent.com';

/** O esquema que abre o aplicativo instalado, como em app.json. */
export const APP_SCHEME = 'corridas';

/**
 * Pede só o número que identifica a pessoa neste app, sem e-mail nem nome.
 * `nonce` é o resumo de um segredo que não sai do aparelho: sem o segredo, a resposta do Google não serve para nada.
 */
export function googleUrl(nonce: string, state: 'app' | 'web'): string {
  const params = {
    client_id: GOOGLE_CLIENT_ID, redirect_uri: `${SITE}/api/google`, response_type: 'id_token', response_mode: 'form_post',
    scope: 'openid', prompt: 'select_account', nonce, state,
  };
  return `https://accounts.google.com/o/oauth2/v2/auth?${Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}
