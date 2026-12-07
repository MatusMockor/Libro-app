import type { ImperativeRouter } from 'expo-router';

export function goBackOrToProfile(router: ImperativeRouter): void {
  if (router.canGoBack()) {
    router.back();

    return;
  }

  router.replace('/profile');
}
