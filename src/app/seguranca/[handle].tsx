import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { NeedsSocial } from '../../components/NeedsSocial';
import { Button, Choices, ConfirmButton, ErrorText, Field, Screen, T } from '../../components/ui';
import { REPORT_REASONS, type ReportReason } from '../../lib/compete';
import { useAction, useSocial } from '../../lib/social';

export default function SafetyScreen() {
  const { handle, name } = useLocalSearchParams<{ handle: string; name?: string }>();
  const { social } = useSocial();
  const { run, busy, error } = useAction();
  const [reason, setReason] = useState<ReportReason>('name');
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState<'sim' | 'nao'>('sim');
  const [sent, setSent] = useState(false);
  if (!social?.profile) return <NeedsSocial />;
  const leave = () => router.dismissTo('/amigos');

  if (sent) {
    return (
      <Screen title="Denúncia enviada" back={false}>
        <T variant="title" accessibilityRole="header">Denúncia enviada</T>
        <T>
          Quem administra o Corre Aí vai analisar.{block === 'sim' ? ` @${handle} também foi bloqueado.` : ''}
        </T>
        <Button label="Voltar para Amigos" onPress={leave} />
      </Screen>
    );
  }

  return (
    <Screen title="Bloquear ou denunciar">
      <View>
        <T variant="title" accessibilityRole="header">Bloquear ou denunciar</T>
        <T variant="soft">{name ? `${name}, ` : ''}@{handle}</T>
      </View>
      <View style={{ gap: 12 }}>
        <T variant="heading">Bloquear</T>
        <T>
          Vocês deixam de ser amigos, as competições entre vocês são apagadas e um não encontra mais o outro. Se estiverem no mesmo grupo, um aparece para o outro sem nome. A pessoa não recebe aviso. Você pode desbloquear em Editar perfil.
        </T>
        <ConfirmButton
          label="Bloquear" question={`Bloquear @${handle}?`} confirm="Bloquear"
          onConfirm={() => run({ action: 'block', handle }, leave)}
        />
      </View>
      <View style={{ gap: 20 }}>
        <Choices label="Denunciar: qual é o motivo?" options={REPORT_REASONS} value={reason} onChange={setReason} />
        <Field label="O que aconteceu? (opcional)" value={details} onChangeText={setDetails} multiline maxLength={500} />
        <Choices
          label="Bloquear também?" options={[{ value: 'sim', label: 'Sim' }, { value: 'nao', label: 'Não' }]}
          value={block} onChange={setBlock}
        />
        <T variant="soft">Só quem administra o Corre Aí vê a denúncia e quem enviou. A pessoa denunciada não é avisada.</T>
        <ErrorText>{error}</ErrorText>
        <Button
          label="Enviar denúncia" disabled={busy}
          onPress={() => void run({ action: 'report', handle, reason, details, block: block === 'sim' }, () => setSent(true))}
        />
      </View>
    </Screen>
  );
}
