import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, sizes, spacing, typography } from '../../theme/tokens';
import { TextButton } from '../text-button';

interface ReadingScreenProps {
  readonly title?: string | undefined;
  readonly subtitle?: string | undefined;
  readonly close?: { readonly label: string; readonly onPress: () => void } | undefined;
  readonly children: ReactNode;
}

export function ReadingScreen({ title, subtitle, close, children }: ReadingScreenProps) {
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.screen}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            {close === undefined ? null : (
              <View style={styles.close}>
                <TextButton label={close.label} onPress={close.onPress} />
              </View>
            )}
            {title === undefined ? null : (
              <Text accessibilityRole="header" style={styles.title}>
                {title}
              </Text>
            )}
            {subtitle === undefined ? null : <Text style={styles.subtitle}>{subtitle}</Text>}
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  scroll: {
    flexGrow: 1,
    padding: spacing.xl,
  },
  content: {
    alignSelf: 'center',
    gap: spacing.lg,
    maxWidth: sizes.formMaxWidth,
    width: '100%',
  },
  close: {
    alignSelf: 'flex-start',
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
