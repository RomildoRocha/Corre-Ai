import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

/** As fotos ficam só neste aparelho: { id da corrida: nome do arquivo }. */
const COVERS = 'corridas:covers';
const folder = () => new Directory(Paths.document, 'capas');
const names = async (): Promise<Record<string, string>> => JSON.parse((await AsyncStorage.getItem(COVERS)) ?? '{}');

function discard(name: string | undefined): void {
  const file = name === undefined ? null : new File(folder(), name);
  if (file?.exists) file.delete();
}

export async function loadCover(id: string): Promise<string | null> {
  const name = (await names())[id];
  const file = name === undefined ? null : new File(folder(), name);
  return file?.exists ? file.uri : null;
}

/** Null se a pessoa fechar a galeria sem escolher. */
export async function pickCover(id: string): Promise<string | null> {
  const picked = await launchImageLibraryAsync({ mediaTypes: ['images'] });
  if (picked.canceled) return null;
  // Refazer a imagem também tira dela o local onde foi feita.
  const image = await ImageManipulator.manipulate(picked.assets[0].uri, { maxWidth: 1920, maxHeight: 1920 }).renderAsync();
  const { uri } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  const directory = folder();
  if (!directory.exists) directory.create({ intermediates: true });
  // Um nome novo a cada foto, para a anterior não continuar aparecendo da memória.
  const name = `${Date.now()}.jpg`;
  const file = new File(directory, name);
  await new File(uri).move(file);
  const all = await names();
  await AsyncStorage.setItem(COVERS, JSON.stringify({ ...all, [id]: name }));
  discard(all[id]);
  return file.uri;
}

export async function removeCovers(ids: string[]): Promise<void> {
  const all = await names();
  const gone = ids.filter((id) => id in all);
  if (gone.length === 0) return;
  await AsyncStorage.setItem(COVERS, JSON.stringify(Object.fromEntries(Object.entries(all).filter(([id]) => !gone.includes(id)))));
  for (const id of gone) discard(all[id]);
}
