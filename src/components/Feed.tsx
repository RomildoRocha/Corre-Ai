import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { FeedRun, Running, Social } from '../lib/compete';
import { formatDuration, formatKm, formatPace, formatWhen } from '../lib/format';
import { useAction } from '../lib/social';
import { colors, fonts } from '../theme';
import { Avatar } from './Avatar';
import { LevelTag } from './Level';
import { ManualSeal } from './ManualSeal';
import { ReactionButtons } from './Reactions';
import { Button, ErrorText, T } from './ui';

const since = (minutes: number) => (minutes < 1 ? 'começou agora' : minutes < 60 ? `há ${minutes} min` : `há ${Math.floor(minutes / 60)} h ${minutes % 60} min`);

export function RunningNow({ running }: { running: Running[] }) {
  if (running.length === 0) return null;
  return (
    <View style={{ gap: 8 }}>
      <T variant="heading">Correndo agora</T>
      <View style={styles.card}>{running.map((r, i) => <Runner key={r.person.handle} running={r} first={i === 0} />)}</View>
    </View>
  );
}

function Runner({ running: { person, minutes, cheered }, first }: { running: Running; first: boolean }) {
  const { run, busy, error } = useAction();
  return (
    <View style={[styles.runner, !first && styles.divided]}>
      <View style={styles.line}>
        <Avatar name={person.name} photo={person.photo} elite={person.elite} running />
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: fonts.bodyMedium }}>{person.name}</T>
          <T variant="soft">{since(minutes)}</T>
        </View>
        {cheered
          ? <T variant="soft" accessibilityLiveRegion="polite">Incentivo enviado</T>
          : <Button label="Incentivar" disabled={busy} onPress={() => void run({ action: 'cheer', handle: person.handle })} />}
      </View>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

export function RecentRuns({ social }: { social: Social }) {
  if (social.friends.length === 0) return null;
  const now = new Date();
  return (
    <View>
      <T variant="heading" style={{ paddingBottom: 6 }}>Corridas recentes</T>
      {social.feed.length === 0 && <T variant="soft">Aqui entram as corridas dos amigos que escolheram aparecer. Cada pessoa liga isso na tela Correr.</T>}
      {social.feed.map((r) => (
        <View key={r.id} style={styles.entry}>
          <Row run={r} now={now} />
          <ReactionButtons run={r} />
        </View>
      ))}
    </View>
  );
}

function Row({ run: r, now }: { run: FeedRun; now: Date }) {
  return (
    <Link href={{ pathname: '/amigo/[handle]', params: { handle: r.person.handle } }} asChild>
      <Pressable style={styles.row}>
        <Avatar name={r.person.name} photo={r.person.photo} elite={r.person.elite} />
        <View style={{ flex: 1 }}>
          <View style={styles.name}>
            <T style={{ flexShrink: 1, fontFamily: fonts.bodyMedium }}>{r.person.name}</T>
            <LevelTag xp={r.person.xp} />
            {r.manual && <ManualSeal />}
          </View>
          <T variant="soft">{formatDuration(r.durationS)}, ritmo {formatPace(r.distanceM, r.durationS)}/km</T>
          <T variant="soft">{formatWhen(r.startedAt, now)}</T>
        </View>
        <T variant="number" style={{ fontSize: 26, lineHeight: 32 }}>{formatKm(r.distanceM)} km</T>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.surface },
  runner: { gap: 8, paddingVertical: 12 },
  divided: { borderTopWidth: 1, borderTopColor: colors.line },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  entry: { borderTopWidth: 1, borderTopColor: colors.line },
  name: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 },
});
