import { router, useIsFocused } from 'expo-router';
import Head from 'expo-router/head';
import { createContext, use, useState, type PropsWithChildren, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts } from '../theme';

type Variant = 'body' | 'soft' | 'heading' | 'title' | 'number';

/** Se a tela tem o fundo azul da pista, com textos e botões em branco. */
const OnTrack = createContext(false);

export function T({ variant = 'body', style, ...props }: TextProps & { variant?: Variant }) {
  const onTrack = use(OnTrack);
  return <Text {...props} style={[styles[variant], onTrack && styles.textOnTrack, style]} />;
}

// Na web, a Netlify mostra um selo fixo no canto: sobra espaço para ele não cobrir os últimos botões.
const END_SPACE = Platform.OS === 'web' ? 96 : 40;

// No navegador, uma aba fora de vista continua na página, atrás da atual: sem isto, o teclado e o leitor de tela passariam por ela.
const BEHIND = Platform.OS === 'web' ? ({ visibility: 'hidden' } as unknown as ViewStyle) : undefined;

type ScreenProps = PropsWithChildren<{
  title: string;
  back?: boolean;
  wide?: boolean;
  onTrack?: boolean;
  /** Uma das telas do menu fixo, que já cuida do espaço embaixo. */
  tab?: boolean;
  /** Ocupa o topo de ponta a ponta e traz o próprio botão Voltar. */
  hero?: ReactNode;
  /** Chamado perto do fim da rolagem, para trazer mais itens. */
  onEnd?: () => void;
}>;

export function Screen({ title, back = true, wide, onTrack = false, tab = false, hero, onEnd, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  return (
    <OnTrack value={onTrack}>
      <KeyboardAvoidingView style={[styles.fill, onTrack && { backgroundColor: colors.track }, tab && !focused && BEHIND]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {Platform.OS === 'web' && (
          <Head>
            <title>{title}</title>
          </Head>
        )}
        <ScrollView
          style={styles.fill}
          scrollEventThrottle={100}
          onScroll={onEnd && (({ nativeEvent: { contentOffset, layoutMeasurement, contentSize } }) => {
            // Duas telas antes do fim, para a lista não parar na mão da pessoa.
            if (contentOffset.y + layoutMeasurement.height * 3 > contentSize.height) onEnd();
          })}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { maxWidth: wide ? 1040 : 520, paddingTop: hero ? 0 : insets.top + 20, paddingBottom: tab ? 56 : insets.bottom + END_SPACE },
          ]}>
          {hero && <View style={styles.hero}>{hero}</View>}
          {back && !hero && !tab && (
            <Pressable accessibilityRole="button" onPress={goBack} style={styles.back}>
              <T style={[styles.link, onTrack && styles.textOnTrack]}>Voltar</T>
            </Pressable>
          )}
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </OnTrack>
  );
}

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

type ButtonProps = { label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger'; disabled?: boolean };

export function Button({ label, onPress, kind = 'primary', disabled }: ButtonProps) {
  const onTrack = use(OnTrack);
  const filled = kind === 'primary' && !onTrack;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        filled && styles.buttonPrimary,
        (pressed || disabled) && { opacity: 0.6 },
      ]}>
      <T style={[
        styles.buttonText,
        { color: filled ? colors.surface : colors.track },
        kind === 'danger' && { color: colors.danger },
      ]}>
        {label}
      </T>
    </Pressable>
  );
}

/** Pede confirmação no próprio lugar; Alert não funciona na web. */
type ConfirmButtonProps = {
  label: string; question: string; confirm: string; onConfirm: () => void;
  /** O que a pessoa precisa marcar antes de poder confirmar. */
  agree?: string | null;
  /** Um texto no lugar do botão, para o que quase ninguém precisa. */
  quiet?: boolean;
};

export function ConfirmButton({ label, question, confirm, onConfirm, agree, quiet }: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);
  const [agreed, setAgreed] = useState(false);
  if (!asking && quiet) {
    return (
      <Pressable accessibilityRole="button" onPress={() => setAsking(true)} style={styles.quiet}>
        <T variant="soft" style={{ textDecorationLine: 'underline' }}>{label}</T>
      </Pressable>
    );
  }
  if (!asking) return <Button kind="danger" label={label} onPress={() => setAsking(true)} />;
  return (
    <View style={{ gap: 12 }}>
      <T accessibilityLiveRegion="polite">{question}</T>
      {agree && <Check label={agree} checked={agreed} onChange={setAgreed} />}
      <View style={styles.row}>
        <View style={styles.fill}><Button kind="secondary" label="Cancelar" onPress={() => { setAsking(false); setAgreed(false); }} /></View>
        <View style={styles.fill}><Button kind="danger" label={confirm} disabled={!!agree && !agreed} onPress={onConfirm} /></View>
      </View>
    </View>
  );
}

export function Field({ label, suffix, style, ...props }: TextInputProps & { label: string; suffix?: string }) {
  return (
    <View style={[{ gap: 6 }, style]}>
      <T style={{ fontFamily: fonts.bodyMedium }}>{label}</T>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={suffix ? `${label} (${suffix})` : label}
          placeholderTextColor={colors.inkSoft}
          {...props}
          style={[styles.input, props.multiline && { minHeight: 88, textAlignVertical: 'top' }]}
        />
        {suffix && <T variant="soft" style={{ paddingRight: 14 }}>{suffix}</T>}
      </View>
    </View>
  );
}

export function Choices<V extends string | number>({ label, options, value, onChange }: {
  label: string; options: { value: V; label: string }[]; value: V; onChange: (value: V) => void;
}) {
  return (
    <View style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <T variant="heading">{label}</T>
      <View style={styles.choices}>
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <Pressable
              key={o.value} accessibilityRole="radio" accessibilityState={{ checked }} aria-checked={checked}
              onPress={() => onChange(o.value)} style={[styles.choice, checked && styles.buttonPrimary]}>
              <T style={[styles.buttonText, checked && { color: colors.surface }]}>{o.label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox" accessibilityState={{ checked }} aria-checked={checked} accessibilityLabel={label}
      onPress={() => onChange(!checked)} style={styles.check}>
      <View style={[styles.box, checked && styles.buttonPrimary]}>
        {checked && <T style={{ color: colors.surface, fontFamily: fonts.bodyBold, lineHeight: 20 }}>✓</T>}
      </View>
      <T style={{ flex: 1 }}>{label}</T>
    </Pressable>
  );
}

export function ErrorText({ children }: { children: string | null }) {
  return children ? (
    <T accessibilityRole="alert" style={{ color: colors.danger, fontFamily: fonts.bodyMedium }}>{children}</T>
  ) : null;
}

export function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <View style={{ flexGrow: 1 }}>
      <T variant="soft">{label}</T>
      <T variant="number" style={{ fontSize: 34, lineHeight: 40 }}>
        {value}
        {unit && <T variant="soft"> {unit}</T>}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  quiet: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  fill: { flex: 1 },
  row: { flexDirection: 'row', gap: 12 },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 20, gap: 24, flexGrow: 1 },
  hero: { marginHorizontal: -20 },
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingRight: 16 },
  link: { color: colors.track, fontFamily: fonts.bodyBold },
  textOnTrack: { color: colors.surface },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.ink },
  soft: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
  heading: { fontFamily: fonts.bodyBold, fontSize: 18, lineHeight: 24, color: colors.ink },
  title: { fontFamily: fonts.number, fontSize: 36, lineHeight: 40, color: colors.ink },
  number: { fontFamily: fonts.number, color: colors.ink, fontVariant: ['tabular-nums'] },
  button: {
    minHeight: 50, borderRadius: 25, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.trackEmpty, backgroundColor: colors.surface,
  },
  buttonPrimary: { backgroundColor: colors.track, borderColor: colors.track },
  buttonText: { fontFamily: fonts.bodyBold, color: colors.track, textAlign: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    minHeight: 46, borderRadius: 8, paddingHorizontal: 16, justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.trackEmpty, backgroundColor: colors.surface,
  },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  box: { width: 26, height: 26, borderRadius: 6, borderWidth: 1.5, borderColor: colors.track, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface,
    borderWidth: 1.5, borderColor: colors.trackEmpty, borderRadius: 8,
  },
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, fontFamily: fonts.body, fontSize: 17, color: colors.ink },
});
