import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type Svg from 'react-native-svg';

import { FORMATS, type Format, type Shape } from '../lib/card';
import { colors } from '../theme';
import { RunCard } from './RunCard';
import { Button, ErrorText, T } from './ui';

export type RunImageProps = {
  shapes: Shape[];
  format: Format;
  photo: string | null;
  /** Vai como legenda, nos aplicativos que aceitam. */
  text: string;
};

/** Fica em modules/compartilhar. */
const native = requireOptionalNativeModule<{
  shareImage(url: string, text: string): Promise<void>;
  saveImage(url: string, name: string): Promise<boolean>;
}>('CorreAiCompartilhar');

/** Prévia e botões de compartilhar e baixar, no aplicativo instalado. */
export function RunImage({ shapes, format, photo, text }: RunImageProps) {
  const svg = useRef<Svg>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const { width, height } = FORMATS[format];
  // Antes de a foto aparecer na prévia, a imagem sairia sem ela.
  const waiting = shapes.some((s) => s.kind === 'photo') && shown !== photo;

  // Uma foto que já está na memória aparece sem avisar.
  useEffect(() => {
    const timer = setTimeout(() => setShown(photo), 1500);
    return () => clearTimeout(timer);
  }, [photo]);

  async function use(task: (file: File) => Promise<string | null>) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const image = await new Promise<string>((resolve, reject) => {
        if (!svg.current) return reject(new Error('Cartão ainda não desenhado'));
        svg.current.toDataURL(resolve, { width, height });
      });
      const file = new File(Paths.cache, 'corre-ai.png');
      await file.write(image, { encoding: 'base64' });
      setMessage(await task(file));
    } catch (e) {
      console.warn('Imagem não criada', e);
      setError('Não foi possível criar a imagem. Tente de novo.');
    }
    setBusy(false);
  }

  const send = async (file: File) => {
    if (native) await native.shareImage(file.uri, text);
    else await shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: 'Compartilhar corrida' });
    return null;
  };
  const save = async (file: File) => {
    if (await native?.saveImage(file.uri, `corre-ai-${Date.now()}.png`)) return 'Imagem salva na galeria, no álbum Corre Aí.';
    // Em celulares mais antigos, a pessoa escolhe onde guardar.
    return send(file);
  };

  return (
    <>
      <View
        accessible accessibilityRole="image" accessibilityLabel="Prévia da imagem da corrida"
        style={[styles.preview, { width: format === 'story' ? '66%' : '100%', aspectRatio: width / height }]}>
        <RunCard ref={svg} shapes={shapes} format={format} photo={photo} onPhoto={() => setShown(photo)} />
      </View>
      <ErrorText>{error}</ErrorText>
      {message && <T accessibilityLiveRegion="polite">{message}</T>}
      <Button label="Compartilhar imagem" disabled={busy || waiting} onPress={() => void use(send)} />
      <Button kind="secondary" label="Baixar imagem" disabled={busy || waiting} onPress={() => void use(save)} />
    </>
  );
}

const styles = StyleSheet.create({
  // O cinza só aparece na prévia, atrás da imagem sem fundo.
  preview: { alignSelf: 'center', borderRadius: 8, overflow: 'hidden', backgroundColor: colors.trackSoft },
});
