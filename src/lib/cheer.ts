// A torcida e a vibração da comemoração.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { requireOptionalNativeModule } from 'expo';
import { Platform, Vibration } from 'react-native';

import type { Size } from './celebrate';

// Gravações livres (CC0) do Freesound: torcidas de AlaskaRobotics. O prêmio chega nos tempos de components/Celebration.tsx.
const SOUNDS: Record<Size, number> = {
  comum: require('../../assets/sons/comum.mp3'),
  grande: require('../../assets/sons/grande.mp3'),
  maxima: require('../../assets/sons/maxima.mp3'),
};
const BUZZ: Record<Size, number[]> = { comum: [0, 90], grande: [0, 60, 70, 180], maxima: [0, 60, 70, 60, 70, 400] };

/** Fica em modules/compartilhar. */
const native = requireOptionalNativeModule<{ ringer(): 'normal' | 'vibrate' | 'silent' }>('CorreAiCompartilhar');
const ringer = () => native?.ringer?.() ?? 'normal';

let player: AudioPlayer | null = null;

export function hush(): void {
  try {
    player?.remove();
  } catch {
    // Já tinha terminado.
  }
  player = null;
}

/** Deixa o som pronto. Resolve mesmo sem som: a comemoração nunca espera mais que um instante. */
export async function prepare(size: Size, sound: boolean): Promise<void> {
  hush();
  if (!sound || ringer() !== 'normal') return;
  try {
    // Quem corre com música continua ouvindo, só mais baixo.
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'duckOthers', shouldPlayInBackground: false });
    const next = createAudioPlayer(SOUNDS[size]);
    player = next;
    for (let i = 0; i < 10 && !next.isLoaded; i++) await new Promise((r) => setTimeout(r, 50));
  } catch (e) {
    console.warn('Som indisponível', e);
    hush();
  }
}

export function cheer(): void {
  try {
    void Promise.resolve(player?.play()).catch(() => undefined);
  } catch {
    hush();
  }
}

export function buzz(size: Size): void {
  if (ringer() === 'silent') return;
  try {
    Vibration.vibrate(Platform.OS === 'ios' ? undefined : BUZZ[size]);
  } catch {
    // Aparelho sem vibração.
  }
}
