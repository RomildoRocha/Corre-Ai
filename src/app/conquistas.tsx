import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Choices, Screen, T } from '../components/ui';
import { achievements, currentStreak, families, type Achievement } from '../lib/achievements';
import { formatFullDate } from '../lib/format';
import { earnedCount, LEVELS, medals } from '../lib/medals';
import { useSocial } from '../lib/social';
import { useStore } from '../lib/store';
import { colors, fonts } from '../theme';

type Kind = 'particulares' | 'competicao';
const KINDS: { value: Kind; label: string }[] = [
  { value: 'particulares', label: 'Particulares' },
  { value: 'competicao', label: 'De competição' },
];
const LEVEL_COLORS = [colors.bronze, colors.silver, colors.finish];

export default function Achievements() {
  const { tipo } = useLocalSearchParams<{ tipo?: string }>();
  const [kind, setKind] = useState<Kind>(tipo === 'competicao' ? 'competicao' : 'particulares');
  return (
    <Screen title="Conquistas">
      <T variant="title" accessibilityRole="header">Conquistas</T>
      <Choices label="Tipo de conquista" options={KINDS} value={kind} onChange={setKind} />
      {kind === 'particulares' ? <Personal /> : <Contests />}
    </Screen>
  );
}

function Personal() {
  const { runs } = useStore();
  const all = achievements(runs);
  const streak = currentStreak(runs, new Date());
  return (
    <>
      <T variant="soft">{all.filter((a) => a.run).length} de {all.length}. Dependem só das suas corridas.</T>
      <View>
        <T variant="heading">
          {streak === 0 ? 'Comece uma sequência' : streak === 1 ? '1 semana na sequência' : `${streak} semanas seguidas correndo`}
        </T>
        <T variant="soft">Corra pelo menos uma vez por semana, de segunda a domingo, para manter a sequência.</T>
      </View>
      <View>
        {families(all).map((levels) => <Family key={levels[0].family} levels={levels} />)}
      </View>
    </>
  );
}

function Family({ levels }: { levels: Achievement[] }) {
  const [open, setOpen] = useState(false);
  const best = levels.findLast((a) => a.run);
  const next = levels.find((a) => !a.run);
  return (
    <View>
      <Row
        medal={best ? colors.finish : null} level={best?.level}
        label={best ? best.label : levels[0].family}
        detail={next ? `Próxima, ${next.label}: ${next.detail}` : 'Você completou todos os níveis.'}
        progress={next?.progress}
      />
      {open && (
        <View style={styles.levels}>
          {levels.map((a) => (
            <View key={a.id}>
              <T style={{ fontFamily: fonts.bodyMedium }}>{a.label}</T>
              <T variant="soft">{a.detail}{a.run ? ` Conquistada em ${formatFullDate(a.run.startedAt)}.` : ''}</T>
            </View>
          ))}
        </View>
      )}
      <Pressable
        accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${open ? 'Fechar' : 'Ver'} níveis de ${levels[0].family}`}
        onPress={() => setOpen(!open)} style={styles.toggle}
      >
        <T style={{ color: colors.track, fontFamily: fonts.bodyMedium }}>{open ? 'Fechar níveis' : `Ver os ${levels.length} níveis`}</T>
      </Pressable>
    </View>
  );
}

function Contests() {
  const { social } = useSocial();
  const all = medals(social?.results ?? []);
  return (
    <>
      <T variant="soft">
        {earnedCount(all)} de {all.length * LEVELS.length}. Cada medalha tem bronze, prata e ouro.
      </T>
      {!social?.profile && (
        <T>Para ganhar estas medalhas, crie seu perfil em Amigos e participe de uma competição.</T>
      )}
      <View>
        {all.map((m) => {
          const level = m.earned.length;
          const target = m.steps[level];
          return (
            <Row
              key={m.id} medal={level > 0 ? LEVEL_COLORS[level - 1] : null}
              label={level > 0 ? `${m.label}: ${LEVELS[level - 1].toLowerCase()}` : m.label}
              detail={m.detail}
              more={target === undefined
                ? `Você chegou ao nível máximo, com ${m.value}.`
                : `${m.value} de ${target} para ${LEVELS[level].toLowerCase()}`}
              progress={target === undefined ? undefined : m.value / target}
            />
          );
        })}
      </View>
      <T variant="soft">
        Valem as competições criadas com a opção Só com GPS. As silenciosas não valem, porque a outra pessoa não sabe que está
        competindo. O resultado entra aqui algumas horas depois do fim, para dar tempo de todos sincronizarem.
      </T>
    </>
  );
}

type RowProps = { medal: string | null; level?: string; label: string; detail: string; more?: string; progress?: number };

function Row({ medal, level, label, detail, more, progress }: RowProps) {
  return (
    <View style={styles.row}>
      <Medal color={medal} level={level} />
      <View style={{ flex: 1, gap: 6 }}>
        <View>
          <T style={{ fontFamily: fonts.bodyMedium }}>{label}</T>
          <T variant="soft">{detail}</T>
        </View>
        {progress !== undefined && (
          <View style={styles.lane}>
            <View style={[styles.done, { width: `${Math.floor(progress * 100)}%` }]} />
          </View>
        )}
        {more && <T variant="soft">{more}</T>}
      </View>
    </View>
  );
}

function Medal({ color, level }: { color: string | null; level?: string }) {
  return (
    <View>
      <Svg width={40} height={48} viewBox="0 0 40 48">
        <Path d="M10 2h20l-6 18h-8z" fill={color ? colors.track : colors.trackEmpty} />
        <Circle cx={20} cy={31} r={14} fill={color ?? colors.background} stroke={color ? colors.track : colors.trackEmpty} strokeWidth={3} />
      </Svg>
      {level && <T aria-hidden allowFontScaling={false} style={styles.level}>{level}</T>}
    </View>
  );
}

const styles = StyleSheet.create({
  level: { position: 'absolute', top: 21, width: 40, textAlign: 'center', fontFamily: fonts.number, fontSize: 16, lineHeight: 20 },
  levels: { gap: 12, paddingLeft: 54, paddingBottom: 4 },
  toggle: { marginLeft: 54, minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  lane: { height: 8, borderRadius: 4, backgroundColor: colors.line },
  done: { height: 8, borderRadius: 4, backgroundColor: colors.track },
});
