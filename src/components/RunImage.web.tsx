import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';

import { FORMATS } from '../lib/card';
import { downloadImage, drawCard, shareImage } from '../lib/image.web';
import { colors } from '../theme';
import type { RunImageProps } from './RunImage';
import { Button, ErrorText, T } from './ui';

export function RunImage({ shapes, format, photo, text }: RunImageProps) {
  const [image, setImage] = useState<{ blob: Blob; url: string; shapes: RunImageProps['shapes'] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const { width, height } = FORMATS[format];

  // A imagem fica pronta antes do toque: o iPhone só abre a lista de aplicativos na hora do toque.
  useEffect(() => {
    let url: string | null = null;
    let current = true;
    drawCard(shapes, format, photo).then(
      (blob) => {
        if (!current) return;
        url = URL.createObjectURL(blob);
        setImage({ blob, url, shapes });
        setError(null);
      },
      () => { if (current) setError('Este navegador não conseguiu criar a imagem.'); },
    );
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [shapes, format, photo]);

  const ready = image !== null && image.shapes === shapes;
  function share() {
    if (!image) return;
    setMessage(null);
    shareImage(image.blob, text).then(
      (how) => { if (how === 'downloaded') setMessage('Imagem baixada e texto copiado. Agora é só colar onde quiser.'); },
      () => setError('Não foi possível compartilhar. Baixe a imagem e envie pela galeria.'),
    );
  }

  return (
    <>
      <View
        style={{
          alignSelf: 'center', width: format === 'story' ? '66%' : '100%', aspectRatio: width / height,
          borderRadius: 8, overflow: 'hidden', backgroundColor: colors.trackSoft,
        }}>
        {image && <Image source={{ uri: image.url }} accessibilityLabel="Prévia da imagem da corrida" style={{ width: '100%', height: '100%' }} />}
      </View>
      <ErrorText>{error}</ErrorText>
      {message && <T accessibilityLiveRegion="polite">{message}</T>}
      <Button label="Compartilhar imagem" disabled={!ready} onPress={share} />
      <Button kind="secondary" label="Baixar imagem" disabled={!ready} onPress={() => { if (image) downloadImage(image.blob); }} />
    </>
  );
}
