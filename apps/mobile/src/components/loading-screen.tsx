import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { t } from '../i18n';
import { colors } from '../theme/tokens';

export function LoadingScreen() {
  return (
    <View style={styles.screen}>
      <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
  },
});
