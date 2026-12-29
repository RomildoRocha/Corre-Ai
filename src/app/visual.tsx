import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '../components/Avatar';
import { Celebration } from '../components/Celebration';
import { eliteOnly } from '../components/EliteOnly';
import { Button, Choices, ErrorText, Screen, T } from '../components/ui';
import { ScenePreview } from '../components/WeekScene';
import { prizeOf } from '../lib/celebrate';
import { changeLook, PARTIES, SCENES, useLook } from '../lib/look';
import { useSession } from '../lib/session';
import { useSocial } from '../lib/social';
import { useCelebrationSound } from '../lib/useSetting';
import { restart, saveTheme } from '../lib/start-theme';
import { colors, fonts, PALETTES, THEME, type SceneName } from '../theme';

const EXAMPLE = prizeOf('trofeu', 'Aurora', 3);

function Visual() {
  const { social } = useSocial();
  const look = useLook(true);
  const [sound] = useCelebrationSound();
  const [showing, setShowing] = useState(false);
  const [picked, setPicked] = useState<SceneName>(THEME);
  const [error, setError] = useState<string | null>(null);
  const { rec } = useSession();
  const close = () => setShowing(false);
  function apply() {
    try {
      saveTheme(picked);
    } catch {
      return setError('Não foi possível guardar o visual neste aparelho.');
    }
    restart().catch(() => setError('Visual guardado. Feche o app e abra de novo para ver as cores.'));
  }
  const profile = social?.profile;
  return (
    <Screen title="Visual exclusivo">
      <T variant="title" accessibilityRole="header">Visual exclusivo</T>
      <View style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Cores do app">
        <T variant="heading">Cores do app</T>
        <T variant="soft">Mudam a cena do Início, os botões, os gráficos, os troféus e as imagens que você compartilha.</T>
        <View style={styles.scenes}>
          {SCENES.map(({ value, label }) => {
            const checked = value === picked;
            return (
              <Pressable
                key={value} accessibilityRole="radio" accessibilityState={{ checked }} aria-checked={checked} accessibilityLabel={label}
                onPress={() => { setPicked(value); setError(null); }} style={styles.scene}>
                <View style={[styles.frame, checked && { borderColor: colors.track }]}><View style={StyleSheet.absoluteFill}><ScenePreview scene={value} /></View></View>
                <T style={[styles.name, checked && { color: colors.track, fontFamily: fonts.bodyBold }]}>{label}</T>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Sample scene={picked} />
      <ErrorText>{error}</ErrorText>
      {rec.status !== 'idle'
        ? <T variant="soft">Termine a corrida para trocar as cores.</T>
        : picked !== THEME && <Button label={`Usar ${SCENES.find((s) => s.value === picked)?.label} no app inteiro`} onPress={apply} />}
      <View style={{ gap: 12 }}>
        <Choices label="Comemoração" options={PARTIES} value={look.party} onChange={(party) => changeLook({ party })} />
        <Button kind="secondary" label="Ver um exemplo" onPress={() => setShowing(true)} />
      </View>
      {profile && (
        <View style={{ gap: 8 }}>
          <T variant="heading">Moldura dourada</T>
          <View style={styles.row}>
            <Avatar name={profile.name} photo={profile.photo} elite size={84} />
            <T style={{ flex: 1 }}>Ela já está em volta da sua foto e aparece para quem pode ver o seu perfil.</T>
          </View>
        </View>
      )}
      <View style={{ gap: 4 }}>
        <T variant="heading">Imagens das corridas</T>
        <T>Ao compartilhar uma corrida, você tem os fundos Raia de ouro, Montanha e Estádio e o modelo Número de peito.</T>
      </View>
      <T variant="soft">As cores e a comemoração valem só neste aparelho.</T>
      {showing && EXAMPLE && <Celebration prizes={[EXAMPLE]} sound={sound} party={look.party} onClose={close} onShare={close} />}
    </Screen>
  );
}

/** Um pedaço do app com as cores que a pessoa está olhando, antes de trocar tudo. */
function Sample({ scene }: { scene: SceneName }) {
  const c = PALETTES[scene];
  return (
    <View aria-hidden style={[styles.sample, { backgroundColor: c.background, borderColor: c.line }]}>
      <T style={[styles.sampleNumber, { color: c.ink }]}>12,4 km</T>
      <T style={{ color: c.inkSoft }}>Assim ficam as telas</T>
      <View style={styles.bars}>
        {[0.35, 0.6, 0.45, 0.8, 0.55, 1].map((h, i) => <View key={i} style={{ flex: 1, height: 56 * h, borderRadius: 4, backgroundColor: i === 5 ? c.track : c.trackSoft }} />)}
      </View>
      <View style={[styles.sampleButton, { backgroundColor: c.track }]}><T style={{ color: c.surface, fontFamily: fonts.bodyBold }}>Correr</T></View>
    </View>
  );
}

const styles = StyleSheet.create({
  sample: { gap: 6, padding: 18, borderRadius: 22, borderWidth: 1.5 },
  sampleNumber: { fontFamily: fonts.number, fontSize: 40, lineHeight: 44 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 56, marginVertical: 6 },
  sampleButton: { alignItems: 'center', paddingVertical: 13, borderRadius: 26 },
  scenes: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  scene: { flexGrow: 1, flexBasis: '45%', gap: 6 },
  frame: { width: '100%', aspectRatio: 1.25, borderRadius: 16, borderWidth: 4, borderColor: colors.line, overflow: 'hidden' },
  name: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
});

export default eliteOnly(Visual);
