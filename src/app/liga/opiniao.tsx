import { useState } from 'react';
import { View } from 'react-native';

import { NeedsSocial } from '../../components/NeedsSocial';
import { Button, ErrorText, Field, goBack, Screen, T } from '../../components/ui';
import { MAX_OPINION } from '../../lib/league';
import { useAction, useSocial } from '../../lib/social';

export default function LeagueOpinion() {
  const { social } = useSocial();
  const { run, busy, error } = useAction();
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  if (!social?.profile) return <NeedsSocial />;
  return (
    <Screen title="Contar o que achei">
      <T variant="title" accessibilityRole="header">Contar o que achei</T>
      {sent ? (
        <>
          <T accessibilityLiveRegion="polite">Mensagem enviada. Obrigado por ajudar a melhorar a liga.</T>
          <Button label="Voltar" onPress={goBack} />
        </>
      ) : (
        <>
          <T>A liga está em teste, e sua opinião ajuda a decidir o que muda. A pontuação está justa? Faltou alguma coisa? Algo confundiu você?</T>
          <Field label="Sua mensagem" value={text} onChangeText={setText} multiline maxLength={MAX_OPINION} />
          <ErrorText>{error}</ErrorText>
          <View style={{ gap: 8 }}>
            <Button label="Enviar" disabled={busy || text.trim() === ''} onPress={() => void run({ action: 'sendOpinion', text }, () => setSent(true))} />
            <T variant="soft">Quem cuida do app recebe a mensagem com seu nome e seu @. As outras pessoas da liga não veem.</T>
          </View>
        </>
      )}
    </Screen>
  );
}
