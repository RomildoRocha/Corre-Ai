import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/** No celular, a pessoa escolhe onde guardar: Drive, WhatsApp, Arquivos. */
export async function saveText(name: string, text: string): Promise<void> {
  const file = new File(Paths.cache, name);
  await file.write(text);
  await shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Guardar backup' });
}

/** Devolve null se a pessoa fechar o seletor sem escolher. */
export async function pickText(): Promise<string | null> {
  // Alguns aplicativos guardam o arquivo sem dizer que é JSON.
  const result = await getDocumentAsync({ type: '*/*' });
  return result.canceled ? null : new File(result.assets[0].uri).text();
}
