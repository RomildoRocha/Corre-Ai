import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useReducer, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';

import { Button, ConfirmButton, ErrorText, Screen, Stat, T } from '../components/ui';
import { VoiceSetting } from '../components/VoiceSetting';
import { formatDuration, formatKm, formatPace } from '../lib/format';
import { buildTrack, computeSplits } from '../lib/geo';
import { watchGps, type GpsError } from '../lib/gps';
import { elapsedMs, emptyRecording, MAX_ACCURACY_M, recordingReducer } from '../lib/recorder';
import { clearDraft, loadDraft, saveDraft } from '../lib/storage';
import { useStore } from '../lib/store';
import { useVoice } from '../lib/useVoice';
import { kmMessage, say } from '../lib/voice';
import { colors, fonts } from '../theme';

const KEEP_AWAKE = 'gravacao';
const DRAFT_EVERY_MS = 5000;

const GPS_ERRORS: Record<GpsError, string> = {
  denied: 'O acesso à localização está bloqueado. Libere nas permissões do navegador ou do app e abra esta tela de novo.',
  unavailable: 'Sem sinal de GPS agora. Vá para um lugar aberto e confira se a localização do aparelho está ligada.',
};

export default function Record() {
  const { addRun } = useStore();
  const [rec, dispatch] = useReducer(recordingReducer, emptyRecording);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<GpsError | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const latest = useRef(rec);
  const finished = useRef(false);
  /** Último quilômetro já falado. */
  const announced = useRef(0);
  const [voice, setVoice] = useVoice();

  useEffect(() => { latest.current = rec; }, [rec]);

  // Uma gravação interrompida (app fechado, página recarregada) volta pausada.
  useEffect(() => {
    loadDraft()
      .then((draft) => draft && dispatch({ type: 'restore', recording: draft }))
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  useEffect(
    () => watchGps(
      (fix) => {
        setGpsError(null);
        setAccuracy(fix.accuracy ?? 0);
        dispatch({ type: 'point', now: Date.now(), ...fix });
      },
      setGpsError,
    ),
    [],
  );

  const running = rec.status === 'running';

  useEffect(() => {
    if (!running) return;
    const store = () => {
      if (finished.current) return;
      saveDraft(recordingReducer(latest.current, { type: 'pause', now: Date.now() })).catch(() => undefined);
    };
    const keepAwake = () => { activateKeepAwakeAsync(KEEP_AWAKE).catch(() => undefined); };
    keepAwake();
    store();
    const clock = setInterval(() => setNow(Date.now()), 1000);
    const saver = setInterval(store, DRAFT_EVERY_MS);
    // O navegador solta o bloqueio de tela quando a página sai de vista.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') keepAwake();
      else store();
    });
    return () => {
      clearInterval(clock);
      clearInterval(saver);
      appState.remove();
      store();
      deactivateKeepAwake(KEEP_AWAKE).catch(() => undefined);
    };
  }, [running]);

  const kms = Math.floor(rec.distanceM / 1000);
  useEffect(() => {
    if (kms <= announced.current) return;
    announced.current = kms;
    const r = latest.current;
    if (!running || !voice) return;
    say(kmMessage(kms, computeSplits(r.segments)[kms - 1], elapsedMs(r, Date.now()) / 1000));
  }, [kms, running, voice]);

  const seconds = Math.floor(elapsedMs(rec, Math.max(now, rec.runningSince ?? 0)) / 1000);
  const measured = rec.distanceM >= 50;

  function toggle(type: 'start' | 'pause') {
    const t = Date.now();
    setNow(t);
    dispatch({ type, now: t });
    // Falar já no toque também libera a voz no navegador para os próximos avisos.
    if (voice) say(type === 'pause' ? 'Corrida pausada.' : rec.status === 'idle' ? 'Corrida iniciada.' : 'Corrida retomada.');
  }

  async function save() {
    try {
      const id = await addRun(
        {
          startedAt: new Date(rec.startedAt ?? Date.now()).toISOString(),
          distanceM: Math.round(rec.distanceM),
          durationS: Math.max(1, seconds),
          note: '',
          source: 'gps',
        },
        buildTrack(rec.segments),
      );
      finished.current = true;
      await clearDraft();
      router.replace({ pathname: '/corrida/[id]', params: { id } });
    } catch {
      setSaveError('Não foi possível salvar. O armazenamento do aparelho pode estar cheio.');
    }
  }

  async function discard() {
    finished.current = true;
    await clearDraft().catch(() => undefined);
    router.dismissTo('/');
  }

  const weak = accuracy !== null && accuracy > MAX_ACCURACY_M;
  const signal = accuracy === null
    ? 'Procurando sinal de GPS'
    : weak
      ? `Sinal fraco (margem de ${Math.round(accuracy)} m). A distância só conta com sinal melhor.`
      : `GPS pronto (margem de ${Math.round(accuracy)} m)`;

  return (
    <Screen title="Gravar corrida">
      <View style={styles.signal}>
        <View style={[styles.dot, { backgroundColor: accuracy !== null && !weak && !gpsError ? colors.track : colors.finish }]} />
        <T variant="soft" style={{ flex: 1 }} accessibilityLiveRegion="polite">{gpsError ? GPS_ERRORS[gpsError] : signal}</T>
      </View>
      <View>
        <T variant="number" style={styles.distance}>{formatKm(rec.distanceM)}</T>
        <T style={{ fontFamily: fonts.bodyMedium }}>quilômetros</T>
      </View>
      <View style={styles.stats}>
        <Stat label="Tempo" value={formatDuration(seconds)} />
        <Stat label="Ritmo médio" value={formatPace(rec.distanceM, seconds)} unit="/km" />
      </View>
      <View style={{ gap: 12 }}>
        {rec.status === 'idle' && <Button label="Iniciar corrida" disabled={!ready} onPress={() => toggle('start')} />}
        {running && <Button label="Pausar" onPress={() => toggle('pause')} />}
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
            <Button kind="secondary" label="Continuar corrida" onPress={() => toggle('start')} />
            <ConfirmButton label="Descartar" question="Descartar esta gravação? Não dá para desfazer." confirm="Descartar" onConfirm={discard} />
          </>
        )}
      </View>
      <ErrorText>{saveError}</ErrorText>
      {!running && <VoiceSetting on={voice} onChange={setVoice} />}
      {rec.status !== 'paused' && (
        <T variant="soft">
          {Platform.OS === 'web'
            ? 'Mantenha esta página aberta e a tela ligada. Se a tela apagar, o navegador para de receber o GPS.'
            : 'Mantenha o app aberto e a tela ligada durante a corrida.'}
        </T>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  signal: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 5 },
  distance: { fontSize: 120, lineHeight: 120 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
});
