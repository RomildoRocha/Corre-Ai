import { useState } from 'react';
import { View } from 'react-native';

import { Button, ErrorText, Field } from './ui';

/** Da corrida, só a anotação muda: os números são os que o GPS mediu. */
export function NoteForm({ initial, onSave }: { initial: string; onSave: (note: string) => Promise<void> }) {
  const [note, setNote] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setError(null);
    setSaving(true);
    try {
      await onSave(note.trim());
    } catch {
      setSaving(false);
      setError('Não foi possível salvar. O armazenamento do aparelho pode estar cheio.');
    }
  }

  return (
    <View style={{ gap: 20 }}>
      <Field label="Anotação" value={note} onChangeText={setNote} multiline maxLength={2000} placeholder="Como foi, onde correu, qual tênis" />
      <ErrorText>{error}</ErrorText>
      <Button label="Salvar anotação" onPress={save} disabled={saving} />
    </View>
  );
}
