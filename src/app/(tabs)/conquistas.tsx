import { Link, router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { EliteShelf, Medal, MedalShelf, Trophy, TrophyShelf } from '../../components/Awards';
import { LevelProgress } from '../../components/Level';
import { Sheet } from '../../components/Sheet';
import { streakLabel } from '../../components/Streak';
import { Button, Screen, T } from '../../components/ui';
import { achievements, eliteLevels, eliteTrophies, families, trophyLevels, type Achievement } from '../../lib/achievements';
import { isEliteTrophy } from '../../lib/elite';
import { formatFullDate } from '../../lib/format';
import { LEVELS, medalLevels, medals, type Medal as MedalInfo } from '../../lib/medals';
import { useSocial } from '../../lib/social';
import { closest, latestAward, missing, type Latest } from '../../lib/shine';
import { useStore } from '../../lib/store';
import { missionXp, NO_HELPING, streakOf } from '../../lib/weekly';
import { medalXp, totalXp, trophyXp } from '../../lib/xp';
import { colors, fonts } from '../../theme';

/** O que a estante da Elite mostra para quem ainda não entrou: os lugares vazios. */
const NONE = {};

export default function Achievements() {
  // Qual troféu ou medalha está aberto fica no endereço, para o Perfil abrir direto nele.
  const { tipo } = useLocalSearchParams<{ tipo?: string }>();
  const { runs } = useStore();
  const { social, elite } = useSocial();
  const exclusive = eliteTrophies(runs);
  const all = [...achievements(runs, undefined, social?.invited.ran), ...(elite ? exclusive : [])];
  const next = closest(all);
  const own = eliteLevels(runs);
  const trophies = trophyLevels(runs, undefined, social?.invited.ran);
  const counted = Object.values({ ...trophies, ...(elite && own) });
  const contests = medals(social?.results ?? []);
  const levels = medalLevels(social?.results ?? []);
  const streak = streakOf(runs, new Date()).count;
  const family = tipo ? families([...all, ...(elite ? [] : exclusive)]).find((f) => f[0].family === tipo) : undefined;
  const medal = contests.find((m) => m.id === tipo);
  const open = (next?: string) => router.setParams({ tipo: next });
  const eliteShelf = (
    <View style={{ gap: 10 }}>
      <EliteShelf levels={elite ? own : NONE} onPick={open} bleed />
      {elite === false && <T variant="soft">Só quem é da Elite ganha estes. <Link href="/elite" style={styles.inline}>Ver como entrar</Link></T>}
    </View>
  );
  return (
    <Screen
      title="Conquistas" back={false} tab
      hero={<Podium latest={latestAward(all, contests)} won={counted.filter((n) => n > 0).length} of={counted.length} onPick={open} />}>
      {next.length > 0 && (
        <View style={{ gap: 10 }}>
          <T variant="heading">{next[0].progress > 0 ? 'Na reta final' : 'Por onde começar'}</T>
          <View style={styles.lanes}>{next.map((a) => <NextTrophy key={a.id} trophy={a} onPress={() => open(a.family)} />)}</View>
        </View>
      )}
      <LevelProgress xp={totalXp(trophies, levels, missionXp(runs, social?.missions ?? NO_HELPING, new Date()))} />
      {elite && eliteShelf}
      <TrophyShelf levels={trophies} onPick={open} bleed />
      <MedalShelf levels={levels} onPick={open} bleed />
      {!elite && eliteShelf}
      <View style={{ gap: 8 }}>
        {streak > 0 && <Link href="/sequencia" style={styles.link}>{`${streak} ${streakLabel(streak)}`}</Link>}
        <T variant="soft">Toque em um troféu ou medalha para ver o que falta. Troféus contam só corridas gravadas com GPS, e medalhas, só competições com GPS em que os dois lados aceitaram.</T>
      </View>
      {family && <TrophySheet levels={family} locked={elite !== true && isEliteTrophy(family[0].family)} onClose={() => open()} />}
      {medal && <MedalSheet medal={medal} hasProfile={Boolean(social?.profile)} onClose={() => open()} />}
    </Screen>
  );
}

/** O topo: a conquista mais nova, no centro da pista. */
function Podium({ latest, won, of, onPick }: { latest: Latest | null; won: number; of: number; onPick: (id: string) => void }) {
  const insets = useSafeAreaInsets();
  const framed = useWindowDimensions().width >= 600;
  const focused = useIsFocused();
  const plate = (
    <>
      <View style={styles.award}>
        {latest?.kind === 'medalha'
          ? <Medal id={latest.id} level={latest.step} size={236} stage="ink" />
          : <Trophy id={latest?.id ?? 'Largada'} level={latest?.step ?? 0} size={236} stage="ink" />}
      </View>
      <View style={styles.plate}>
        <T maxFontSizeMultiplier={1.2} style={styles.plateName}>{latest?.name ?? 'Seu primeiro troféu'}</T>
        <T style={styles.plateText}>{latest?.why ?? 'Grave uma corrida com GPS para ganhar.'}</T>
        {latest?.when && <T style={styles.plateText}>{latest.when}</T>}
      </View>
    </>
  );
  return (
    <View style={[styles.podium, framed ? styles.framed : { paddingTop: insets.top + 14 }]}>
      {focused && !framed && <StatusBar style="light" />}
      <View style={styles.floor}>
        <Svg width="100%" height="100%" viewBox="0 0 390 178" preserveAspectRatio="none" aria-hidden>
          <Path d="M0 2.500H390M127 0L-145 178M161 0L25 178M195 0V178M229 0L365 178M263 0L535 178" fill="none" stroke={colors.nightLane} strokeWidth={5} />
        </Svg>
      </View>
      <View style={styles.podiumHead}>
        <T variant="title" accessibilityRole="header" style={{ color: colors.surface }}>Conquistas</T>
        <T style={{ fontFamily: fonts.bodyBold, color: colors.surface }}>{won} de {of} troféus</T>
      </View>
      {latest
        ? <Pressable accessibilityRole="button" accessibilityLabel={`Conquista mais nova: ${latest.name}. ${latest.why}${latest.when ? `, em ${latest.when}` : ''}`} onPress={() => onPick(latest.id)} style={styles.center}>{plate}</Pressable>
        : <View style={styles.center}>{plate}</View>}
    </View>
  );
}

/** Uma raia até a linha de chegada, com o troféu esperando do outro lado. */
function NextTrophy({ trophy, onPress }: { trophy: Achievement; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Próximo: ${trophy.label}. ${missing(trophy)}`} onPress={onPress} style={({ pressed }) => [styles.next, pressed && { opacity: 0.8 }]}>
      <View style={styles.nextLane}>
        <View style={[styles.nextDone, { width: `${Math.floor(trophy.progress * 100)}%` }]} />
        <T style={styles.nextName}>{trophy.label}</T>
        <T style={styles.nextText}>{missing(trophy)}</T>
      </View>
      <View style={styles.nextPrize}><Trophy id={trophy.family} level={0} size={62} /></View>
    </Pressable>
  );
}

function TrophySheet({ levels, locked, onClose }: { levels: Achievement[]; locked: boolean; onClose: () => void }) {
  const best = locked ? undefined : levels.findLast((a) => a.done);
  const { family } = levels[0];
  const xp = (step: number) => (isEliteTrophy(family) ? null : trophyXp(step));
  const next = levels.find((a) => !a.done);
  const title = best?.label ?? levels[0].family;
  return (
    <Sheet label={title} onClose={onClose}>
      <View style={styles.head}>
        <Trophy id={levels[0].family} level={best?.step ?? 0} size={104} />
        <View style={{ flex: 1 }}>
          <T variant="title">{title}</T>
          <T variant="soft">{locked ? 'Troféu da Elite' : !best ? 'Ainda não conquistado' : best.run ? `Conquistado em ${formatFullDate(best.run.startedAt)}` : 'Conquistado'}</T>
        </View>
      </View>
      {locked ? (
        <View style={{ gap: 8 }}>
          <T style={{ fontFamily: fonts.bodyMedium }}>{levels[0].detail}</T>
          <T variant="soft">As corridas que você já gravou contam assim que você entrar na Elite.</T>
        </View>
      ) : next ? (
        <View style={{ gap: 8 }}>
          <T style={{ fontFamily: fonts.bodyMedium }}>{best ? 'Próximo' : 'Primeiro'}: {next.label}. {next.detail}</T>
          <Bar progress={next.progress} />
          <T variant="soft">{next.left ? `Falta: ${next.left}. ` : ''}{xp(next.step) === null ? 'Os troféus da Elite não valem XP.' : `Vale ${xp(next.step)} XP.`}</T>
        </View>
      ) : <T style={{ fontFamily: fonts.bodyMedium }}>Você completou todos os níveis.</T>}
      <View>
        {levels.map((a) => <Level key={a.id} level={a.level} text={a.short} xp={xp(a.step)} done={a.done && !locked} />)}
      </View>
      {(locked || family === 'Pelotão') && (
        <Button label={family === 'Pelotão' ? 'O que o Pelotão II libera' : 'Conhecer a Elite'} onPress={() => { onClose(); router.push('/elite'); }} />
      )}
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
        <Medal id={medal.id} level={level} size={104} />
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

function Level({ level, text, xp, done }: { level: string; text: string; xp: number | null; done: boolean }) {
  return (
    <View style={styles.level}>
      <T variant="number" style={{ minWidth: 60, fontSize: 22, lineHeight: 28, color: done ? colors.track : colors.inkSoft }}>{level}</T>
      <View style={{ flex: 1 }}>
        <T>{text[0].toUpperCase() + text.slice(1)}</T>
        {xp !== null && <T variant="soft">{xp} XP</T>}
      </View>
      {done ? <T style={{ fontFamily: fonts.bodyBold }}>Conquistado</T> : <T variant="soft">Ainda não</T>}
    </View>
  );
}

const styles = StyleSheet.create({
  podium: { overflow: 'hidden', paddingHorizontal: 20, paddingBottom: 26, backgroundColor: colors.ink },
  framed: { marginTop: 20, paddingTop: 20, borderRadius: 24 },
  podiumHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12 },
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 178 },
  center: { alignItems: 'center' },
  award: { paddingTop: 14 },
  plate: { alignItems: 'center', marginTop: 14, paddingHorizontal: 22, paddingVertical: 12, backgroundColor: colors.finish },
  plateName: { fontFamily: fonts.number, fontSize: 38, lineHeight: 42, textAlign: 'center' },
  plateText: { fontSize: 15, lineHeight: 21, textAlign: 'center' },
  lanes: { marginHorizontal: -20, gap: 5 },
  next: { flexDirection: 'row', backgroundColor: colors.track },
  nextLane: { flex: 1, minHeight: 66, justifyContent: 'center', paddingLeft: 20, paddingRight: 10, paddingVertical: 9, borderRightWidth: 7, borderRightColor: colors.finish },
  nextDone: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: colors.trackDeep },
  nextName: { fontFamily: fonts.bodyBold, fontSize: 17, color: colors.surface },
  nextText: { fontSize: 15, lineHeight: 20, color: colors.surface },
  nextPrize: { width: 76, alignItems: 'center', justifyContent: 'center' },
  link: { color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 10 },
  inline: { color: colors.track, fontFamily: fonts.bodyBold },
  head: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  lane: { height: 12, backgroundColor: colors.line, borderRightWidth: 4, borderRightColor: colors.finish },
  done: { height: 12, backgroundColor: colors.track, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  level: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.line },
});
