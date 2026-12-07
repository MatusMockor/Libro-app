import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../../i18n';
import { goBackOrToProfile } from '../../profile/navigation';
import { colors, sizes, spacing, typography } from '../../theme/tokens';
import { TextButton } from '../text-button';

interface ProfileScreenFrameProps {
  readonly title?: string;
  readonly showBack?: boolean;
  readonly headerAction?: ReactNode;
  readonly children: ReactNode;
}

export function ProfileScreenFrame({
  title,
  showBack = true,
  headerAction,
  children,
}: ProfileScreenFrameProps) {
  const router = useRouter();

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.screen}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            <View style={styles.header}>
              {showBack ? (
                <TextButton
                  label={t('common.back')}
                  onPress={() => {
                    goBackOrToProfile(router);
                  }}
                />
              ) : (
                <View />
              )}
              {headerAction}
            </View>
            {title === undefined ? null : (
              <Text accessibilityRole="header" style={styles.title}>
                {title}
              </Text>
            )}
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
    padding: spacing.xl,
    paddingTop: spacing.md,
  },
  content: {
    alignSelf: 'center',
    gap: spacing.lg,
    maxWidth: sizes.formMaxWidth,
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
});
