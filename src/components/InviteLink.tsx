import { useState } from 'react';
import { Linking, View } from 'react-native';

import { isElite } from '../lib/elite';
import type { Profile, Social } from '../lib/compete';
import { useAction } from '../lib/social';
import { inviteUrl, shareText } from '../lib/share';
import { Button, ConfirmButton, ErrorText, T } from './ui';

export function InviteLink({ profile, code, invited, canRenew = false }: {
  profile: Profile; code: string; invited: Social['invited']; canRenew?: boolean;
}) {
  const renew = useAction();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const text = `Corre comigo no Corre Aí: ${inviteUrl(profile.handle, code)}`;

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
            : 'Quem criar o perfil pelo seu link vira seu amigo na hora. Envie só para quem você quer por perto.'}
        </T>
      </View>
      {profile.visibility !== 'private' && (
        <>
          {invited.joined > 0 && (
            <T>
              {invited.joined === 1 ? '1 pessoa entrou' : `${invited.joined} pessoas entraram`} pelo seu convite. {invited.ran === 1 ? '1 já somou' : `${invited.ran} já somaram`} 1 km com GPS e {invited.ran === 1 ? 'conta' : 'contam'} para o troféu Pelotão{isElite(invited.ran) ? '' : ' e para a Elite'}.
            </T>
          )}
          <Button
            label="Convidar pelo WhatsApp"
            onPress={() => { Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`).catch(() => setError('Não foi possível abrir o WhatsApp.')); }}
          />
          <Button kind="secondary" label={copied ? 'Link copiado' : 'Compartilhar o link de outro jeito'} onPress={share} />
          <ErrorText>{error ?? renew.error}</ErrorText>
          {canRenew && (
            <ConfirmButton
              quiet label="Meu link caiu em mãos erradas" confirm="Trocar"
              question="Trocar por um link novo? O link e os QR codes que você já enviou deixam de funcionar. Seus amigos e quem já entrou pelo seu convite continuam."
              onConfirm={() => void renew.run({ action: 'renewInvite' })}
            />
          )}
        </>
      )}
    </View>
  );
}
