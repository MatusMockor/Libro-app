import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { UnfinishedSignOutNotice } from '../../components/unfinished-sign-out-notice';
import { colors } from '../../theme/tokens';

export const unstable_settings = {
  initialRouteName: 'welcome',
};

export default function AuthLayout() {
  return (
    <View style={styles.root}>
      <UnfinishedSignOutNotice />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.paper,
  },
});
