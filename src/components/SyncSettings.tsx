import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { ApiError } from '../lib/api';
import { formatCode, normalizeCode } from '../lib/records';
import { useStore, type SyncState } from '../lib/store';
import { colors } from '../theme';
import { Button, ConfirmButton, ErrorText, Field, T } from './ui';

function statusText({ status, lastAt }: SyncState): string {
  const time = lastAt && `${String(lastAt.getHours()).padStart(2, '0')}:${String(lastAt.getMinutes()).padStart(2, '0')}`;
  if (status === 'syncing') return 'Sincronizando';
  if (status === 'offline') {
    return `Sem conexão com a nuvem agora. Suas corridas estão salvas aqui e serão enviadas quando você abrir o app com internet.${time ? ` Última vez: ${time}.` : ''}`;
  }
  return time ? `Sincronizado às ${time}` : 'Ativada';
}

export function SyncSettings() {
  const { sync, syncNow, startSync, stopSync } = useStore();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === 'unknown_code'
          ? 'Nenhuma sincronização com este código. Confira o que aparece no outro aparelho.'
          : 'Não foi possível falar com a nuvem. Confira a internet e tente de novo.',
      );
    }
    setBusy(false);
  }

  if (sync.code) {
    const code = formatCode(sync.code);
    return (
      <View style={styles.section}>
        <View>
          <T variant="heading">Sincronização</T>
          <T variant="soft" accessibilityLiveRegion="polite">{statusText(sync)}</T>
        </View>
        <View style={styles.code}>
          <T variant="soft">Digite este código no outro aparelho</T>
          <T variant="number" selectable style={styles.codeText}>{code}</T>
        </View>
        <T variant="soft">Quem tiver o código vê suas corridas e trajetos e entra no seu perfil. Guarde só para você.</T>
        {Platform.OS === 'web' && (
          <Button
            label={copied ? 'Código copiado' : 'Copiar código'}
            onPress={() => { navigator.clipboard.writeText(code).then(() => setCopied(true), () => undefined); }}
          />
        )}
        <Button kind="secondary" label="Sincronizar agora" disabled={sync.status === 'syncing'} onPress={() => void syncNow()} />
        <ConfirmButton
          label="Parar neste aparelho"
          question="Parar de sincronizar aqui? As corridas continuam neste aparelho e na nuvem. Para voltar, você vai precisar do código."
          confirm="Parar"
          onConfirm={() => run(() => stopSync({ deleteCloud: false }))}
        />
        <ConfirmButton
          label="Apagar da nuvem"
          question="Apagar suas corridas da nuvem e parar a sincronização em todos os aparelhos? Seu perfil, amigos e competições também são apagados. O que já está em cada aparelho continua lá."
          confirm="Apagar"
          onConfirm={() => run(() => stopSync({ deleteCloud: true }))}
        />
        <ErrorText>{error}</ErrorText>
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <View>
        <T variant="heading">Sincronização</T>
        <T variant="soft">
          {sync.status === 'removed'
            ? 'Os dados da nuvem foram apagados em outro aparelho. Suas corridas continuam aqui.'
            : 'Veja as mesmas corridas no celular e no computador. Ative em um aparelho e digite o código no outro.'}
        </T>
      </View>
      <Button label="Ativar sincronização" disabled={busy} onPress={() => run(() => startSync())} />
      <Field
        label="Já ativou em outro aparelho? Digite o código"
        value={typed} onChangeText={setTyped}
        autoCapitalize="characters" autoCorrect={false} autoComplete="off" placeholder="ABCD-1234-EFGH-5678-JKMN"
      />
      <Button
        kind="secondary" label="Conectar com o código" disabled={busy}
        onPress={() => {
          const code = normalizeCode(typed);
          if (!code) return setError('O código tem 20 letras e números.');
          return run(() => startSync(code));
        }}
      />
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, marginTop: 16 },
  code: { padding: 16, borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.trackEmpty },
  codeText: { fontSize: 27, lineHeight: 36 },
});
