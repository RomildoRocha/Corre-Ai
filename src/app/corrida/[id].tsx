import { StatusBar } from 'expo-status-bar';
import { Redirect, router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Predictions, RunComparison } from '../../components/Insights';
import { ManualSeal, Seal } from '../../components/ManualSeal';
import { NoteForm } from '../../components/NoteForm';
import { MyReactions } from '../../components/Reactions';
import { RouteLine, RouteMap } from '../../components/RouteMap';
import { Button, ConfirmButton, ErrorText, goBack, Screen, Stat, T } from '../../components/ui';
import { achievementsFrom } from '../../lib/achievements';
import { formatDuration, formatFullDate, formatKm, formatPace } from '../../lib/format';
import { lossOf, lossText } from '../../lib/loss';
import { useSocial } from '../../lib/social';
import { loadTrack } from '../../lib/storage';
import { useStore } from '../../lib/store';
import type { Track } from '../../lib/types';
import { useCover } from '../../lib/useCover';
import { tooFast } from '../../lib/valid';
import { NO_HELPING } from '../../lib/weekly';
import { colors, fonts } from '../../theme';

export default function RunDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { runs, sync, saveRun, removeRun } = useStore();
  const { social, elite } = useSocial();
  const [track, setTrack] = useState<Track | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photo = useCover(id);
  const run = runs.find((r) => r.id === id);

  useEffect(() => {
    let active = true;
    loadTrack(id).then((t) => active && setTrack(t), () => undefined);
    return () => { active = false; };
    // O trajeto pode chegar depois da corrida, na sincronização.
  }, [id, sync.lastAt]);

  if (!run) return <Redirect href="/" />;

  if (editing) {
    return (
      <Screen title="Editar anotação" back={false}>
        <T variant="title" accessibilityRole="header">Editar anotação</T>
        <NoteForm
          initial={run.note}
          onSave={async (note) => {
            await saveRun({ ...run, note });
            setEditing(false);
          }}
        />
        <Button kind="secondary" label="Cancelar" onPress={() => setEditing(false)} />
      </Screen>
    );
  }

  const medals = achievementsFrom(runs, run.id, elite === true);
  const losing = lossText(lossOf(runs, run.id, social?.missions ?? NO_HELPING, undefined, elite === true));
  const fastest = track ? Math.min(...track.splits) : 0;
  const slowest = track ? Math.max(...track.splits) : 0;

  const climbs = track?.climbs;
  // O pedaço depois do último quilômetro completo; curto demais, o ritmo não diz nada.
  const restM = track ? run.distanceM - track.splits.length * 1000 : 0;
  const restS = track ? run.durationS - track.splits.reduce((a, b) => a + b, 0) : 0;
  const restClimb = climbs?.[track?.splits.length ?? 0] ?? 0;

  const route = (track?.segments ?? []).some((s) => s.length > 1);
  const hero = (
    <Hero
      title={`${formatKm(run.distanceM)} km`} date={formatFullDate(run.startedAt)} cover={photo.cover}
      track={route ? track : null} busy={photo.busy} onPhoto={() => void photo.pick()}
    />
  );
  return (
    <Screen title={`${formatKm(run.distanceM)} km`} hero={hero}>
      <ErrorText>{photo.error}</ErrorText>
      {run.source === 'manual' && (
        <View style={{ gap: 6, alignItems: 'flex-start' }}>
          <View><ManualSeal /></View>
          <T variant="soft">Digitada ou alterada à mão em uma versão antiga do app, sem a medição do GPS. Ela não conta para troféus e medalhas, e o selo aparece para todos nos placares em que ela entra.</T>
        </View>
      )}
      {run.source === 'gps' && tooFast(run) && (
        <View style={{ gap: 6, alignItems: 'flex-start' }}>
          <View><Seal text="Velocidade suspeita" /></View>
          <T variant="soft">
            Rápida demais para uma corrida a pé: a média ou um dos quilômetros passou do ritmo dos recordes mundiais. Ela continua no seu histórico, mas não conta para recordes, troféus, medalhas nem competições só com GPS. Pode ter sido erro do GPS.
          </T>
        </View>
      )}
      <View style={styles.stats}>
        <Stat label="Tempo" value={formatDuration(run.durationS)} />
        <Stat label="Ritmo médio" value={formatPace(run.distanceM, run.durationS)} unit="/km" />
        <Stat label="Velocidade" value={(run.distanceM / run.durationS * 3.6).toFixed(1).replace('.', ',')} unit="km/h" />
        {climbs && <Stat label="Subida" value={String(climbs.reduce((a, b) => a + b, 0))} unit="m" />}
        {track?.dropM !== undefined && <Stat label="Descida" value={String(track.dropM)} unit="m" />}
        {run.stoppedS ? <Stat label="Tempo parado" value={formatDuration(run.stoppedS)} /> : null}
      </View>
      {medals.length > 0 && (
        <T>
          {medals.length === 1 ? 'Conquista desta corrida' : 'Conquistas desta corrida'}:{' '}
          <T style={{ fontFamily: fonts.bodyBold }}>{medals.map((a) => a.label).join(', ')}</T>
        </T>
      )}
      <MyReactions id={run.id} />
      <Button label="Compartilhar corrida" onPress={() => router.push({ pathname: '/compartilhar/[id]', params: { id: run.id } })} />
      {run.note !== '' && <T>{run.note}</T>}
      {photo.cover && track && route && (
        <View style={{ gap: 8 }}>
          <T variant="heading">Trajeto</T>
          <RouteMap segments={track.segments} />
        </View>
      )}
      {track && track.splits.length > 0 && (
        <View style={{ gap: 8 }}>
          <T variant="heading">Ritmo em cada quilômetro</T>
          {track.splits.map((s, i) => (
            <View key={i} style={styles.split}>
              <T variant="soft" style={{ width: 44 }}>km {i + 1}</T>
              <View style={{ flex: 1 }}>
                <View style={[styles.pace, { width: `${(s / slowest) * 100}%` }]} />
              </View>
              <T variant="number" style={{ fontSize: 20 }}>{formatDuration(Math.round(s))}</T>
              <View style={{ width: 84 }}>
                {s === fastest && track.splits.length > 1 && <T variant="soft">mais rápido</T>}
                {(climbs?.[i] ?? 0) > 0 && <T variant="soft">subiu {climbs?.[i]} m</T>}
              </View>
            </View>
          ))}
          {restM >= 200 && restS > 0 && (
            <T>
              Nos últimos {Math.round(restM / 10) * 10} metros, o ritmo foi {formatPace(restM, restS)}/km{restClimb > 0 ? `, com ${restClimb} m de subida` : ''}.
            </T>
          )}
          {climbs && <T variant="soft">{track?.dropM === undefined ? 'A subida é aproximada' : 'A subida e a descida são aproximadas'}: o GPS do celular mede a altitude com menos precisão do que a distância.</T>}
        </View>
      )}
      <RunComparison run={run} runs={runs} />
      <Predictions run={run} />
      <ErrorText>{error}</ErrorText>
      <View style={{ gap: 12 }}>
        {photo.cover && <Button kind="secondary" label="Remover foto de capa" disabled={photo.busy} onPress={() => void photo.remove()} />}
        <T variant="soft">A foto de capa fica só neste aparelho e vira o fundo quando você compartilha a corrida.</T>
        <Button kind="secondary" label={run.note === '' ? 'Escrever uma anotação' : 'Editar anotação'} onPress={() => setEditing(true)} />
        <ConfirmButton
          label="Apagar corrida"
          question={losing ? 'Apagar esta corrida?' : 'Apagar esta corrida? Não dá para desfazer.'}
          agree={losing}
          confirm="Apagar"
          onConfirm={async () => {
            try {
              await removeRun(run.id);
              router.dismissTo('/');
            } catch {
              setError('Não foi possível apagar. Tente de novo.');
            }
          }}
        />
      </View>
    </Screen>
  );
}

type HeroProps = { title: string; date: string; cover: string | null; track: Track | null; busy: boolean; onPhoto: () => void };

/** O topo da corrida: a foto de capa ou, sem ela, o trajeto sobre a pista azul. */
function Hero({ title, date, cover, track, busy, onPhoto }: HeroProps) {
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.hero, { paddingTop: insets.top + 12, minHeight: insets.top + (cover ? 340 : 170) }]}>
      {focused && <StatusBar style="light" />}
      {cover && (
        <>
          <Image source={{ uri: cover }} accessibilityLabel="Foto de capa da corrida" resizeMode="cover" style={StyleSheet.absoluteFill} />
          {/* Escurece só onde há texto branco, que sumiria em uma foto clara. No Android, 100% desconta a margem de quem está em volta: a sombra precisa de uma caixa sem margem. */}
          <View aria-hidden style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="sombra-da-capa" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={colors.ink} stopOpacity={0.6} />
                  <Stop offset="0.3" stopColor={colors.ink} stopOpacity={0} />
                  <Stop offset="0.5" stopColor={colors.ink} stopOpacity={0} />
                  <Stop offset="0.75" stopColor={colors.ink} stopOpacity={0.6} />
                  <Stop offset="1" stopColor={colors.ink} stopOpacity={0.75} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#sombra-da-capa)" />
            </Svg>
          </View>
        </>
      )}
      <View style={styles.bar}>
        <Pressable accessibilityRole="button" onPress={goBack} style={styles.tap}><T style={[styles.white, { fontFamily: fonts.bodyBold }]}>Voltar</T></Pressable>
        <Pressable
          accessibilityRole="button" accessibilityLabel={cover ? 'Trocar foto de capa' : 'Adicionar foto de capa'}
          disabled={busy} onPress={onPhoto} style={[styles.tap, busy && { opacity: 0.6 }]}>
          <T style={[styles.white, { fontFamily: fonts.bodyBold }]}>{cover ? 'Trocar foto' : 'Adicionar foto'}</T>
        </Pressable>
      </View>
      {!cover && track && <RouteLine segments={track.segments} color={colors.surface} width={320} height={170} stroke={5} />}
      <View>
        <T variant="number" accessibilityRole="header" style={[styles.white, { fontSize: 64, lineHeight: 68 }]}>{title}</T>
        <T style={styles.white}>{date}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', backgroundColor: colors.track, paddingHorizontal: 20, paddingBottom: 18, justifyContent: 'space-between', gap: 12 },
  bar: { flexDirection: 'row', justifyContent: 'space-between' },
  tap: { minHeight: 44, justifyContent: 'center' },
  white: { color: colors.surface },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
  split: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pace: { height: 14, backgroundColor: colors.track, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
});
