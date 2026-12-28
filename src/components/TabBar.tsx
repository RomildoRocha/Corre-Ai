import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { useSession } from '../lib/session';
import { useSocial, waitingCount } from '../lib/social';
import { useBadgeSpace } from '../lib/useBadgeSpace';
import { colors, fonts } from '../theme';
import { Mark } from './Mark';
import { T } from './ui';

/** Quanto o botão Correr passa para cima da barra. */
const RISE = 26;

/** O menu fixo. Some na tela de gravação enquanto há uma corrida, para ninguém sair dela sem querer. */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const badge = useBadgeSpace();
  const { rec } = useSession();
  const { social } = useSocial();
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);

  const current = state.routes[state.index].name;
  if (typing || (current === 'gravar' && rec.status !== 'idle')) return null;
  const waiting = social ? waitingCount(social) : 0;

  return (
    <View style={styles.box} pointerEvents="box-none">
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 6) + badge }]} accessibilityRole="tablist">
        {state.routes.map((route, i) => {
          const selected = state.index === i;
          const label = descriptors[route.key].options.title ?? route.name;
          const main = route.name === 'gravar';
          const count = route.name === 'amigos' ? waiting : 0;
          const color = selected || main ? colors.track : colors.inkSoft;
          return (
            <Pressable
              key={route.key} accessibilityRole="tab" accessibilityState={{ selected }} aria-selected={selected}
              accessibilityLabel={count > 0 ? `${label}, ${count} ${count === 1 ? 'pedido' : 'pedidos'} para responder` : label}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!selected && !event.defaultPrevented) navigateToTab(route.key);
              }}
              style={[styles.tab, main && styles.mainTab]}>
              {main ? (
                <View style={styles.round}><Mark size={40} color={colors.surface} /></View>
              ) : (
                <View>
                  <Icon name={route.name} color={color} />
                  {count > 0 && <View style={styles.count}><T allowFontScaling={false} style={styles.countText}>{count}</T></View>}
                </View>
              )}
              <T maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.label, { color }, (selected || main) && { fontFamily: fonts.bodyBold }]}>{label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Icon({ name, color }: { name: string; color: string }) {
  const line = { fill: 'none', stroke: color, strokeWidth: 2.4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
  return (
    <Svg width={26} height={26} viewBox="0 0 26 26" aria-hidden>
      {name === 'index' && <Path {...line} d="M4 12L13 4l9 8v10h-6v-6h-6v6H4z" />}
      {name === 'amigos' && (
        <>
          <Circle {...line} cx={9} cy={9} r={4} />
          <Path {...line} d="M2 22c0-5 3-7 7-7s7 2 7 7M17 5a4 4 0 0 1 0 8M19 15.500c3 .8 5 3 5 6.500" />
        </>
      )}
      {name === 'conquistas' && (
        <Path {...line} d="M7 4h12v7c0 5-3 7-6 7s-6-2-6-7zM7 6H3c0 4 1 6 5 7M19 6h4c0 4-1 6-5 7M13 18v3M8 23h10" />
      )}
      {name === 'perfil' && (
        <>
          <Circle {...line} cx={13} cy={8} r={5} />
          <Path {...line} d="M4 23c0-6 4-8 9-8s9 2 9 8" />
        </>
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  // A área do botão que passa da barra fica dentro da caixa, senão o Android não recebe o toque nela.
  box: { marginTop: -RISE, paddingTop: RISE, width: '100%' },
  bar: {
    flexDirection: 'row', justifyContent: 'center', backgroundColor: colors.surface,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
  tab: { flex: 1, maxWidth: 130, minHeight: 62, alignItems: 'center', justifyContent: 'flex-end', gap: 3, paddingTop: 10, paddingBottom: 6 },
  mainTab: { marginTop: -RISE, paddingTop: 0 },
  round: {
    width: 62, height: 62, borderRadius: 31, borderWidth: 4, borderColor: colors.background,
    backgroundColor: colors.track, alignItems: 'center', justifyContent: 'center',
  },
  label: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 17 },
  count: {
    position: 'absolute', top: -6, right: -12, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.finish,
  },
  countText: { fontFamily: fonts.bodyBold, fontSize: 12, lineHeight: 16 },
});
