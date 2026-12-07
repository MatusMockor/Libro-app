import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { ReadableValue } from '../auth/observable-value';
import type { AuthStatus } from '../auth/auth-services';
import type { AppServices } from './app-services';

const AppServicesContext = createContext<AppServices | undefined>(undefined);

interface AppServicesProviderProps {
  readonly services: AppServices;
  readonly children: ReactNode;
}

export function AppServicesProvider({ services, children }: AppServicesProviderProps) {
  return <AppServicesContext value={services}>{children}</AppServicesContext>;
}

export function useAppServices(): AppServices {
  const services = useContext(AppServicesContext);
  if (services === undefined) {
    throw new Error('useAppServices must be used inside AppServicesProvider.');
  }

  return services;
}

export function useAuthStatus(): AuthStatus {
  return useReadableValue(useAppServices().session.status);
}

export function useSignOutUnfinished(): boolean {
  return useReadableValue(useAppServices().session.signOutUnfinished);
}

export function useAppUpdateRequired(): boolean {
  return useReadableValue(useAppServices().appUpdateRequired);
}

function useReadableValue<T>(value: ReadableValue<T>): T {
  return useSyncExternalStore(
    (listener) => value.subscribe(listener),
    () => value.get(),
  );
}
