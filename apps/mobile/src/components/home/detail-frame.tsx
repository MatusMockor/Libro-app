import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSafeBack } from '../../home/use-safe-back';
import { t } from '../../i18n';
import { colors, sizes, spacing, typography } from '../../theme/tokens';
import { TextButton } from '../text-button';

interface DetailFrameProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly scroll?: boolean;
  readonly fallback?: Href;
}

export function DetailFrame({ title, children, scroll = true, fallback = '/' }: DetailFrameProps) {
  const back = useSafeBack(fallback);

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.screen}
      >
        <View style={styles.header}>
          <View style={styles.back}>
            <TextButton label={t('common.back')} onPress={back} />
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
        </View>
        {scroll ? (
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        ) : (
          <View style={styles.fill}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  header: {
    gap: spacing.xs,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomColor: colors.line,
    borderBottomWidth: sizes.hairline,
  },
  back: {
    alignSelf: 'flex-start',
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
  content: {
    gap: spacing.lg,
    padding: spacing.xl,
  },
  fill: {
    flex: 1,
  },
});
