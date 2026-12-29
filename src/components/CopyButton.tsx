import { setStringAsync } from 'expo-clipboard';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, ErrorText } from './ui';

/** `text` muda junto com o que a pessoa escolheu: o "copiado" só vale para o que está na área de transferência. */
export function CopyButton({ label, done, text, kind }: { label: string; done: string; text: string; kind?: 'primary' | 'secondary' }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const copy = () => setStringAsync(text).then(
    () => { setCopied(text); setError(false); },
    () => setError(true),
  );
  return (
    <View style={{ gap: 8 }}>
      <Button kind={kind} label={copied === text ? done : label} onPress={() => void copy()} />
      <ErrorText>{error ? 'Não foi possível copiar. Selecione o texto e copie.' : null}</ErrorText>
    </View>
  );
}
