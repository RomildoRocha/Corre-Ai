import { Share } from 'react-native';

export const SITE = 'https://corre-ai-gdvc.netlify.app';
export const siteUrl = () => SITE;

/** O código faz a amizade valer na hora, sem pedido. */
export const inviteUrl = (handle: string, code: string) => `${SITE}/convite/${handle}?c=${code}`;

export async function shareText(text: string): Promise<'shared' | 'copied'> {
  await Share.share({ message: text });
  return 'shared';
}
