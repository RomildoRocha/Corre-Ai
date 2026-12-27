import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { achievements, families, type Levels } from '../lib/achievements';
import { LEVELS, medals } from '../lib/medals';
import { colors, fonts } from '../theme';
import { T } from './ui';

const MEDAL_COLORS = [colors.bronze, colors.silver, colors.finish];
/** Tudo o que existe para ganhar. Um tipo novo entra na estante sozinho. */
const TROPHIES = families(achievements([]));
const MEDALS = medals([]);

/** Sem nível, o lugar fica vazio. */
export function Trophy({ level }: { level?: string }) {
  const line = level ? colors.track : colors.trackEmpty;
  const fill = level ? colors.finish : colors.background;
  return (
    <View style={styles.icon}>
      <Svg width={48} height={48} viewBox="0 0 48 48">
        <Path d="M12 9H4c0 9 3 13 10 14M36 9h8c0 9-3 13-10 14" fill="none" stroke={line} strokeWidth={3} />
        <Path d="M24 32v7M14 43h20" stroke={line} strokeWidth={5} />
        <Path d="M11 4h26v13c0 10-5 16-13 16S11 27 11 17z" fill={fill} stroke={line} strokeWidth={3} />
      </Svg>
      {level && <T aria-hidden allowFontScaling={false} style={styles.level}>{level}</T>}
    </View>
  );
}

/** De 0, sem medalha, a 3, ouro. */
export function Medal({ level }: { level: number }) {
  const line = level > 0 ? colors.track : colors.trackEmpty;
  return (
    <View style={styles.icon}>
      <Svg width={40} height={48} viewBox="0 0 40 48">
        <Path d="M10 2h20l-6 18h-8z" fill={line} />
        <Circle cx={20} cy={31} r={14} fill={MEDAL_COLORS[level - 1] ?? colors.background} stroke={line} strokeWidth={3} />
      </Svg>
    </View>
  );
}

/** Um lugar fixo para cada troféu que existe, sempre na mesma ordem. Null enquanto carrega. */
export function TrophyShelf({ levels }: { levels: Levels | null }) {
  return (
    <View style={styles.shelf}>
      <T variant="heading">Troféus</T>
      <View style={styles.grid}>
        {TROPHIES.map((goals) => {
          const best = goals[(levels?.[goals[0].family] ?? 0) - 1];
          return (
            <Slot
              key={goals[0].family} width="25%" name={goals[0].family}
              caption={best?.short ?? (levels ? 'ainda não' : ' ')} label={best && `${best.label}, ${best.short}`}
              icon={<Trophy level={best?.level} />}
            />
          );
        })}
      </View>
    </View>
  );
}

export function MedalShelf({ levels }: { levels: Record<string, number> | null }) {
  return (
    <View style={styles.shelf}>
      <T variant="heading">Medalhas de competição</T>
      <View style={styles.grid}>
        {MEDALS.map((m) => {
          const level = levels?.[m.id] ?? 0;
          return (
            <Slot
              key={m.id} width="33.33%" name={m.label}
              caption={LEVELS[level - 1]?.toLowerCase() ?? (levels ? 'ainda não' : ' ')} icon={<Medal level={level} />}
            />
          );
        })}
      </View>
    </View>
  );
}

type SlotProps = { width: `${number}%`; name: string; caption: string; label?: string; icon: React.ReactNode; };

function Slot({ width, name, caption, label, icon }: SlotProps) {
  return (
    <View accessible accessibilityLabel={label ?? `${name}, ${caption}`} style={[styles.slot, { width }]}>
      {icon}
      <T style={styles.name}>{name}</T>
      <T variant="soft" style={styles.caption}>{caption}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  shelf: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 20 },
  slot: { alignItems: 'center', paddingHorizontal: 2 },
  icon: { width: 48, alignItems: 'center' },
  level: { position: 'absolute', top: 7, width: 48, textAlign: 'center', fontFamily: fonts.number, fontSize: 18, lineHeight: 22 },
  name: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 20, textAlign: 'center', paddingTop: 6 },
  caption: { fontSize: 13, lineHeight: 17, textAlign: 'center' },
});
