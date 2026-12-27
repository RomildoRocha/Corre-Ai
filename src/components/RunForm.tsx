import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatKm, formatPace, parseDateInput, parseKm, startOn, toDateInput } from '../lib/format';
import type { Run } from '../lib/types';
import { Button, ErrorText, Field, T } from './ui';

export type RunInput = Pick<Run, 'startedAt' | 'distanceM' | 'durationS' | 'note'>;

const digits = (text: string) => text.replace(/\D/g, '');
/** Coloca as barras enquanto a pessoa digita só números. */
const maskDate = (text: string) => {
  const d = digits(text).slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
};

export function RunForm({ initial, onSave }: { initial?: Partial<RunInput>; onSave: (input: RunInput) => Promise<void> }) {
  const seconds = Math.round(initial?.durationS ?? 0);
  const part = (n: number) => (seconds > 0 ? String(n) : '');
  const [date, setDate] = useState(() => toDateInput(initial?.startedAt ? new Date(initial.startedAt) : new Date()));
  const [km, setKm] = useState(initial?.distanceM ? formatKm(initial.distanceM) : '');
  const [h, setH] = useState(part(Math.floor(seconds / 3600)));
  const [m, setM] = useState(part(Math.floor((seconds % 3600) / 60)));
  const [s, setS] = useState(part(seconds % 60));
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // O formulário mostra valores arredondados: quem não mexeu neles mantém os exatos.
  const typedS = Number(h) * 3600 + Number(m) * 60 + Number(s);
  const distanceM = initial?.distanceM && km === formatKm(initial.distanceM) ? initial.distanceM : parseKm(km);
  const durationS = initial?.durationS && typedS === seconds ? initial.durationS : typedS;

  async function save() {
    const day = parseDateInput(date);
    if (!distanceM) return setError('Digite a distância em km, por exemplo 5,2.');
    if (durationS <= 0) return setError('Digite o tempo da corrida.');
    if (!day) return setError('Digite a data no formato dia/mês/ano.');
    const startedAt = startOn(day, initial?.startedAt, new Date());
    if (!startedAt) return setError('Essa data ainda não chegou.');
    setError(null);
    setSaving(true);
    try {
      await onSave({ startedAt: startedAt.toISOString(), distanceM, durationS, note: note.trim() });
    } catch {
      setSaving(false);
      setError('Não foi possível salvar. O armazenamento do aparelho pode estar cheio.');
    }
  }

  return (
    <View style={{ gap: 20 }}>
      <Field label="Distância" suffix="km" value={km} onChangeText={setKm} inputMode="decimal" placeholder="5,2" autoFocus={!initial?.distanceM} />
      <View style={styles.row}>
        <Field label="Horas" value={h} onChangeText={(t) => setH(digits(t))} inputMode="numeric" maxLength={2} placeholder="0" style={styles.fill} />
        <Field label="Minutos" value={m} onChangeText={(t) => setM(digits(t))} inputMode="numeric" maxLength={3} placeholder="30" style={styles.fill} />
        <Field label="Segundos" value={s} onChangeText={(t) => setS(digits(t))} inputMode="numeric" maxLength={2} placeholder="0" style={styles.fill} />
      </View>
      <T variant="soft">Ritmo: {formatPace(distanceM ?? 0, durationS)} por km</T>
      <Field label="Data" value={date} onChangeText={(t) => setDate(maskDate(t))} inputMode="numeric" placeholder="dd/mm/aaaa" />
      <Field label="Anotação (opcional)" value={note} onChangeText={setNote} multiline maxLength={2000} placeholder="Como foi, onde correu, qual tênis" />
      <ErrorText>{error}</ErrorText>
      <Button label="Salvar corrida" onPress={save} disabled={saving} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 12 }, fill: { flex: 1 } });
