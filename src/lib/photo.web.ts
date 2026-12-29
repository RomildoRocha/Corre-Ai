import { launchImageLibraryAsync } from 'expo-image-picker';

const SIDE = 400;

/** A foto de perfil em JPEG quadrado e pequeno, em base64. Null se a pessoa fechar o seletor sem escolher. */
export async function pickPhoto(): Promise<string | null> {
  const picked = await launchImageLibraryAsync({ mediaTypes: ['images'] });
  if (picked.canceled) return null;
  const { file, uri } = picked.assets[0];
  const source = await createImageBitmap(file ?? (await (await fetch(uri)).blob()));
  const side = Math.min(source.width, source.height);
  const canvas = document.createElement('canvas');
  canvas.width = SIDE;
  canvas.height = SIDE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Foto não lida');
  // O JPEG não tem transparência: sem isto, um PNG recortado ficaria com o fundo preto.
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, SIDE, SIDE);
  context.drawImage(source, (source.width - side) / 2, (source.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
  source.close();
  return canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
}
