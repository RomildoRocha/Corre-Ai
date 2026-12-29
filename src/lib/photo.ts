import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

const SIDE = 400;

/** A foto de perfil em JPEG quadrado e pequeno, em base64. Null se a pessoa fechar a galeria sem escolher. */
export async function pickPhoto(): Promise<string | null> {
  const picked = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1] });
  if (picked.canceled) return null;
  // Lê o tamanho depois de girar a foto como ela aparece.
  const whole = await ImageManipulator.manipulate(picked.assets[0].uri).renderAsync();
  const side = Math.min(whole.width, whole.height);
  const image = await ImageManipulator.manipulate(whole)
    .crop({ originX: Math.floor((whole.width - side) / 2), originY: Math.floor((whole.height - side) / 2), width: side, height: side })
    .resize({ width: SIDE, height: SIDE })
    .renderAsync();
  // Refazer a imagem também tira dela o local onde foi feita.
  const { base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  if (!base64) throw new Error('Foto não lida');
  return base64.replace(/\s/g, '');
}
