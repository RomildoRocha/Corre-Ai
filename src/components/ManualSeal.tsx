import { StyleSheet, View } from 'react-native';

import { colors, fonts } from '../theme';
import { T } from './ui';

/** Marca o que não veio do GPS: corridas digitadas ou alteradas à mão, o que só as versões antigas do app permitiam. */
export function ManualSeal({ count }: { count?: number }) {
  if (count === 0) return null;
  const text = count === undefined ? 'Manual' : count === 1 ? '1 manual' : `${count} manuais`;
  return <Seal text={text} />;
}

export function Seal({ text }: { text: string }) {
  return (
    <View style={styles.seal}>
      <T style={styles.text}>{text}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  seal: { alignSelf: 'center', paddingHorizontal: 8, borderRadius: 4, backgroundColor: colors.finishSoft, borderWidth: 1, borderColor: colors.finish },
  text: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 18, color: colors.ink },
});
