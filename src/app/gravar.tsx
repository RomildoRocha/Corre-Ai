import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AutoPauseSetting } from '../components/AutoPauseSetting';
import { Lap } from '../components/Lap';
import { Button, ConfirmButton, ErrorText, Screen, Stat, T } from '../components/ui';
import { VoiceSetting } from '../components/VoiceSetting';
import { formatDuration, formatKm, formatPace } from '../lib/format';
import { buildTrack } from '../lib/geo';
import type { GpsError } from '../lib/gps';
import { elapsedMs, MAX_ACCURACY_M } from '../lib/recorder';
import { finish, openGps, start, stop, useSession } from '../lib/session';
import { useClock } from '../lib/useClock';
import { useStore } from '../lib/store';
import { useAutoPause, useVoice } from '../lib/useSetting';
import { colors, fonts } from '../theme';

const GPS_ERRORS: Record<GpsError, string> = {
  denied: 'O acesso à localização está bloqueado. Libere nas permissões do navegador ou do app e abra esta tela de novo.',
  unavailable: 'Sem sinal de GPS agora. Vá para um lugar aberto e confira se a localização do aparelho está ligada.',
};

export default function Record() {
  const { addRun } = useStore();
  const { rec, ready, background, accuracy, gpsError } = useSession();
  const running = rec.status === 'running';
  const now = useClock(running);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [voice, setVoice] = useVoice();
  const [autoPause, setAutoPause] = useAutoPause();

  useEffect(openGps, []);

  const seconds = Math.floor(elapsedMs(rec, Math.max(now, rec.runningSince ?? 0)) / 1000);
  const measured = rec.distanceM >= 50;

  async function save() {
    try {
      const track = buildTrack(rec.segments);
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
      await finish();
      router.replace({ pathname: '/corrida/[id]', params: { id } });
    } catch {
      setSaveError('Não foi possível salvar. O armazenamento do aparelho pode estar cheio.');
    }
  }

  async function discard() {
    await finish();
    router.dismissTo('/');
  }

  const weak = accuracy !== null && accuracy > MAX_ACCURACY_M;
  const signal = accuracy === null
    ? 'Procurando sinal de GPS'
    : weak
      ? `Sinal fraco (margem de ${Math.round(accuracy)} m). A distância só conta com sinal melhor.`
      : `GPS pronto (margem de ${Math.round(accuracy)} m)`;

  const distance = formatKm(rec.distanceM);
  const size = distance.length > 5 ? 74 : distance.length > 4 ? 90 : 108;
  const good = accuracy !== null && !weak && !gpsError;

  return (
    <Screen title="Gravar corrida" onTrack={running}>
      <StatusBar style={running ? 'light' : 'dark'} />
      <View style={styles.signal}>
        <View style={[styles.dot, { backgroundColor: !good ? colors.finish : running ? colors.surface : colors.track }]} />
        <T variant="soft" style={{ flex: 1 }} accessibilityLiveRegion="polite">{gpsError ? GPS_ERRORS[gpsError] : signal}</T>
      </View>
      <Lap onTrack={running} maxWidth={350} progress={(rec.distanceM % 1000) / 1000} label="Cada volta completa 1 quilômetro">
        <T variant="number" style={{ fontSize: size, lineHeight: size }}>{distance}</T>
        <T style={{ fontFamily: fonts.bodyMedium }}>quilômetros</T>
      </Lap>
      {rec.still && (
        <View accessibilityLiveRegion="polite">
          <T variant="heading">Pausa automática</T>
          <T variant="soft">O tempo parou junto com você. Volte a correr e ele continua.</T>
        </View>
      )}
      <View style={styles.stats}>
        <Stat label="Tempo" value={formatDuration(seconds)} />
        <Stat label="Ritmo médio" value={formatPace(rec.distanceM, seconds)} unit="/km" />
      </View>
      <View style={{ gap: 12 }}>
        {rec.status === 'idle' && <Button label="Iniciar corrida" disabled={!ready} onPress={() => start(Date.now())} />}
        {running && <Button label="Parar" onPress={() => stop(Date.now())} />}
        {rec.status === 'paused' && (
          <>
            {measured ? (
              <Button label="Salvar corrida" onPress={save} />
            ) : (
              <>
                <T>O GPS não mediu distância suficiente. Você pode continuar ou digitar os quilômetros.</T>
                <Button
                  label="Digitar a distância"
                  onPress={() => router.push({ pathname: '/nova', params: { segundos: String(seconds) } })}
                />
              </>
            )}
            <Button kind="secondary" label="Continuar corrida" onPress={() => start(Date.now())} />
            <ConfirmButton label="Descartar" question="Descartar esta gravação? Não dá para desfazer." confirm="Descartar" onConfirm={discard} />
          </>
        )}
      </View>
      <ErrorText>{saveError}</ErrorText>
      {!running && <VoiceSetting on={voice} onChange={setVoice} />}
      {!running && <AutoPauseSetting on={autoPause} onChange={setAutoPause} />}
      {rec.status !== 'paused' && (
        <T variant="soft">
          {Platform.OS === 'web'
            ? 'Você pode voltar e ver outras telas do Corre Aí, mas mantenha a página aberta e a tela ligada. Se a tela apagar, o navegador para de receber o GPS.'
            : running && !background
              ? 'Este celular não liberou a gravação com a tela apagada. Mantenha o app aberto e a tela ligada.'
              : 'Pode apagar a tela, voltar ou usar outros aplicativos: a gravação só para quando você tocar em Parar. Se a gravação parar sozinha, abra as configurações do celular e deixe a bateria do Corre Aí sem restrições.'}
        </T>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  signal: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 5 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
});
