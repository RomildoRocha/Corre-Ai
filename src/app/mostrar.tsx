import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import { RunImage } from '../components/RunImage';
import { Choices, Screen, T } from '../components/ui';
import { buildPrizeCard, type Format } from '../lib/card';
import { prizeOf, type PrizeKind } from '../lib/celebrate';
import { siteUrl } from '../lib/share';

/** Imagem de uma conquista que não vem de uma corrida: medalha, nível ou convidados. */
export default function ShowPrize() {
  const { tipo, id, patamar } = useLocalSearchParams<{ tipo: PrizeKind; id?: string; patamar: string }>();
  const [format, setFormat] = useState<Format>('feed');
  const prize = useMemo(() => prizeOf(tipo, id ?? '', Number(patamar)), [tipo, id, patamar]);
  const shapes = useMemo(() => (prize ? buildPrizeCard(prize, format) : []), [prize, format]);
  if (!prize) return <Redirect href="/conquistas" />;
  return (
    <Screen title="Compartilhar conquista">
      <T variant="title" accessibilityRole="header">Compartilhar conquista</T>
      <RunImage shapes={shapes} format={format} photo={null} text={`Nova conquista no Corre Aí: ${prize.name}. ${siteUrl()}`} />
      <Choices label="Formato" options={[{ value: 'feed', label: 'Feed' }, { value: 'story', label: 'Story e status' }]} value={format} onChange={setFormat} />
    </Screen>
  );
}
