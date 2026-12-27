import { Share } from 'react-native';

export const SITE = 'https://corre-ai-gdvc.netlify.app';
export const siteUrl = () => SITE;

export async function shareText(text: string): Promise<'shared' | 'copied'> {
  await Share.share({ message: text });
  return 'shared';
}
