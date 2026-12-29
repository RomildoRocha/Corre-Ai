import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { CopyButton } from '../components/CopyButton';
import { GoalLanes } from '../components/GoalLanes';
import { Button, Choices, ErrorText, Screen, T } from '../components/ui';
import { api } from '../lib/api';
import { pixCode } from '../lib/pix';
import { qrPath } from '../lib/qr';
import { useSocial } from '../lib/social';
import { formatMoney, SUPPORT_CENTS, SUPPORT_MONTHS, type PublicSupport } from '../lib/support';
import { colors, fonts } from '../theme';

/** Zero deixa a pessoa escolher o valor no banco. */
const AMOUNTS = [...[SUPPORT_CENTS, 20_00, 50_00].map((value) => ({ value, label: formatMoney(value) })), { value: 0, label: 'Outro valor' }];

export default function SupportScreen() {
  const [page, setPage] = useState<PublicSupport | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const load = useCallback(
    () => (api(null, 'GET', '/apoio') as Promise<{ page: PublicSupport | null }>).then((r) => { setPage(r.page); setFailed(false); }, () => setFailed(true)),
    [],
  );
  useEffect(() => { void load(); }, [load]);

  return (
    <Screen title="Apoiar o Corre Aí">
      <T variant="title" accessibilityRole="header">Apoiar o Corre Aí</T>
      {page ? <Support page={page} /> : failed ? (
        <>
          <ErrorText>Não foi possível abrir a página de apoio. Confira a internet e tente de novo.</ErrorText>
          <Button kind="secondary" label="Tentar de novo" onPress={() => void load()} />
        </>
      ) : <T variant="soft">{page === null ? 'O apoio por Pix ainda não está aberto.' : 'Carregando'}</T>}
    </Screen>
  );
}

function Support({ page }: { page: PublicSupport }) {
  const { social } = useSocial();
  const handle = social?.profile?.handle;
  const [cents, setCents] = useState(SUPPORT_CENTS);
  const code = pixCode({ ...page, cents: cents || null, message: handle && `@${handle}` });
  const { d, size } = qrPath(code);
  return (
    <>
      <T>O Corre Aí é mantido por uma pessoa só, sem anúncios. O apoio de quem corre paga as contas e leva o app mais longe.</T>

      <View style={styles.offer}>
        <T style={styles.offerTitle}>{SUPPORT_MONTHS} meses de Elite</T>
        <T style={styles.offerText}>
          Faça um Pix a partir de {formatMoney(SUPPORT_CENTS)} e escreva {handle ? `@${handle}` : 'o seu @'} na descrição. É assim que sabemos para quem liberar.
        </T>
      </View>

      <Choices label="Valor" options={AMOUNTS} value={cents} onChange={setCents} />

      <View style={styles.pay}>
        <View style={styles.qr} role="img" aria-label="QR code do Pix">
          <Svg width={220} height={220} viewBox={`0 0 ${size} ${size}`}><Path d={d} fill={colors.ink} /></Svg>
        </View>
        <T style={{ textAlign: 'center' }}>Para {page.name}{cents ? `, ${formatMoney(cents)}` : ''}</T>
        <T variant="soft" style={{ textAlign: 'center' }}>Confira esse nome no banco antes de confirmar.</T>
        <View style={{ alignSelf: 'stretch', gap: 8 }}>
          <CopyButton label="Copiar código Pix" done="Código copiado" text={code} />
          <CopyButton kind="secondary" label="Copiar só a chave" done="Chave copiada" text={page.key} />
        </View>
        <T variant="soft">No celular, copie o código e cole em Pix copia e cola, no app do seu banco. Se o banco não mostrar um campo para a descrição, copie só a chave e faça um Pix comum.</T>
      </View>

      {page.goals.length > 0 && (
        <View>
          <T variant="heading">Para onde vai o dinheiro</T>
          <T variant="soft" style={{ paddingBottom: 10 }}>
            {page.raisedCents > 0 && `Já chegaram ${formatMoney(page.raisedCents)}. `}Cada Pix ajuda a meta mais barata que ainda falta. Quando ela é alcançada, o dinheiro é usado, e a próxima começa do zero.
          </T>
          <GoalLanes goals={page.goals} />
        </View>
      )}

      <T variant="soft">
        A Elite é liberada à mão, depois que o Pix chega, e não renova sozinha: nada é cobrado de novo. Os Pix recebidos também são registrados à mão. Gravar corridas, competir e ganhar troféus continuam de graça para todo mundo.
      </T>
    </>
  );
}

const styles = StyleSheet.create({
  offer: { gap: 6, padding: 20, borderRadius: 24, backgroundColor: colors.ink },
  offerTitle: { fontFamily: fonts.number, fontSize: 34, lineHeight: 38, color: colors.finish },
  offerText: { color: colors.surface },
  pay: { alignItems: 'center', gap: 10, padding: 20, borderRadius: 24, backgroundColor: colors.surface },
  qr: { width: 220, height: 220 },
});
