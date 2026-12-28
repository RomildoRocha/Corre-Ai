import type { PropsWithChildren } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../theme';

/** Painel que sobe por cima da tela. Tocar fora ou voltar fecha. */
export function Sheet({ label, onClose, children }: PropsWithChildren<{ label: string; onClose: () => void }>) {
  const insets = useSafeAreaInsets();
  return (
    <Modal aria-label={label} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.fill}>
        <Pressable aria-hidden tabIndex={-1} importantForAccessibility="no" onPress={onClose} style={styles.shade} />
        <View accessibilityViewIsModal style={styles.sheet}>
          <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: colors.ink, opacity: 0.5 },
  sheet: {
    width: '100%', maxWidth: 520, maxHeight: '88%', alignSelf: 'center', overflow: 'hidden',
    borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: colors.background,
  },
  content: { padding: 20, paddingTop: 26, gap: 18 },
});
