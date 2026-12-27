import { launchImageLibraryAsync } from 'expo-image-picker';

const MAX_SIDE = 1920;
/** Endereços já criados nesta visita, por corrida. */
const urls = new Map<string, string>();

/** As fotos ficam só neste navegador. São grandes demais para o localStorage. */
function withStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('corre-ai', 1);
    open.onupgradeneeded = () => { open.result.createObjectStore('capas'); };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('capas', mode);
      const request = work(transaction.objectStore('capas'));
      transaction.oncomplete = () => { db.close(); resolve(request.result); };
      transaction.onerror = transaction.onabort = () => { db.close(); reject(transaction.error); };
    };
  });
}

function forget(id: string): void {
  const url = urls.get(id);
  if (url) URL.revokeObjectURL(url);
  urls.delete(id);
}

function remember(id: string, image: Blob): string {
  forget(id);
  const url = URL.createObjectURL(image);
  urls.set(id, url);
  return url;
}

export async function loadCover(id: string): Promise<string | null> {
  const known = urls.get(id);
  if (known) return known;
  const image = (await withStore('readonly', (store) => store.get(id))) as Blob | undefined;
  return image ? (urls.get(id) ?? remember(id, image)) : null;
}

/** Null se a pessoa fechar o seletor sem escolher. */
export async function pickCover(id: string): Promise<string | null> {
  const picked = await launchImageLibraryAsync({ mediaTypes: ['images'] });
  if (picked.canceled) return null;
  const { file, uri } = picked.assets[0];
  const source = await createImageBitmap(file ?? (await (await fetch(uri)).blob()));
  const scale = Math.min(1, MAX_SIDE / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);
  // Refazer a imagem também tira dela o local onde foi feita.
  canvas.getContext('2d')?.drawImage(source, 0, 0, canvas.width, canvas.height);
  source.close();
  const image = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Foto não lida'))), 'image/jpeg', 0.85));
  await withStore('readwrite', (store) => store.put(image, id));
  return remember(id, image);
}

export async function removeCovers(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await withStore('readwrite', (store) => ids.map((id) => store.delete(id))[0]);
  ids.forEach(forget);
}
