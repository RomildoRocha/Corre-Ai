import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { normalizeHandle, VISIBILITIES, type PlaceVisibility, type Profile, type Visibility } from '../lib/compete';
import { useAction } from '../lib/social';
import { clearInvite, loadInvite, type PendingInvite } from '../lib/storage';
import { colors, fonts } from '../theme';
import { Button, Choices, ErrorText, Field, T } from './ui';

export function ProfileForm({ initial, onSaved }: { initial?: Profile; onSaved?: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [handle, setHandle] = useState(initial ? `@${initial.handle}` : '');
  const [visibility, setVisibility] = useState<Visibility>(initial?.visibility ?? 'public');
  const [city, setCity] = useState(initial?.city ?? '');
  const [state, setState] = useState(initial?.state ?? '');
  const [placeVisibility, setPlaceVisibility] = useState<PlaceVisibility>(initial?.placeVisibility ?? 'friends');
  const [photoVisibility, setPhotoVisibility] = useState<PlaceVisibility>(initial?.photoVisibility ?? 'friends');
  const [silent, setSilent] = useState<'sim' | 'nao'>(initial?.allowSilent === false ? 'nao' : 'sim');
  const { run, busy, error, setError } = useAction();
  const [invite, setInvite] = useState<PendingInvite | null>(null);
  const isNew = !initial;

  // Quem chegou por um convite pode criar o perfil em outra tela ou em outro dia.
  useEffect(() => {
    if (!isNew) return undefined;
    let current = true;
    loadInvite().then((found) => { if (current) setInvite(found); }, () => undefined);
    return () => { current = false; };
  }, [isNew]);

  function save() {
    const clean = normalizeHandle(handle);
    if (name.trim() === '') return setError('Digite seu nome.');
    if (!clean) return setError('O @ precisa ter de 3 a 20 letras sem acento, números, ponto ou sublinhado.');
    return run({
      action: 'saveProfile', handle: clean, name: name.trim(), allowSilent: silent === 'sim',
      visibility, city: city.trim(), state: state.trim(), placeVisibility, photoVisibility, ...(invite && { invite: invite.code }),
    }, () => {
      if (invite) void clearInvite().catch(() => undefined);
      onSaved?.();
    });
  }

  return (
    <View style={{ gap: 24 }}>
      <Field label="Seu nome" value={name} onChangeText={setName} maxLength={40} autoComplete="name" />
      <Field label="Seu @" value={handle} onChangeText={setHandle} maxLength={21} autoCapitalize="none" autoCorrect={false} autoComplete="off" placeholder="@seunome" />
      <View style={{ gap: 8 }}>
        <Choices label="Quem pode encontrar você?" options={VISIBILITIES} value={visibility} onChange={setVisibility} />
        <T variant="soft" accessibilityLiveRegion="polite">{VISIBILITIES.find((v) => v.value === visibility)?.detail}</T>
      </View>
      {initial && (
        <View style={{ gap: 8 }}>
          <Choices
            label="Quem vê sua foto?"
            options={[{ value: 'friends', label: 'Só amigos' }, { value: 'everyone', label: 'Todos' }]}
            value={photoVisibility} onChange={setPhotoVisibility}
          />
          <T variant="soft" accessibilityLiveRegion="polite">
            {photoVisibility === 'friends' ? 'Quem ainda não é seu amigo vê só a inicial do seu nome.' : 'Aparece também para quem encontrar você na busca ou receber um pedido seu.'}
          </T>
        </View>
      )}
      <Field label="Cidade (opcional)" value={city} onChangeText={setCity} maxLength={40} />
      <Field label="Estado (opcional)" value={state} onChangeText={setState} maxLength={40} />
      <View style={{ gap: 8 }}>
        <Choices
          label="Quem vê sua cidade e seu estado?"
          options={[{ value: 'friends', label: 'Só amigos' }, { value: 'everyone', label: 'Todos' }]}
          value={placeVisibility} onChange={setPlaceVisibility}
        />
        <T variant="soft" accessibilityLiveRegion="polite">
          {placeVisibility === 'friends'
            ? 'Aparecem só para quem já é seu amigo.'
            : 'Aparecem para quem encontrar você na busca ou receber um pedido seu.'}
        </T>
      </View>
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
        Só os amigos que você aceitar, e quem entrar em um grupo com você, veem seus totais de distância, tempo, ritmo e número de corridas. Trajetos, horários e anotações nunca aparecem para ninguém.{' '}
        <Link href="/privacidade" style={{ color: colors.track, fontFamily: fonts.bodyBold }}>Privacidade e termos de uso</Link>
      </T>
      {invite && <T>Você chegou pelo convite de @{invite.handle}. Ao criar o perfil, vocês viram amigos.</T>}
      <ErrorText>{error}</ErrorText>
      <Button label={initial ? 'Salvar perfil' : 'Criar perfil'} disabled={busy} onPress={save} />
    </View>
  );
}
