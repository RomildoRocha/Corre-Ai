import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { formatDuration, formatKm } from '../lib/format';
import { elapsedMs } from '../lib/recorder';
import { useSession } from '../lib/session';
import { useClock } from '../lib/useClock';
import { colors } from '../theme';
import { Button, T } from './ui';

/** Na tela inicial: a corrida em andamento, ou o botão para começar uma. */
export function RecordingNow() {
  const { rec } = useSession();
  const running = rec.status === 'running';
  const now = useClock(running);
  const open = () => router.push('/gravar');
  if (rec.status === 'idle') return <Button label="Gravar com GPS" onPress={open} />;
  const seconds = elapsedMs(rec, Math.max(now, rec.runningSince ?? 0)) / 1000;
  return (
    <View style={styles.card}>
      <View>
        <T variant="heading">{rec.still ? 'Pausa automática' : running ? 'Gravando sua corrida' : 'Corrida parada, ainda não salva'}</T>
        <T variant="number" style={styles.numbers}>{formatKm(rec.distanceM)} km em {formatDuration(Math.floor(seconds))}</T>
      </View>
      <Button label={running ? 'Abrir a corrida' : 'Salvar ou continuar'} onPress={open} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 16, borderRadius: 8, backgroundColor: colors.finishSoft },
  numbers: { fontSize: 28, lineHeight: 36, color: colors.ink },
});
