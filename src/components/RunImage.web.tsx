import { useEffect, useState } from 'react';
import { Image } from 'react-native';

import { downloadImage, drawRun, shareImage } from '../lib/image.web';
import type { RunImageProps } from './RunImage';
import { Button, ErrorText } from './ui';

export function RunImage({ run, segments }: RunImageProps) {
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A imagem fica pronta antes do toque: o iPhone só abre a lista de aplicativos na hora do toque.
  useEffect(() => {
    let url: string | null = null;
    let current = true;
    drawRun(run, segments).then(
      (blob) => {
        if (!current) return;
        url = URL.createObjectURL(blob);
        setImage({ blob, url });
      },
      () => { if (current) setError('Este navegador não conseguiu criar a imagem.'); },
    );
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [run, segments]);

  return (
    <>
      {image && (
        <Image
          source={{ uri: image.url }} accessibilityLabel="Prévia da imagem da corrida"
          style={{ width: '100%', aspectRatio: 1080 / 1350, borderRadius: 8 }}
        />
      )}
      <ErrorText>{error}</ErrorText>
      <Button
        label="Compartilhar imagem" disabled={!image}
        onPress={() => { if (image) shareImage(image.blob).catch(() => setError('Não foi possível compartilhar. Baixe a imagem e envie pela galeria.')); }}
      />
      <Button kind="secondary" label="Baixar imagem" disabled={!image} onPress={() => { if (image) downloadImage(image.blob); }} />
    </>
  );
}
