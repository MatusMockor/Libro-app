import { useState } from 'react';
import { RootNavigator } from '../navigation/root-navigator';
import { AppServicesProvider } from '../services/app-services-context';
import { defaultAppServices } from '../services/default-app-services';

export default function RootLayout() {
  const [services] = useState(defaultAppServices);

  return (
    <AppServicesProvider services={services}>
      <RootNavigator />
    </AppServicesProvider>
  );
}
