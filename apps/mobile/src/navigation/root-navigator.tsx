import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppUpdateRequired } from '../components/app-update-required';
import { LoadingScreen } from '../components/loading-screen';
import {
  useAppServices,
  useAppUpdateRequired,
  useAuthStatus,
} from '../services/app-services-context';
import { colors } from '../theme/tokens';

export function RootNavigator() {
  const { session } = useAppServices();
  const status = useAuthStatus();
  const updateRequired = useAppUpdateRequired();

  useEffect(() => {
    void session.restore();
  }, [session]);

  if (updateRequired) {
    return <AppUpdateRequired />;
  }

  if (status === 'restoring') {
    return <LoadingScreen />;
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}
      >
        <Stack.Protected guard={status === 'signedIn'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(session)" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Screen name="reset-password" />
      </Stack>
    </>
  );
}
