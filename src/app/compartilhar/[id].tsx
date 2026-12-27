import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';

import { Button, Choices, ErrorText, Screen, T } from '../../components/ui';
import { canMakeImage, downloadImage, drawRun, shareImage } from '../../lib/share';
import { loadTrack } from '../../lib/storage';
import { useStore } from '../../lib/store';
import type { Track } from '../../lib/types';

export default function ShareRun() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { runs } = useStore();
  const run = runs.find((r) => r.id === id);
  const [track, setTrack] = useState<Track | null>(null);
  const [route, setRoute] = useState<'nao' | 'sim'>('nao');
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    loadTrack(id).then((t) => { if (current) setTrack(t); }, () => undefined);
    return () => { current = false; };
  }, [id]);

  // A imagem fica pronta antes do toque: o iPhone só abre a lista de aplicativos na hora do toque.
  useEffect(() => {
    if (!run || !canMakeImage) return;
    let url: string | null = null;
    let current = true;
    drawRun(run, route === 'sim' && track ? track.segments : null).then(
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
  }, [run, route, track]);

  if (!run || !canMakeImage) return <Redirect href="/" />;
  const hasRoute = track !== null && track.segments.length > 0;

  return (
    <Screen title="Compartilhar corrida">
      <T variant="title" accessibilityRole="header">Compartilhar corrida</T>
      {image && (
        <Image
          source={{ uri: image.url }} accessibilityLabel="Prévia da imagem da corrida"
          style={{ width: '100%', aspectRatio: 1080 / 1350, borderRadius: 8 }}
        />
      )}
      {hasRoute && (
        <View style={{ gap: 8 }}>
          <Choices
            label="Mostrar o desenho do trajeto?" options={[{ value: 'nao', label: 'Não' }, { value: 'sim', label: 'Sim' }]}
            value={route} onChange={setRoute}
          />
          <T variant="soft">O desenho não tem mapa nem nome de rua, mas quem conhece a região pode reconhecer onde você corre.</T>
        </View>
      )}
      <ErrorText>{error}</ErrorText>
      <Button
        label="Compartilhar imagem" disabled={!image}
        onPress={() => { if (image) shareImage(image.blob).catch(() => setError('Não foi possível compartilhar. Baixe a imagem e envie pela galeria.')); }}
      />
      <Button kind="secondary" label="Baixar imagem" disabled={!image} onPress={() => { if (image) downloadImage(image.blob); }} />
    </Screen>
  );
}
