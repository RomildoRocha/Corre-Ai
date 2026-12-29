import { Link } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { AutoPauseSetting } from '../components/AutoPauseSetting';
import { CelebrationSetting } from '../components/CelebrationSetting';
import { ReminderSetting } from '../components/ReminderSetting';
import { SyncSettings } from '../components/SyncSettings';
import { VoiceSetting } from '../components/VoiceSetting';
import { Button, ErrorText, Field, Screen, T } from '../components/ui';
import { parseBackup } from '../lib/backup';
import { pickText, saveText } from '../lib/files';
import { formatKmShort, parseKm } from '../lib/format';
import { createBackup } from '../lib/storage';
import { useSocial } from '../lib/social';
import { useStore } from '../lib/store';
import { useAutoPause, useVoice } from '../lib/useSetting';
import { APP_VERSION } from '../lib/update';
import { colors, fonts } from '../theme';

export default function Settings() {
  const { runs, goalM, setGoal, importBackup } = useStore();
  const { social } = useSocial();
  const [goal, setGoalText] = useState(formatKmShort(goalM));
  const [voice, changeVoice] = useVoice();
  const [autoPause, changeAutoPause] = useAutoPause();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(task: () => Promise<string | null>) {
    setMessage(null);
    setError(null);
    try {
      setMessage(await task());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.');
    }
  }

  const saveGoal = () => run(async () => {
    const meters = parseKm(goal);
    if (!meters || meters < 100) throw new Error('Digite a meta em km, por exemplo 20.');
    await setGoal(meters);
    return 'Meta salva.';
  });

  const download = () => run(async () => {
    const backup = await createBackup();
    const d = new Date();
    const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    await saveText(`corre-ai-${day}.json`, JSON.stringify(backup));
    // No aplicativo, a lista de lugares para guardar já mostra o que aconteceu.
    return Platform.OS === 'web' ? 'Backup baixado.' : null;
  });

  const restore = () => run(async () => {
    const text = await pickText();
    if (text === null) return null;
    const added = await importBackup(parseBackup(text));
    if (added === 0) return 'Todas as corridas deste backup já estavam aqui.';
    return added === 1 ? '1 corrida importada.' : `${added} corridas importadas.`;
  });

  return (
    <Screen title="Ajustes">
      <T variant="title" accessibilityRole="header">Ajustes</T>
      <Field label="Meta por semana" suffix="km" value={goal} onChangeText={setGoalText} inputMode="decimal" />
      <Button label="Salvar meta" onPress={saveGoal} />
      <ErrorText>{error}</ErrorText>
      {message && <T accessibilityLiveRegion="polite">{message}</T>}
      <VoiceSetting on={voice} onChange={changeVoice} />
      <AutoPauseSetting on={autoPause} onChange={changeAutoPause} />
      <CelebrationSetting />
      <ReminderSetting />
      <SyncSettings />
      <View style={{ gap: 12, marginTop: 16 }}>
        <View>
          <T variant="heading">Backup</T>
          <T variant="soft">
            Uma cópia das suas corridas em um arquivo. Importar junta as corridas, sem apagar nada.
          </T>
        </View>
        <Button kind="secondary" label={Platform.OS === 'web' ? 'Baixar backup' : 'Guardar backup'} disabled={runs.length === 0} onPress={download} />
        <Button kind="secondary" label="Importar backup" onPress={restore} />
      </View>
      {social?.support && (
        <Link href="/apoiar" style={{ color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 10 }}>
          Apoiar o Corre Aí
        </Link>
      )}
      <Link href="/privacidade" style={{ color: colors.track, fontFamily: fonts.bodyBold, fontSize: 16, paddingVertical: 10 }}>
        Privacidade e termos de uso
      </Link>
      {Platform.OS !== 'web' && <T variant="soft">Versão {APP_VERSION}</T>}
    </Screen>
  );
}
