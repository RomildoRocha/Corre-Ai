import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytes } from 'expo-crypto';
import { Linking, Platform } from 'react-native';

import { api } from './api';
import { GOOGLE_CLIENT_ID, googleUrl } from './google-login';
import { clearGoogleTry, loadGoogleTry, loadSyncCode, saveGoogleTry } from './storage';

export const HAS_GOOGLE = GOOGLE_CLIENT_ID !== '';

/** Abre a página do Google. A resposta volta pela tela /entrar, mesmo que o app tenha sido fechado no meio. */
export async function openGoogle(): Promise<void> {
  const verifier = Array.from(getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
  await saveGoogleTry(verifier);
  const url = googleUrl(await digestStringAsync(CryptoDigestAlgorithm.SHA256, verifier), Platform.OS === 'web' ? 'web' : 'app');
  if (Platform.OS === 'web') window.location.assign(url);
  else await Linking.openURL(url);
}

/** Troca a resposta do Google pelo código da conta; null se este aparelho já está nela. */
export async function enterWithGoogle(token: string, join: boolean): Promise<string | null> {
  const current = await loadSyncCode();
  const verifier = await loadGoogleTry();
  const { code } = (await api(current, 'POST', '/google/entrar', { token, verifier, join })) as { code: string | null };
  await clearGoogleTry();
  return code;
}

export const leaveGoogle = (code: string) => api(code, 'DELETE', '/google/entrar');
