import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '../components/Avatar';
import { NeedsSocial } from '../components/NeedsSocial';
import { Button, ConfirmButton, ErrorText, Screen, T } from '../components/ui';
import { REPORT_REASONS, type Reports, type SocialAction } from '../lib/compete';
import { formatDay } from '../lib/format';
import { errorText, useAction, useSocial } from '../lib/social';
import { colors, fonts } from '../theme';

export default function ReportsScreen() {
  const { social, loadReports } = useSocial();
  const { run, busy, error } = useAction();
  const [data, setData] = useState<Reports | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(
    () => loadReports().then((r) => { setData(r); setLoadError(null); }, (e: unknown) => setLoadError(errorText(e))),
    [loadReports],
  );
  useEffect(() => { void reload(); }, [reload]);

  if (!social) return <NeedsSocial />;
  if (social.openReports === null) return <Redirect href="/amigos" />;
  const decide = (action: SocialAction) => run(action, () => void reload());

  return (
    <Screen title="Denúncias">
      <T variant="title" accessibilityRole="header">Denúncias</T>
      <ErrorText>{error ?? loadError}</ErrorText>
      {data?.reports.length === 0 && <T variant="soft">Nenhuma denúncia para analisar.</T>}
      {data?.reports.map((r) => (
        <View key={r.id} style={styles.item}>
          <View>
            <T style={{ fontFamily: fonts.bodyBold }}>{REPORT_REASONS.find((x) => x.value === r.reason)?.label}</T>
            <T>Sobre {r.seenAs.name}, @{r.seenAs.handle}</T>
            {(r.person.name !== r.seenAs.name || r.person.handle !== r.seenAs.handle) && (
              <T variant="soft">Agora se chama {r.person.name}, @{r.person.handle}</T>
            )}
            <T variant="soft">Enviada por @{r.reporter.handle}, {formatDay(r.createdAt)}</T>
          </View>
          {r.person.photo && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <Avatar name={r.person.name} photo={r.person.photo} elite={r.person.elite} size={104} />
              <View style={{ flex: 1 }}><Button kind="danger" label="Remover foto" disabled={busy} onPress={() => void decide({ action: 'removePhoto', handle: r.person.handle })} /></View>
            </View>
          )}
          {r.details !== '' && <T>{r.details}</T>}
          <Button kind="secondary" label="Arquivar" disabled={busy} onPress={() => void decide({ action: 'closeReport', id: r.id })} />
          <ConfirmButton
            label="Suspender perfil"
            question={`Suspender @${r.person.handle}? O perfil some da lista e da busca e não envia mais pedidos. Você pode reativar.`}
            confirm="Suspender"
            onConfirm={() => decide({ action: 'setSuspended', handle: r.person.handle, suspended: true })}
          />
        </View>
      ))}
      {data && data.suspended.length > 0 && (
        <View>
          <T variant="heading" style={{ paddingBottom: 6 }}>Perfis suspensos</T>
          {data.suspended.map((p) => (
            <View key={p.handle} style={styles.row}>
              <View style={{ flex: 1 }}>
                <T>{p.name}</T>
                <T variant="soft">@{p.handle}</T>
              </View>
              <Button kind="secondary" label="Reativar" disabled={busy} onPress={() => void decide({ action: 'setSuspended', handle: p.handle, suspended: false })} />
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { gap: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
