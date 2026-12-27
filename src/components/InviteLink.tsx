import { useState } from 'react';
import { Linking, View } from 'react-native';

import type { Profile } from '../lib/compete';
import { shareText, siteUrl } from '../lib/share';
import { Button, ErrorText, T } from './ui';

export function InviteLink({ profile }: { profile: Profile }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const text = `Corre comigo no Corre Aí: ${siteUrl()}/convite/${profile.handle}`;

  function share() {
    setError(null);
    shareText(text).then(
      (how) => setCopied(how === 'copied'),
      (e: unknown) => {
        // Fechar a lista de aplicativos não é erro.
        if (!(e instanceof Error && e.name === 'AbortError')) setError('Não foi possível compartilhar o link.');
      },
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <T variant="heading">Chamar alguém para o app</T>
        <T variant="soft">
          {profile.visibility === 'private'
            ? 'Seu perfil não aparece para ninguém, então o link de convite não funciona. Para usar, mude quem pode encontrar você em Editar perfil.'
            : 'Envie seu link. A pessoa cria um perfil e já pode pedir sua amizade.'}
        </T>
      </View>
      {profile.visibility !== 'private' && (
        <>
          <Button
            label="Convidar pelo WhatsApp"
            onPress={() => { Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`).catch(() => setError('Não foi possível abrir o WhatsApp.')); }}
          />
          <Button kind="secondary" label={copied ? 'Link copiado' : 'Compartilhar o link de outro jeito'} onPress={share} />
          <ErrorText>{error}</ErrorText>
        </>
      )}
    </View>
  );
}
