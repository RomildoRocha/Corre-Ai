import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import { NeedsSocial } from '../../components/NeedsSocial';
import { RunImage } from '../../components/RunImage';
import { Choices, Screen, T } from '../../components/ui';
import { buildTableCard, type Format } from '../../lib/card';
import { SERIES_NAMES, type Series } from '../../lib/league';
import { siteUrl } from '../../lib/share';
import { useSocial } from '../../lib/social';

/** A tabela final da última temporada, em uma imagem. */
export default function LeagueImage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { social } = useSocial();
  const [format, setFormat] = useState<Format>('feed');
  const l = social?.leagues.find((x) => x.id === id);
  const last = l?.last;
  const name = l?.name ?? '';
  const mine = last?.rows.find((r) => r.me)?.series ?? 0;
  const [picked, setSeries] = useState<Series | null>(null);
  const series = picked ?? mine;
  const shapes = useMemo(() => (last ? buildTableCard({
    title: name, detail: `Temporada ${last.cycle}${series ? `, ${SERIES_NAMES[series]}` : ''}. Tabela final`, format,
    // Fora do app, o meu nome também precisa aparecer.
    rows: last.rows.filter((r) => r.series === series).map((r) => ({ place: r.place, name: r.person?.name ?? 'Não participa mais', points: r.points, distanceM: r.distanceM, elite: r.person?.elite === true })),
  }) : []), [last, name, series, format]);
  if (!last) return <NeedsSocial />;
  return (
    <Screen title="Compartilhar a tabela">
      <T variant="title" accessibilityRole="header">Compartilhar a tabela</T>
      <RunImage shapes={shapes} format={format} photo={null} text={`A tabela da liga ${name} no Corre Aí. ${siteUrl()}`} />
      {mine !== 0 && <Choices label="Série" options={([1, 2] as Series[]).map((value) => ({ value, label: SERIES_NAMES[value] }))} value={series} onChange={setSeries} />}
      <Choices label="Formato" options={[{ value: 'feed', label: 'Feed' }, { value: 'story', label: 'Story e status' }]} value={format} onChange={setFormat} />
      <T variant="soft">A imagem mostra o nome de todos que estão na tabela.</T>
    </Screen>
  );
}
