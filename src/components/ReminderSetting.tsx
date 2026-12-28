import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatTime, parseTime } from '../lib/format';
import { applyReminder, canNotify, HAS_REMINDER, type Reminder } from '../lib/reminder';
import { loadReminder, saveReminder } from '../lib/storage';
import { colors, fonts } from '../theme';
import { Button, ErrorText, Field, T } from './ui';

const DAYS = [
  { day: 1, short: 'Seg', name: 'segunda' }, { day: 2, short: 'Ter', name: 'terça' }, { day: 3, short: 'Qua', name: 'quarta' },
  { day: 4, short: 'Qui', name: 'quinta' }, { day: 5, short: 'Sex', name: 'sexta' }, { day: 6, short: 'Sáb', name: 'sábado' },
  { day: 0, short: 'Dom', name: 'domingo' },
];
const BLOCKED = 'As notificações do Corre Aí estão bloqueadas. Libere nas configurações do celular, em Aplicativos, Corre Aí, Notificações, e tente de novo.';

function summary({ days, hour, minute }: Reminder): string {
  const names = DAYS.filter((d) => days.includes(d.day)).map((d) => d.name);
  const list = names.length === 7 ? 'todos os dias' : names.join(', ').replace(/, ([^,]+)$/, ' e $1');
  return `Ligado: ${list}, às ${formatTime(hour, minute)}.`;
}

export function ReminderSetting() {
  const [saved, setSaved] = useState<Reminder | null>(null);
  const [days, setDays] = useState<number[]>([]);
  const [time, setTime] = useState('18:00');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!HAS_REMINDER) return;
    let current = true;
    void (async () => {
      const reminder = await loadReminder().catch(() => null);
      if (!reminder || !current) return;
      setSaved(reminder);
      setDays(reminder.days);
      setTime(formatTime(reminder.hour, reminder.minute));
      // A pessoa pode ter bloqueado as notificações depois de ligar.
      if (!(await canNotify()) && current) setError(BLOCKED);
    })();
    return () => { current = false; };
  }, []);

  async function change(reminder: Reminder | null) {
    setBusy(true);
    setError(null);
    try {
      if (await applyReminder(reminder)) {
        await saveReminder(reminder);
        setSaved(reminder);
      } else setError(BLOCKED);
    } catch {
      setError('Não foi possível mudar o lembrete. Tente de novo.');
    }
    setBusy(false);
  }

  function save() {
    const at = parseTime(time);
    if (days.length === 0) return setError('Escolha pelo menos um dia.');
    if (!at) return setError('Digite a hora, por exemplo 18:30.');
    setTime(formatTime(at.hour, at.minute));
    return change({ days, ...at });
  }

  if (!HAS_REMINDER) {
    return (
      <View>
        <T variant="heading">Lembrete de treino</T>
        <T variant="soft">Por enquanto, o lembrete funciona só no aplicativo Android.</T>
      </View>
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <View>
        <T variant="heading">Lembrete de treino</T>
        <T variant="soft" accessibilityLiveRegion="polite">
          {saved ? summary(saved) : 'Escolha os dias e a hora, e o celular avisa. Funciona sem internet.'}
        </T>
      </View>
      <View style={styles.days}>
        {DAYS.map(({ day, short, name }) => {
          const checked = days.includes(day);
          return (
            <Pressable
              key={day} accessibilityRole="checkbox" accessibilityState={{ checked }} aria-checked={checked} accessibilityLabel={name}
              onPress={() => setDays(checked ? days.filter((d) => d !== day) : [...days, day])}
              style={[styles.day, checked && styles.dayOn]}>
              <T maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.bodyBold, color: checked ? colors.surface : colors.track }}>{short}</T>
            </Pressable>
          );
        })}
      </View>
      <Field label="Hora" value={time} onChangeText={setTime} inputMode="numeric" keyboardType="numbers-and-punctuation" maxLength={5} placeholder="18:30" />
      <ErrorText>{error}</ErrorText>
      <Button label={saved ? 'Salvar lembrete' : 'Ligar lembrete'} disabled={busy} onPress={() => void save()} />
      {saved && <Button kind="secondary" label="Desligar lembrete" disabled={busy} onPress={() => void change(null)} />}
      <T variant="soft">O celular pode atrasar o aviso alguns minutos para economizar bateria.</T>
    </View>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  day: {
    minWidth: 56, minHeight: 46, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.trackEmpty, backgroundColor: colors.surface,
  },
  dayOn: { backgroundColor: colors.track, borderColor: colors.track },
});
