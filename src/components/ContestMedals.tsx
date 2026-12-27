import { useSocial } from '../lib/social';
import { medalsFrom } from '../lib/medals';
import { fonts } from '../theme';
import { T } from './ui';

export function ContestMedals({ id }: { id: string }) {
  const { social } = useSocial();
  const won = medalsFrom(social?.results ?? [], id);
  if (won.length === 0) return null;
  return (
    <T>
      {won.length === 1 ? 'Medalha desta competição' : 'Medalhas desta competição'}:{' '}
      <T style={{ fontFamily: fonts.bodyBold }}>{won.join(', ')}</T>
    </T>
  );
}
