import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '../components/Avatar';
import { Celebration } from '../components/Celebration';
import { eliteOnly } from '../components/EliteOnly';
import { Button, Choices, Screen, T } from '../components/ui';
import { ScenePreview } from '../components/WeekScene';
import { prizeOf } from '../lib/celebrate';
import { changeLook, PARTIES, SCENES, useLook } from '../lib/look';
import { useSocial } from '../lib/social';
import { useCelebrationSound } from '../lib/useSetting';
import { colors, fonts } from '../theme';

const EXAMPLE = prizeOf('trofeu', 'Aurora', 3);

function Visual() {
  const { social } = useSocial();
  const look = useLook(true);
  const [sound] = useCelebrationSound();
  const [showing, setShowing] = useState(false);
  const close = () => setShowing(false);
  const profile = social?.profile;
  return (
    <Screen title="Visual exclusivo">
      <T variant="title" accessibilityRole="header">Visual exclusivo</T>
      <View style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Cena do Início">
        <T variant="heading">Cena do Início</T>
        <View style={styles.scenes}>
          {SCENES.map(({ value, label }) => {
            const checked = value === look.scene;
            return (
              <Pressable
                key={value} accessibilityRole="radio" accessibilityState={{ checked }} aria-checked={checked} accessibilityLabel={label}
                onPress={() => changeLook({ ...look, scene: value })} style={styles.scene}>
                <View style={[styles.frame, checked && { borderColor: colors.track }]}><View style={StyleSheet.absoluteFill}><ScenePreview scene={value} /></View></View>
                <T style={[styles.name, checked && { color: colors.track, fontFamily: fonts.bodyBold }]}>{label}</T>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={{ gap: 12 }}>
        <Choices label="Comemoração" options={PARTIES} value={look.party} onChange={(party) => changeLook({ ...look, party })} />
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
      <T variant="soft">A cena e a comemoração valem só neste aparelho.</T>
      {showing && EXAMPLE && <Celebration prizes={[EXAMPLE]} sound={sound} party={look.party} onClose={close} onShare={close} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  scenes: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  scene: { flexGrow: 1, flexBasis: '45%', gap: 6 },
  frame: { width: '100%', aspectRatio: 1.25, borderRadius: 16, borderWidth: 4, borderColor: colors.line, overflow: 'hidden' },
  name: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
});

export default eliteOnly(Visual);
