import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import type Svg from 'react-native-svg';

import type { Run, TrackPoint } from '../lib/types';
import { CARD, RunCard } from './RunCard';
import { Button, ErrorText } from './ui';

export type RunImageProps = { run: Run; segments: TrackPoint[][] | null };

/** Prévia e botão de compartilhar, no aplicativo instalado. */
export function RunImage({ run, segments }: RunImageProps) {
  const svg = useRef<Svg>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function share() {
    setBusy(true);
    setError(null);
    try {
      const image = await new Promise<string>((resolve, reject) => {
        if (!svg.current) return reject(new Error('Cartão ainda não desenhado'));
        svg.current.toDataURL(resolve, CARD);
      });
      const file = new File(Paths.cache, 'corre-ai.png');
      await file.write(image, { encoding: 'base64' });
      await shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: 'Compartilhar corrida' });
    } catch (e) {
      console.warn('Imagem não compartilhada', e);
      setError('Não foi possível compartilhar a imagem. Tente de novo.');
    }
    setBusy(false);
  }

  return (
    <>
      <View
        accessible accessibilityRole="image" accessibilityLabel="Prévia da imagem da corrida"
        style={{ width: '100%', aspectRatio: CARD.width / CARD.height, borderRadius: 8, overflow: 'hidden' }}>
        <RunCard ref={svg} run={run} segments={segments} />
      </View>
      <ErrorText>{error}</ErrorText>
      <Button label="Compartilhar imagem" disabled={busy} onPress={() => void share()} />
    </>
  );
}
