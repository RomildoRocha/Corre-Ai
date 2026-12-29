import { Link, router, useFocusEffect, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Avatar } from '../../components/Avatar';
import { Lap } from '../../components/Lap';
import { Button, ConfirmButton, ErrorText, Screen, Stat, T } from '../../components/ui';
import { ShareRunsQuestion, ShareRunsSetting } from '../../components/ShareRuns';
import { runRecorded } from '../../lib/celebrate';
import { formatDuration, formatKm, formatPace } from '../../lib/format';
import { buildTrack } from '../../lib/geo';
import type { GpsError } from '../../lib/gps';
import { doubtOnResume, elapsedMs, MAX_ACCURACY_M, MIN_RUN_M } from '../../lib/recorder';
import { finish, openGps, start, stop, useSession } from '../../lib/session';
import { useClock } from '../../lib/useClock';
import { useStore } from '../../lib/store';
import { useSocial } from '../../lib/social';
import { colors, fonts } from '../../theme';

const GPS_ERRORS: Record<GpsError, string> = {
  denied: 'O acesso à localização está bloqueado. Libere nas permissões do navegador ou do app e abra esta tela de novo.',
  unavailable: 'Sem sinal de GPS agora. Vá para um lugar aberto e confira se a localização do aparelho está ligada.',
};

export default function Record() {
  const { addRun, cloud } = useStore();
  const { rec, ready, background, accuracy, here, gpsError, cheers, kmStartMs } = useSession();
  const { social } = useSocial();
  const running = rec.status === 'running';
  const now = useClock(running);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Depois de Pausar, a tela oferece continuar; depois de Parar, salvar.
  const [resting, setResting] = useState(false);
  const focused = useIsFocused();

  // A tela segue montada nas outras abas: o GPS só fica ligado por ela enquanto está à vista.
  useFocusEffect(useCallback(() => openGps(), []));

  const elapsed = elapsedMs(rec, Math.max(now, rec.runningSince ?? 0));
  const seconds = Math.floor(elapsed / 1000);
  const idle = rec.status === 'idle';
  const [doubt, setDoubt] = useState<ReturnType<typeof doubtOnResume>>(null);
  const [starting, setStarting] = useState(false);
  const begin = () => { setResting(false); setDoubt(null); start(Date.now()); };
  /** Uma gravação esquecida não pode virar o começo de outra corrida. */
  const go = () => {
    const why = rec.status === 'paused' ? doubtOnResume(rec, here, Date.now()) : null;
    if (why) setDoubt(why);
    else begin();
  };
  const measured = rec.distanceM >= MIN_RUN_M;

  /** Guarda a gravação parada e deixa a tela pronta para outra. */
  async function store(): Promise<string> {
    const track = buildTrack(rec.segments, rec.heights);
    const id = await addRun(
      {
        startedAt: new Date(rec.startedAt ?? Date.now()).toISOString(),
        distanceM: Math.round(rec.distanceM),
        durationS: Math.max(1, seconds),
        stoppedS: Math.round(rec.stillMs / 1000) || undefined,
        fastestKmS: track.splits.length > 0 ? Math.min(...track.splits) : undefined,
        note: '',
        source: 'gps',
      },
      track,
    );
    runRecorded(id);
    await finish();
    return id;
  }

  async function save() {
    try {
      const id = await store();
      router.navigate('/');
      router.push({ pathname: '/corrida/[id]', params: { id } });
    } catch {
      setSaveError('Não foi possível salvar. O armazenamento do aparelho pode estar cheio.');
    }
  }

  async function startOver() {
    setStarting(true);
    try {
      if (measured) await store();
      else await finish();
      begin();
    } catch {
      setSaveError('Não foi possível salvar. O armazenamento do aparelho pode estar cheio.');
    } finally {
      setStarting(false);
    }
  }

  async function discard() {
    await finish();
    router.navigate('/');
  }

  const weak = accuracy !== null && accuracy > MAX_ACCURACY_M;
  const signal = accuracy === null
    ? 'Procurando sinal de GPS'
    : weak
      ? `Sinal fraco (margem de ${Math.round(accuracy)} m). A distância só conta com sinal melhor.`
      : running && social?.shareRuns
        ? 'Gravando. Seus amigos veem que você está correndo.'
        : `${running ? 'Gravando' : 'GPS pronto'} (margem de ${Math.round(accuracy)} m)`;

  const distance = formatKm(rec.distanceM);
  const size = distance.length > 5 ? 74 : distance.length > 4 ? 90 : 108;
  const good = accuracy !== null && !weak && !gpsError;

  return (
    <Screen title="Correr" back={!idle} tab={idle} onTrack={running}>
      {focused && <StatusBar style={running ? 'light' : 'dark'} />}
      {idle && <T variant="title" accessibilityRole="header">Correr</T>}
      <View style={styles.signal}>
        <View style={[styles.dot, { backgroundColor: !good ? colors.finish : running ? colors.surface : colors.track }]} />
        <T variant="soft" style={{ flex: 1 }} accessibilityLiveRegion="polite">{gpsError ? GPS_ERRORS[gpsError] : signal}</T>
      </View>
      <Lap onTrack={running} maxWidth={idle ? 350 : 300} progress={(rec.distanceM % 1000) / 1000} label="Cada volta completa 1 quilômetro">
        <T variant="number" style={{ fontSize: size, lineHeight: size }}>{distance}</T>
        <T style={{ fontFamily: fonts.bodyMedium }}>quilômetros</T>
      </Lap>
      {rec.still && (
        <View accessibilityLiveRegion="polite">
          <T variant="heading">Pausa automática</T>
          <T variant="soft">O tempo parou junto com você. Volte a correr e ele continua.</T>
        </View>
      )}
      {!idle && <View style={styles.stats}>
        <Stat label="Tempo" value={formatDuration(seconds)} />
        <Stat label="Ritmo médio" value={formatPace(rec.distanceM, seconds)} unit="/km" />
        <Stat label="Neste km" value={formatDuration(Math.max(0, elapsed - kmStartMs) / 1000)} />
      </View>}
      {cheers.length > 0 && (
        <View style={styles.cheer} accessibilityLiveRegion="polite">
          <Avatar name={cheers.at(-1) ?? ''} />
          <View style={{ flex: 1 }}>
            <T style={styles.onYellow}>{cheers.at(-1)} incentivou você</T>
            {cheers.length > 1 && <T style={[styles.onYellow, { fontFamily: fonts.body }]}>E mais {cheers.length - 1} nesta corrida</T>}
          </View>
        </View>
      )}
      <View style={{ gap: 12 }}>
        {idle && <Button label="Iniciar corrida" disabled={!ready} onPress={go} />}
        {running && (
          <View style={styles.pair}>
            <View style={{ flex: 1 }}><Button kind="secondary" label="Pausar" onPress={() => { setResting(true); stop(Date.now(), true); }} /></View>
            <View style={{ flex: 1 }}><Button label="Parar" onPress={() => stop(Date.now())} /></View>
          </View>
        )}
        {rec.status === 'paused' && doubt && (
          <View style={{ gap: 12 }}>
            <View accessibilityLiveRegion="polite">
              <T variant="heading">Continuar a corrida anterior?</T>
              <T variant="soft">
                {doubt === 'longe' ? 'Ela parou longe daqui.' : 'Ela parou há mais de 30 minutos.'}
                {measured ? ` São ${distance} km, que ficam salvos se você começar outra.` : ' Ela é curta demais para salvar e some se você começar outra.'}
              </T>
            </View>
            <Button label={measured ? 'Salvar e começar outra' : 'Começar outra'} disabled={starting} onPress={startOver} />
            <Button kind="secondary" label="Continuar a anterior" disabled={starting} onPress={begin} />
          </View>
        )}
        {rec.status === 'paused' && !doubt && resting && (
          <>
            <Button label="Continuar corrida" onPress={go} />
            <Button kind="secondary" label="Parar" onPress={() => setResting(false)} />
          </>
        )}
        {rec.status === 'paused' && !doubt && !resting && (
          <>
            {measured ? (
              <>
                <Button label="Salvar corrida" onPress={save} />
                {cloud === 'cloud' && <T variant="soft">Dá para salvar sem internet: a corrida fica neste aparelho e vai para a nuvem quando o sinal voltar.</T>}
              </>
            ) : (
              <T>O GPS ainda não mediu distância suficiente para salvar. Continue correndo ou descarte.</T>
            )}
            <Button kind={measured ? 'secondary' : 'primary'} label="Continuar corrida" onPress={go} />
            <ConfirmButton label="Descartar" question="Descartar esta gravação? Não dá para desfazer." confirm="Descartar" onConfirm={discard} />
          </>
        )}
      </View>
      <ErrorText>{saveError}</ErrorText>
      {idle && <ShareRunsSetting />}
      {rec.status !== 'paused' && (
        <T variant="soft">
          {Platform.OS === 'web'
            ? 'Você pode voltar e ver outras telas do Corre Aí, mas mantenha a página aberta e a tela ligada. Se a tela apagar, o navegador para de receber o GPS.'
            : running && !background
              ? 'Este celular não liberou a gravação com a tela apagada. Mantenha o app aberto e a tela ligada.'
              : 'Pode apagar a tela, voltar ou usar outros aplicativos: a gravação só para quando você tocar em Parar. Se a gravação parar sozinha, abra as configurações do celular e deixe a bateria do Corre Aí sem restrições.'}
        </T>
      )}
      {idle && <Link href="/ajustes" style={styles.link}>Voz, pausa automática e lembrete</Link>}
      {idle && focused && <ShareRunsQuestion />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  signal: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 5 },
  pair: { flexDirection: 'row', gap: 12 },
  link: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 10 },
  cheer: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 12, backgroundColor: colors.finishSoft },
  // O cartão é claro mesmo com a tela azul.
  onYellow: { color: colors.ink, fontFamily: fonts.bodyBold },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
});
