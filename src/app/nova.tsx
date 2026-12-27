import { router, useLocalSearchParams } from 'expo-router';

import { RunForm } from '../components/RunForm';
import { Screen, T } from '../components/ui';
import { clearDraft } from '../lib/storage';
import { useStore } from '../lib/store';

export default function NewRun() {
  // Vem da gravação quando o GPS não mediu a distância.
  const { segundos } = useLocalSearchParams<{ segundos?: string }>();
  const { addRun } = useStore();
  return (
    <Screen title="Digitar uma corrida">
      <T variant="title" accessibilityRole="header">Digitar uma corrida</T>
      <RunForm
        initial={{ durationS: Number(segundos) || 0 }}
        onSave={async (input) => {
          await addRun({ ...input, source: 'manual' });
          if (segundos) await clearDraft();
          router.dismissTo('/');
        }}
      />
    </Screen>
  );
}
