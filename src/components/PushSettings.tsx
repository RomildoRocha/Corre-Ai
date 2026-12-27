import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { currentDevice, pushStatus, turnOff, turnOn, type PushStatus } from '../lib/push';
import { useAction, useSocial } from '../lib/social';
import { Button, ErrorText, T } from './ui';

const HELP: Partial<Record<PushStatus, string>> = {
  install:
    'No iPhone, instale o app primeiro: abra o site no Safari, toque em Compartilhar e em "Adicionar à Tela de Início". Depois abra o Corre Aí pelo ícone e volte aqui. Se ele abrir vazio, use o código de sincronização em Ajustes.',
  blocked: Platform.OS === 'web'
    ? 'As notificações do Corre Aí estão bloqueadas neste aparelho. Libere nas configurações do navegador, nas permissões deste site, e abra esta tela de novo.'
    : 'As notificações do Corre Aí estão bloqueadas. Libere nas configurações do celular, em Aplicativos, Corre Aí, Notificações, e abra esta tela de novo.',
  unsupported: 'Este navegador não recebe notificações. No Android, use o Chrome.',
  off: 'Receba um aviso quando chegar um pedido de amizade, um convite ou o resultado de uma competição.',
  on: 'Este aparelho recebe pedidos de amizade, convites e resultados, mesmo com o app fechado.',
};

export function PushSettings({ pushKey }: { pushKey: string | null }) {
  const { act } = useSocial();
  const { run, busy, error, setError } = useAction();
  const [status, setStatus] = useState<PushStatus>('hidden');
  const [waiting, setWaiting] = useState(false);
  const [tested, setTested] = useState(false);

  useEffect(() => {
    let current = true;
    void (async () => {
      const now = await pushStatus();
      if (current) setStatus(now);
      // O navegador pode trocar o endereço do aparelho: mantém o servidor em dia.
      const device = now === 'on' ? await currentDevice() : null;
      if (device) await act({ action: 'subscribe', ...device }).catch(() => undefined);
    })();
    return () => { current = false; };
  }, [act]);

  async function enable() {
    if (!pushKey) return;
    setWaiting(true);
    setError(null);
    try {
      const device = await turnOn(pushKey);
      if (!device) setStatus(await pushStatus());
      else await run({ action: 'subscribe', ...device }, () => setStatus('on'));
    } catch {
      setError('Este aparelho não conseguiu ativar as notificações. Confira a internet e tente de novo.');
    }
    setWaiting(false);
  }

  async function disable() {
    const device = await currentDevice();
    await turnOff();
    setStatus('off');
    setTested(false);
    if (device) await run({ action: 'unsubscribe', endpoint: device.endpoint });
  }

  if (status === 'hidden') return null;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <T variant="heading">{status === 'on' ? 'Notificações ativadas' : 'Notificações'}</T>
        <T variant="soft">{HELP[status]}</T>
      </View>
      <ErrorText>{error}</ErrorText>
      {status === 'off' && <Button label="Ativar notificações" disabled={waiting || busy} onPress={() => void enable()} />}
      {status === 'on' && (
        <>
          <Button kind="secondary" label="Enviar notificação de teste" disabled={busy} onPress={() => void run({ action: 'testPush' }, () => setTested(true))} />
          {tested && <T variant="soft" accessibilityLiveRegion="polite">Teste enviado. Ele deve chegar em alguns segundos.</T>}
          <Button kind="secondary" label="Desativar neste aparelho" disabled={busy} onPress={() => void disable()} />
        </>
      )}
    </View>
  );
}
