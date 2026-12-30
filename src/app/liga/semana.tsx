import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { inTable, WeekContests } from '../../components/League';
import { NeedsSocial } from '../../components/NeedsSocial';
import { Choices, Screen, T } from '../../components/ui';
import { LEAGUE_WEEKS, leagueWeek, SERIES_NAMES, type Series } from '../../lib/league';
import { useSocial } from '../../lib/social';

/** De onde saem os pontos: as três disputas de cada semana. */
export default function LeagueWeek() {
  const { id, serie } = useLocalSearchParams<{ id: string; serie?: string }>();
  const { social } = useSocial();
  const l = social?.leagues.find((x) => x.id === id && x.status !== 'invited');
  const current = l?.startsAt ? leagueWeek(l.startsAt, new Date()) : 0;
  const [picked, setWeek] = useState<number | null>(null);
  if (!l?.startsAt) return <NeedsSocial />;
  const week = picked ?? current;
  const series = (serie === '1' ? 1 : serie === '2' ? 2 : 0) as Series;
  return (
    <Screen title={`Semana ${week + 1}`}>
      <View style={{ gap: 4 }}>
        <T variant="title" accessibilityRole="header">Semana {week + 1} de {LEAGUE_WEEKS}</T>
        <T variant="soft">
          {l.name}{series ? `, ${SERIES_NAMES[series]}` : ''}. {week < current || l.status === 'closing' ? 'Os pontos desta semana já estão na tabela.' : 'Termina no domingo. Até lá, os pontos ainda mudam.'}
        </T>
      </View>
      {current > 0 && (
        <Choices label="Semana" options={Array.from({ length: current + 1 }, (_, i) => ({ value: i, label: String(i + 1) }))} value={week} onChange={setWeek} />
      )}
      <WeekContests members={inTable(l, series)} week={week} />
      <T variant="soft">Em cada disputa, o primeiro ganha 5 pontos, o segundo 3 e o terceiro 2. Quem correu e ficou atrás deles ganha 1. Quem não correu fica com 0. Empatados ganham os mesmos pontos.</T>
    </Screen>
  );
}
