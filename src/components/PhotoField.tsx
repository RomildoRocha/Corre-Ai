import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Profile } from '../lib/compete';
import { pickPhoto } from '../lib/photo';
import { useAction, useSocial } from '../lib/social';
import { Avatar } from './Avatar';
import { Button, ErrorText, T } from './ui';

/** Troca na hora, sem esperar o botão de salvar o perfil. */
export function PhotoField({ profile }: { profile: Profile }) {
  const { elite } = useSocial();
  const { run, busy, error, setError } = useAction();
  const [reading, setReading] = useState(false);
  const waiting = busy || reading;

  async function choose() {
    setError(null);
    setReading(true);
    const image = await pickPhoto().catch(() => undefined);
    setReading(false);
    if (image === undefined) return setError('Não foi possível abrir essa foto. Tente com outra.');
    if (image !== null) await run({ action: 'setPhoto', image });
  }

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.row}>
        <Avatar name={profile.name} photo={profile.photo} elite={elite === true} size={104} />
        <View style={{ flex: 1, gap: 8 }}>
          <Button kind="secondary" label={waiting ? 'Enviando' : profile.photo ? 'Trocar foto' : 'Escolher foto'} disabled={waiting} onPress={() => void choose()} />
          {profile.photo && <Button kind="danger" label="Remover foto" disabled={waiting} onPress={() => void run({ action: 'setPhoto', image: null })} />}
        </View>
      </View>
      <T variant="soft">A foto muda na hora. Quem pode ver, você escolhe mais abaixo.</T>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 16 } });
