import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { reliefOf } from '../lib/climb';
import { formatDuration, formatKm, formatPace, formatWhen } from '../lib/format';
import { loadTrack } from '../lib/storage';
import { useStore } from '../lib/store';
import type { Run, Track } from '../lib/types';
import { useCover } from '../lib/useCover';
import { tooFast } from '../lib/valid';
import { colors } from '../theme';
import { ManualSeal, Seal } from './ManualSeal';
import { RouteLine } from './RouteMap';
import { Button, T } from './ui';

/** Quantas corridas entram por vez: cada uma lê o trajeto e a foto do aparelho. */
export const RUNS_AT_ONCE = 10;

type Props = { runs: Run[]; now: Date; /** Quantas mostrar agora. */ shown: number; onMore: () => void };

/** Todas as corridas, da mais nova para a mais antiga, cada uma com a foto ou o trajeto. */
export function LatestRuns({ runs, now, shown, onMore }: Props) {
  return (
    <View style={{ gap: 14 }}>
      <T variant="heading">Últimas corridas</T>
      {runs.slice(0, shown).map((run) => <RunPost key={run.id} run={run} now={now} />)}
      {/* As próximas entram sozinhas ao rolar. O botão é para quando a tela é tão alta que não rola. */}
      {runs.length > shown && <Button kind="secondary" label="Mostrar mais corridas" onPress={onMore} />}
    </View>
  );
}

function RunPost({ run, now }: { run: Run; now: Date }) {
  const { sync } = useStore();
  const { cover } = useCover(run.id);
  const [track, setTrack] = useState<Track | null>(null);
  useEffect(() => {
    let current = true;
    loadTrack(run.id).then((t) => { if (current) setTrack(t); }, () => undefined);
    return () => { current = false; };
    // O trajeto pode chegar depois da corrida, na sincronização.
  }, [run.id, sync.lastAt]);
  const route = track?.segments.some((s) => s.length > 1) ? track.segments : null;
  const relief = reliefOf(track);
  const numbers = [
    ['Tempo', formatDuration(run.durationS)], ['Ritmo', `${formatPace(run.distanceM, run.durationS)}/km`],
    ...(relief ? [[relief.label, relief.text]] : []),
  ];
  return (
    <Link href={{ pathname: '/corrida/[id]', params: { id: run.id } }} asChild>
      <Pressable style={styles.card}>
        <View style={styles.text}>
          <View style={styles.line}>
            <T variant="soft">{formatWhen(run.startedAt, now)}</T>
            {run.source === 'manual' ? <ManualSeal /> : tooFast(run) && <Seal text="Velocidade suspeita" />}
          </View>
          <T variant="number" style={styles.distance}>{formatKm(run.distanceM)} km</T>
          <View style={styles.numbers}>
            {numbers.map(([label, value]) => (
              <View key={label}>
                <T variant="soft" style={styles.label}>{label}</T>
                <T variant="number" style={styles.value}>{value}</T>
              </View>
            ))}
          </View>
          {run.note !== '' && <T numberOfLines={3}>{run.note}</T>}
        </View>
        {cover ? (
          <View style={styles.photo}>
            {/* No Android, resize lê a foto no tamanho do cartão: a lista inteira em tamanho cheio não caberia na memória. */}
            <Image source={{ uri: cover }} accessibilityLabel="Foto de capa da corrida" resizeMode="cover" resizeMethod="resize" style={StyleSheet.absoluteFill} />
            {route && (
              <>
                <View style={[StyleSheet.absoluteFill, styles.shade]} />
                <RouteLine segments={route} color={colors.surface} width={340} height={200} stroke={6} />
              </>
            )}
          </View>
        ) : route && (
          <View style={styles.route}>
            <View style={StyleSheet.absoluteFill}>
              <Svg width="100%" height="100%" viewBox="0 0 340 180" preserveAspectRatio="xMidYMid slice" aria-hidden>
                {[40, 80, 120, 160, 200, 240].map((r) => <Circle key={r} cx={300} cy={170} r={r} fill="none" stroke={colors.meadowLine} strokeWidth={14} />)}
              </Svg>
            </View>
            <RouteLine segments={route} color={colors.track} width={340} height={170} stroke={6} />
          </View>
        )}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, overflow: 'hidden', backgroundColor: colors.surface },
  text: { gap: 6, paddingHorizontal: 18, paddingVertical: 16 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10 },
  distance: { fontSize: 40, lineHeight: 44 },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 26, rowGap: 6 },
  label: { fontSize: 14, lineHeight: 18 },
  value: { fontSize: 22, lineHeight: 26 },
  photo: { width: '100%', aspectRatio: 340 / 200, justifyContent: 'center', backgroundColor: colors.ink },
  shade: { backgroundColor: colors.ink, opacity: 0.35 },
  route: { alignItems: 'center', paddingVertical: 10, backgroundColor: colors.meadow },
});
