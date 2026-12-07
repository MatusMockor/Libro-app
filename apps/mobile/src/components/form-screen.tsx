import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, sizes, spacing, typography } from '../theme/tokens';

interface FormScreenProps {
  readonly title: string;
  readonly intro?: string;
  readonly children: ReactNode;
}

export function FormScreen({ title, intro, children }: FormScreenProps) {
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.screen}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {intro === undefined ? null : <Text style={styles.intro}>{intro}</Text>}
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
    justifyContent: 'center',
    padding: spacing.xl,
  },
  content: {
    alignSelf: 'center',
    gap: spacing.lg,
    maxWidth: sizes.formMaxWidth,
    width: '100%',
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
  intro: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
