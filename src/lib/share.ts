import { Share } from 'react-native';

import type { Run, TrackPoint } from './types';

export const SITE = 'https://corre-ai-gdvc.netlify.app';
export const siteUrl = () => SITE;

export async function shareText(text: string): Promise<'shared' | 'copied'> {
  await Share.share({ message: text });
  return 'shared';
}

// A imagem é desenhada pelo navegador; por enquanto só existe na versão web.
export const canMakeImage = false;
export const drawRun = async (_run: Run, _segments: TrackPoint[][] | null): Promise<Blob> => {
  throw new Error('Só na versão web');
};
export const shareImage = async (_image: Blob): Promise<void> => undefined;
export const downloadImage = (_image: Blob): void => undefined;
