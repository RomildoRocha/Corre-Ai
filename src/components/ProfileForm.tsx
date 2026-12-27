import { useState } from 'react';
import { View } from 'react-native';

import { normalizeHandle, type Profile } from '../lib/compete';
import { useAction } from '../lib/social';
import { Button, Choices, ErrorText, Field, T } from './ui';

export function ProfileForm({ initial, onSaved }: { initial?: Profile; onSaved?: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [handle, setHandle] = useState(initial ? `@${initial.handle}` : '');
  const [silent, setSilent] = useState<'sim' | 'nao'>(initial?.allowSilent === false ? 'nao' : 'sim');
  const { run, busy, error, setError } = useAction();

  function save() {
    const clean = normalizeHandle(handle);
    if (name.trim() === '') return setError('Digite seu nome.');
    if (!clean) return setError('O @ precisa ter de 3 a 20 letras sem acento, números, ponto ou sublinhado.');
    return run({ action: 'saveProfile', handle: clean, name: name.trim(), allowSilent: silent === 'sim' }, onSaved);
  }

  return (
    <View style={{ gap: 20 }}>
      <Field label="Seu nome" value={name} onChangeText={setName} maxLength={40} autoComplete="name" />
      <Field label="Seu @" value={handle} onChangeText={setHandle} maxLength={21} autoCapitalize="none" autoCorrect={false} autoComplete="off" placeholder="@seunome" />
      <View style={{ gap: 8 }}>
        <Choices
          label="Permitir competição silenciosa?"
          options={[{ value: 'sim', label: 'Permitir' }, { value: 'nao', label: 'Não permitir' }]}
          value={silent} onChange={setSilent}
        />
        <T variant="soft">
          Se permitir, um amigo pode competir com os seus números sem avisar você. Se não, ele só compete por convite.
        </T>
      </View>
      <T variant="soft">
        Amigos que você aceitar veem seus totais de distância, tempo, ritmo e número de corridas. Trajetos, horários e anotações nunca aparecem para eles.
      </T>
      <ErrorText>{error}</ErrorText>
      <Button label={initial ? 'Salvar perfil' : 'Criar perfil'} disabled={busy} onPress={save} />
    </View>
  );
}
