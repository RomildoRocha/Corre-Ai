import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { GoogleButton } from '../components/GoogleButton';
import { Button, ErrorText, Screen, T } from '../components/ui';
import { ApiError } from '../lib/api';
import { enterWithGoogle } from '../lib/google';
import { useStore } from '../lib/store';

/** No site, a resposta vem depois do #, que o navegador não manda para nenhum servidor. */
function tokenFromHash(): string | undefined {
  if (Platform.OS !== 'web') return undefined;
  return new URLSearchParams(window.location.hash.slice(1)).get('token') ?? undefined;
}

type Step = 'entering' | 'done' | 'ask' | 'failed';

const ERRORS: Record<string, string> = {
  other_google: 'As corridas deste aparelho já estão ligadas a outra conta Google. Entre com aquela conta.',
  google_failed: 'Este login não foi concluído ou passou do tempo. Tente de novo.',
  offline: 'Não foi possível falar com a nuvem. Confira a internet e tente de novo.',
};

/** Aonde o Google devolve a pessoa. Uma nova resposta com esta tela já aberta começa do zero. */
export default function Enter() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  return <Entering key={token ?? ''} answer={token} />;
}

function Entering({ answer }: { answer?: string }) {
  const [token] = useState(() => answer ?? tokenFromHash());
  const { runs, startSync, syncNow } = useStore();
  const [step, setStep] = useState<Step>(token ? 'entering' : 'failed');
  const [error, setError] = useState<string | null>(token ? null : 'Você não entrou com o Google.');
  const started = useRef(false);

  const enter = useCallback(async (join: boolean) => {
    if (!token) return;
    setStep('entering');
    setError(null);
    try {
      // Uma conta que esteja sendo criada agora termina antes, para não ocupar o lugar da que o Google abrir.
      await syncNow();
      const code = await enterWithGoogle(token, join);
      if (code) await startSync(code);
      else await syncNow();
      setStep('done');
    } catch (e) {
      const reason = e instanceof ApiError ? e.code : 'offline';
      if (reason === 'other_account') return setStep('ask');
      setError(ERRORS[reason] ?? ERRORS.offline);
      setStep('failed');
    }
  }, [token, startSync, syncNow]);

  useEffect(() => {
    if (started.current || !token) return;
    started.current = true;
    if (Platform.OS === 'web') window.history.replaceState(window.history.state, '', '/entrar');
    void Promise.resolve().then(() => enter(false));
  }, [enter, token]);

  const home = (label: string, kind?: 'secondary') => <Button kind={kind} label={label} onPress={() => router.replace('/')} />;
  const count = runs.length === 1 ? '1 corrida' : `${runs.length} corridas`;
  return (
    <Screen title="Entrar com o Google" back={false}>
      <T variant="title" accessibilityRole="header">{step === 'done' ? 'Pronto, você entrou' : step === 'ask' ? 'Juntar as corridas?' : 'Entrar com o Google'}</T>
      {step === 'entering' && <T variant="soft" accessibilityLiveRegion="polite">Buscando suas corridas</T>}
      {step === 'done' && (
        <>
          <T accessibilityLiveRegion="polite">
            {runs.length > 0 ? `Você tem ${count} na nuvem. As próximas serão guardadas sozinhas.` : 'Esta conta ainda não tem corridas. As que você gravar serão guardadas sozinhas.'} Em outro celular, é só entrar com a mesma conta Google.
          </T>
          {home('Ir para o início')}
        </>
      )}
      {step === 'ask' && (
        <>
          <T>
            Esta conta Google já guarda corridas de outra conta do Corre Aí. Se você juntar, as corridas das duas ficam em uma só. Se as duas tiverem perfil, fica o da conta Google, com os amigos dele.
          </T>
          <View style={{ gap: 12 }}>
            <Button label="Juntar" onPress={() => void enter(true)} />
            {home('Deixar como está', 'secondary')}
          </View>
        </>
      )}
      {step === 'failed' && (
        <>
          <ErrorText>{error}</ErrorText>
          <GoogleButton label="Tentar de novo" />
          {home('Ir para o início', 'secondary')}
        </>
      )}
    </Screen>
  );
}
