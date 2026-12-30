import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { leagueDate, leagueTime, PersonCard, pointsText, TestTag } from '../../components/League';
import { NeedsSocial } from '../../components/NeedsSocial';
import { Button, Screen, T } from '../../components/ui';
import { SERIES_NAMES, type LastRow } from '../../lib/league';
import { CUP } from '../../lib/mark';
import { useSocial } from '../../lib/social';
import { colors, fonts } from '../../theme';

/** Como terminou a última temporada: quem venceu, quem subiu e quem caiu. */
export default function LeagueResult() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { social } = useSocial();
  const l = social?.leagues.find((x) => x.id === id);
  if (!l?.last) return <NeedsSocial />;
  const { cycle, rows } = l.last;
  const single = rows.some((r) => r.series === 0);
  const first = rows.find((r) => r.champion);
  const me = rows.find((r) => r.me);
  const part = (title: string, list: LastRow[], zone?: string | null) => list.length > 0 && (
    <View style={{ gap: 8 }}>
      <T variant="heading">{title}</T>
      <View style={{ gap: 6 }}>
        {list.map((r, i) => {
          const name = r.person?.name ?? 'Não participa mais';
          return (
            <PersonCard
              key={r.person?.handle || i} zone={zone} who={{ name, elite: r.person?.elite, me: r.me, absent: r.person === null }}
              label={`${r.place}º, ${r.me ? 'Você' : name}: ${pointsText(r.points)}`}
              before={(color) => <T variant="number" style={[styles.place, { color }]}>{r.place}</T>}>
              {(color) => <T variant="number" maxFontSizeMultiplier={1.2} style={{ fontSize: 19, color }}>{pointsText(r.points)}</T>}
            </PersonCard>
          );
        })}
      </View>
    </View>
  );
  return (
    <Screen title={`Temporada ${cycle} encerrada`}>
      <View style={styles.top}>
        <T style={styles.text}>{l.name}, temporada {cycle} encerrada</T>
        <Svg width={96} height={96} viewBox="0 0 48 48" aria-hidden><Path d={CUP} fill={colors.finish} /></Svg>
        <T accessibilityRole="header" style={styles.winner}>{!first ? (rows.some((r) => r.points > 0) ? 'Sem campeão' : 'Ninguém pontuou') : first.me ? 'Você venceu' : `${first.person?.name ?? 'Quem saiu'} venceu`}</T>
        {first && <T style={styles.text}>Campeão com {pointsText(first.points)}</T>}
        <TestTag />
      </View>
      {me && (
        <View style={styles.note}>
          <T style={{ fontFamily: fonts.bodyBold }}>
            Você terminou em {me.place}º{!single && ` na ${SERIES_NAMES[me.series]}`}{me.to === 1 ? (me.series === 1 ? ' e continua na Série A' : me.series === 2 ? ' e subiu para a Série A' : ' e começa na Série A') : me.to === 2 ? (me.series === 2 ? ' e continua na Série B' : ' e joga a próxima temporada na Série B') : ''}
          </T>
          <T>
            {l.startsAt && l.status !== 'waiting'
              ? `A temporada ${l.cycle} ${l.status === 'scheduled' ? 'começa' : 'começou'} na ${leagueDate(l.startsAt)}, com todos em zero.`
              : `${leagueTime(l)} a próxima temporada.`}
          </T>
        </View>
      )}
      {single ? (
        <>
          {part(rows.some((r) => r.to === 1) ? 'Começam na Série A' : 'Tabela final', rows.filter((r) => r.to !== 2), rows.some((r) => r.to === 1) ? colors.track : undefined)}
          {part('Começam na Série B', rows.filter((r) => r.to === 2), null)}
        </>
      ) : (
        <>
          {part('Subiram para a Série A', rows.filter((r) => r.series === 2 && r.to === 1), colors.track)}
          {part('Vão para a Série B', rows.filter((r) => r.series === 1 && r.to === 2), colors.danger)}
          {part('Tabela final da Série A', rows.filter((r) => r.series === 1))}
          {part('Tabela final da Série B', rows.filter((r) => r.series === 2))}
        </>
      )}
      <Button label="Compartilhar a tabela" onPress={() => router.push({ pathname: '/liga/imagem', params: { id: l.id } })} />
      <Button kind="secondary" label="Ver a liga agora" onPress={() => router.dismissTo({ pathname: '/liga/[id]', params: { id: l.id } })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: 6, padding: 22, borderRadius: 24, backgroundColor: colors.ink },
  text: { color: colors.surface, textAlign: 'center' },
  winner: { fontFamily: fonts.number, fontSize: 42, lineHeight: 46, color: colors.finish, textAlign: 'center' },
  note: { padding: 16, gap: 2, borderRadius: 14, backgroundColor: colors.finishSoft },
  place: { width: 20, fontSize: 20, lineHeight: 26, textAlign: 'center' },
});
