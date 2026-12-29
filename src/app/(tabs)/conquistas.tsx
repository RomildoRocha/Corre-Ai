import { Link, router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Medal, MedalShelf, Trophy, TrophyShelf } from '../../components/Awards';
import { LevelProgress } from '../../components/Level';
import { Sheet } from '../../components/Sheet';
import { streakLabel } from '../../components/Streak';
import { Button, Screen, T } from '../../components/ui';
import { achievements, families, trophyLevels, type Achievement } from '../../lib/achievements';
import { formatFullDate } from '../../lib/format';
import { LEVELS, medalLevels, medals, type Medal as MedalInfo } from '../../lib/medals';
import { useSocial } from '../../lib/social';
import { useStore } from '../../lib/store';
import { missionXp, NO_HELPING, streakOf } from '../../lib/weekly';
import { medalXp, totalXp, trophyXp } from '../../lib/xp';
import { colors, fonts } from '../../theme';

export default function Achievements() {
  // Qual troféu ou medalha está aberto fica no endereço, para o Perfil abrir direto nele.
  const { tipo } = useLocalSearchParams<{ tipo?: string }>();
  const { runs } = useStore();
  const { social } = useSocial();
  const trophies = trophyLevels(runs, undefined, social?.invited.ran);
  const contests = medals(social?.results ?? []);
  const levels = medalLevels(social?.results ?? []);
  const streak = streakOf(runs, new Date()).count;
  const family = tipo ? families(achievements(runs, undefined, social?.invited.ran)).find((f) => f[0].family === tipo) : undefined;
  const medal = contests.find((m) => m.id === tipo);
  const open = (next?: string) => router.setParams({ tipo: next });
  return (
    <Screen title="Conquistas" back={false} tab>
      <T variant="title" accessibilityRole="header">Conquistas</T>
      <LevelProgress xp={totalXp(trophies, levels, missionXp(runs, social?.missions ?? NO_HELPING, new Date()))} />
      <TrophyShelf levels={trophies} onPick={open} />
      <MedalShelf levels={levels} onPick={open} />
      <View style={{ gap: 8 }}>
        {streak > 0 && <Link href="/sequencia" style={styles.link}>{`${streak} ${streakLabel(streak)}`}</Link>}
        <T variant="soft">Toque em um troféu ou medalha para ver o que falta. Troféus contam só corridas gravadas com GPS, e medalhas, só competições com GPS em que os dois lados aceitaram.</T>
      </View>
      {family && <TrophySheet levels={family} onClose={() => open()} />}
      {medal && <MedalSheet medal={medal} hasProfile={Boolean(social?.profile)} onClose={() => open()} />}
    </Screen>
  );
}

function TrophySheet({ levels, onClose }: { levels: Achievement[]; onClose: () => void }) {
  const best = levels.findLast((a) => a.done);
  const next = levels.find((a) => !a.done);
  const title = best?.label ?? levels[0].family;
  return (
    <Sheet label={title} onClose={onClose}>
      <View style={styles.head}>
        <Trophy level={best?.level} size={64} />
        <View style={{ flex: 1 }}>
          <T variant="title">{title}</T>
          <T variant="soft">{!best ? 'Ainda não conquistado' : best.run ? `Conquistado em ${formatFullDate(best.run.startedAt)}` : 'Conquistado'}</T>
        </View>
      </View>
      {next ? (
        <View style={{ gap: 8 }}>
          <T style={{ fontFamily: fonts.bodyMedium }}>{best ? 'Próximo' : 'Primeiro'}: {next.label}. {next.detail}</T>
          <Bar progress={next.progress} />
          <T variant="soft">{next.left ? `Falta: ${next.left}. ` : ''}Vale {trophyXp(levels.indexOf(next) + 1)} XP.</T>
        </View>
      ) : <T style={{ fontFamily: fonts.bodyMedium }}>Você completou todos os níveis.</T>}
      <View>
        {levels.map((a, i) => <Level key={a.id} level={a.level} text={a.short} xp={trophyXp(i + 1)} done={a.done} />)}
      </View>
      <Button kind="secondary" label="Fechar" onPress={onClose} />
    </Sheet>
  );
}

function MedalSheet({ medal, hasProfile, onClose }: { medal: MedalInfo; hasProfile: boolean; onClose: () => void }) {
  const level = medal.earned.length;
  const target = medal.steps[level];
  const title = level > 0 ? `${medal.label}: ${LEVELS[level - 1].toLowerCase()}` : medal.label;
  return (
    <Sheet label={title} onClose={onClose}>
      <View style={styles.head}>
        <Medal level={level} size={64} />
        <View style={{ flex: 1 }}>
          <T variant="title">{title}</T>
          <T variant="soft">{medal.detail}</T>
        </View>
      </View>
      {target === undefined ? <T style={{ fontFamily: fonts.bodyMedium }}>Você chegou ao nível máximo, com {medal.value}.</T> : (
        <View style={{ gap: 8 }}>
          <T style={{ fontFamily: fonts.bodyMedium }}>{medal.value} de {target} para {LEVELS[level].toLowerCase()}</T>
          <Bar progress={medal.value / target} />
          <T variant="soft">Vale {medalXp(level + 1)} XP.</T>
        </View>
      )}
      <View>
        {medal.steps.map((n, i) => <Level key={n} level={LEVELS[i]} text={medal.id === 'seguidas' ? `${n} seguidas` : n === 1 ? '1 vez' : `${n} vezes`} xp={medalXp(i + 1)} done={i < level} />)}
      </View>
      {!hasProfile && <T>Para ganhar medalhas, crie seu perfil em Amigos e participe de uma competição.</T>}
      <T variant="soft">As competições silenciosas não valem, porque a outra pessoa não sabe que está competindo. O resultado entra aqui algumas horas depois do fim, para dar tempo de todos sincronizarem.</T>
      <Button kind="secondary" label="Fechar" onPress={onClose} />
    </Sheet>
  );
}

function Bar({ progress }: { progress: number }) {
  return <View style={styles.lane}><View style={[styles.done, { width: `${Math.floor(progress * 100)}%` }]} /></View>;
}

function Level({ level, text, xp, done }: { level: string; text: string; xp: number; done: boolean }) {
  return (
    <View style={styles.level}>
      <T variant="number" style={{ minWidth: 60, fontSize: 22, lineHeight: 28, color: done ? colors.track : colors.inkSoft }}>{level}</T>
      <View style={{ flex: 1 }}>
        <T>{text[0].toUpperCase() + text.slice(1)}</T>
        <T variant="soft">{xp} XP</T>
      </View>
      {done ? <T style={{ fontFamily: fonts.bodyBold }}>Conquistado</T> : <T variant="soft">Ainda não</T>}
    </View>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  lane: { height: 12, backgroundColor: colors.line, borderRightWidth: 4, borderRightColor: colors.finish },
  done: { height: 12, backgroundColor: colors.track, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  level: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.line },
});
