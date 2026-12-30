import { randomUUID } from 'expo-crypto';
import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { NeedsSocial } from '../components/NeedsSocial';
import { Button, Check, Choices, ConfirmButton, ErrorText, Field, Screen, T } from '../components/ui';
import { normalizeHandle, type Administration, type EliteGrant } from '../lib/compete';
import { formatFullDate } from '../lib/format';
import type { Opinion } from '../lib/league';
import { errorText, useAction, useSocial } from '../lib/social';
import { FIRST_GOALS, formatMoney, goalProgress, GRANT_MONTHS, MAX_GOALS, nextGoal, parseMoney, parseSupport, SUPPORT_MONTHS, type Receipt, type SupportPage } from '../lib/support';
import { colors } from '../theme';

/** Quantos Pix aparecem antes de pedir a lista toda. */
const LATEST = 5;

/** Só para quem administra o app; o servidor confere de novo em cada pedido. */
export default function AdministrationScreen() {
  const { social, loadAdministration } = useSocial();
  const [data, setData] = useState<Administration | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(
    () => loadAdministration().then((r) => { setData(r); setError(null); }, (e: unknown) => setError(errorText(e))),
    [loadAdministration],
  );
  useEffect(() => { void reload(); }, [reload]);

  if (!social) return <NeedsSocial />;
  if (social.openReports === null) return <Redirect href="/amigos" />;
  return (
    <Screen title="Administrar">
      <T variant="title" accessibilityRole="header">Administrar</T>
      <ErrorText>{error}</ErrorText>
      {data && <Grants list={data.elite} onDone={() => void reload()} />}
      {data && data.opinions.length > 0 && <Opinions list={data.opinions} onDone={() => void reload()} />}
      {data?.support && <Receipts page={data.support} list={data.receipts} onDone={() => void reload()} />}
      {data && <SupportForm page={data.support} onDone={() => void reload()} />}
    </Screen>
  );
}

function Grants({ list, onDone }: { list: EliteGrant[]; onDone: () => void }) {
  const { run, busy, error } = useAction();
  const [typed, setTyped] = useState('');
  const [months, setMonths] = useState<number>(SUPPORT_MONTHS);
  const [message, setMessage] = useState<string | null>(null);
  const handle = normalizeHandle(typed) ?? '';
  const current = list.find((g) => g.handle === handle);
  const time = months === 1 ? '1 mês' : `${months} meses`;
  const change = (who: string, amount: number, done: string) => {
    setMessage(null);
    return run({ action: 'grantElite', handle: who, months: amount }, () => { setTyped(''); setMessage(done); onDone(); });
  };
  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <T variant="heading">Dar Elite</T>
        <T variant="soft">A pessoa recebe um aviso. Para quem ainda tem prazo, os meses são somados.</T>
      </View>
      <Field label="@ da pessoa" value={typed} onChangeText={(text) => { setTyped(text); setMessage(null); }} autoCapitalize="none" autoCorrect={false} maxLength={21} />
      <Choices label="Por quanto tempo" options={GRANT_MONTHS.map((value) => ({ value: value as number, label: value === 1 ? '1 mês' : `${value} meses` }))} value={months} onChange={setMonths} />
      {current && <T>@{current.handle} já tem Elite até {formatFullDate(current.until)}.</T>}
      <ErrorText>{error}</ErrorText>
      {message && <T accessibilityLiveRegion="polite">{message}</T>}
      <Button label={handle === '' ? 'Dar Elite' : `Dar ${time} para @${handle}`} disabled={busy || handle.length < 3} onPress={() => void change(handle, months, `@${handle} ganhou ${time} de Elite.`)} />
      {list.length > 0 && (
        <View>
          <T variant="heading" style={{ paddingBottom: 6 }}>Quem está com prazo</T>
          {list.map((g) => (
            <View key={g.handle} style={styles.item}>
              <T>{g.name}, @{g.handle}</T>
              <T variant="soft">Até {formatFullDate(g.until)}</T>
              <ConfirmButton
                label="Encerrar" confirm="Encerrar" question={`Encerrar a Elite de @${g.handle} agora? Se a pessoa tiver o troféu Pelotão II, ela continua na Elite.`}
                onConfirm={() => void change(g.handle, 0, `O prazo de @${g.handle} foi encerrado.`)}
              />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function Opinions({ list, onDone }: { list: Opinion[]; onDone: () => void }) {
  const { run, error } = useAction();
  return (
    <View>
      <T variant="heading" style={{ paddingBottom: 6 }}>O que acharam da liga</T>
      <ErrorText>{error}</ErrorText>
      {list.map((o) => (
        <View key={o.id} style={styles.item}>
          <T variant="soft">{o.person?.name}, @{o.person?.handle}, {formatFullDate(o.at)}</T>
          <T>{o.text}</T>
          <ConfirmButton quiet label="Apagar" confirm="Apagar" question="Apagar esta mensagem?" onConfirm={() => void run({ action: 'removeOpinion', id: o.id }, onDone)} />
        </View>
      ))}
    </View>
  );
}

function Receipts({ page, list, onDone }: { page: SupportPage; list: Receipt[]; onDone: () => void }) {
  const { run, busy, error, setError } = useAction();
  const [typed, setTyped] = useState('');
  const [all, setAll] = useState(false);
  const goals = goalProgress(page.goals, list);
  const next = nextGoal(goals);
  const total = list.reduce((sum, r) => sum + r.cents, 0);

  function add() {
    const cents = parseMoney(typed);
    if (!cents) return setError('Digite o valor que chegou, como 20 ou 9,90.');
    void run({ action: 'addReceipt', cents }, () => { setTyped(''); onDone(); });
  }

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <T variant="heading">Pix recebidos</T>
        <T variant="soft">
          {next ? `O próximo Pix vai para ${next.title}: ${next.gotCents > 0 ? `já tem ${formatMoney(next.gotCents)} de` : 'começa do zero e precisa de'} ${formatMoney(next.cents)}.` : 'Todas as metas foram alcançadas. Crie outra abaixo para os próximos Pix contarem.'}
        </T>
      </View>
      <Field label="Valor que chegou" suffix="reais" value={typed} onChangeText={(t) => { setTyped(t); setError(null); }} inputMode="decimal" maxLength={12} />
      <ErrorText>{error}</ErrorText>
      <Button label="Registrar Pix" disabled={busy || typed.trim() === ''} onPress={add} />
      {list.length > 0 && (
        <View>
          <T style={{ paddingBottom: 10 }}>{list.length === 1 ? '1 Pix' : `${list.length} Pix`}, {formatMoney(total)} no total.</T>
          {(all ? list : list.slice(0, LATEST)).map((r) => (
            <View key={r.id} style={styles.item}>
              <T>{formatMoney(r.cents)}</T>
              <T variant="soft">{formatFullDate(r.at)}, para {goals.find((g) => g.id === r.goal)?.title ?? 'nenhuma meta atual'}</T>
              <ConfirmButton
                label="Apagar" confirm="Apagar" question={`Apagar este Pix de ${formatMoney(r.cents)}? O valor sai da meta.`}
                onConfirm={() => void run({ action: 'removeReceipt', id: r.id }, onDone)}
              />
            </View>
          ))}
          {!all && list.length > LATEST && <Button kind="secondary" label="Ver todos os Pix" onPress={() => setAll(true)} />}
        </View>
      )}
    </View>
  );
}

const typedMoney = (cents: number) => formatMoney(cents).replace('R$ ', '');

function SupportForm({ page, onDone }: { page: SupportPage | null; onDone: () => void }) {
  const { run, busy, error, setError } = useAction();
  const [key, setKey] = useState(page?.key ?? '');
  const [name, setName] = useState(page?.name ?? '');
  const [city, setCity] = useState(page?.city ?? '');
  const [open, setOpen] = useState(page?.open ?? false);
  const [goals, setGoals] = useState((page?.goals ?? FIRST_GOALS).map((g) => ({ id: g.id, title: g.title, detail: g.detail, amount: typedMoney(g.cents) })));
  const [saved, setSaved] = useState(false);
  const edit = (id: string, change: Partial<(typeof goals)[number]>) => { setSaved(false); setGoals((all) => all.map((g) => (g.id === id ? { ...g, ...change } : g))); };

  function save() {
    setSaved(false);
    const next = parseSupport({
      open, key, name, city,
      goals: goals.map((g) => ({ id: g.id, title: g.title, detail: g.detail, cents: parseMoney(g.amount) })),
    });
    if (!next) return setError('Confira a chave, o nome, a cidade e se cada meta tem nome e valor, como 40 ou 9,90. Por segurança, a chave não pode ser um CPF.');
    void run({ action: 'saveSupport', page: next }, () => { setSaved(true); onDone(); });
  }

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <T variant="heading">Página de apoio</T>
        <T variant="soft">Tudo o que está aqui aparece para qualquer pessoa. Use uma chave aleatória, que não mostra seu telefone nem seu e-mail. O banco mostra seu nome de qualquer jeito.</T>
      </View>
      <Field label="Chave Pix" value={key} onChangeText={(t) => { setKey(t); setSaved(false); }} autoCapitalize="none" autoCorrect={false} maxLength={80} />
      <Field label="Nome de quem recebe" value={name} onChangeText={(t) => { setName(t); setSaved(false); }} maxLength={25} />
      <Field label="Cidade" value={city} onChangeText={(t) => { setCity(t); setSaved(false); }} maxLength={15} />

      <View>
        <T variant="heading">Metas</T>
        <T variant="soft" style={{ paddingBottom: 10 }}>Os Pix enchem uma de cada vez, da mais barata para a mais cara. Os valores em dólar mudam: confira antes de abrir a página.</T>
        {goals.map((g, i) => (
          <View key={g.id} style={styles.item}>
            <Field label={`Meta ${i + 1}`} value={g.title} onChangeText={(title) => edit(g.id, { title })} maxLength={60} />
            <Field label="Explicação" value={g.detail} onChangeText={(detail) => edit(g.id, { detail })} maxLength={200} />
            <Field label="Valor" suffix="reais" value={g.amount} onChangeText={(amount) => edit(g.id, { amount })} inputMode="decimal" maxLength={12} />
            <Button kind="danger" label={`Tirar a meta ${i + 1}`} onPress={() => { setSaved(false); setGoals((all) => all.filter((x) => x.id !== g.id)); }} />
          </View>
        ))}
        {goals.length < MAX_GOALS && (
          <Button kind="secondary" label="Adicionar meta" onPress={() => { setSaved(false); setGoals((all) => [...all, { id: randomUUID(), title: '', detail: '', amount: '' }]); }} />
        )}
      </View>

      <Check label="Mostrar a página para todo mundo" checked={open} onChange={(v) => { setOpen(v); setSaved(false); }} />
      <ErrorText>{error}</ErrorText>
      {saved && <T accessibilityLiveRegion="polite">{open ? 'Página salva e aberta.' : 'Página salva, mas ainda fechada.'}</T>}
      <Button label="Salvar página" disabled={busy} onPress={save} />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { gap: 10, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.line },
});
