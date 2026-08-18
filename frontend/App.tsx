// App.tsx
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './src/store/AuthProvider';
import AppNavigator from './src/navigation/AppNavigator';
import {
  navigationRef,
  flushPendingAuthNavigation,
  flushPendingPushNavigation,
} from './src/navigation/navigationRef';
import PushNotificationsBridge from './src/notifications/PushNotificationsBridge';
import VerificationLinkBridge from './src/linking/VerificationLinkBridge';
import PasswordResetLinkBridge from './src/linking/PasswordResetLinkBridge';
import * as Sentry from '@sentry/react-native';
import {
  initializeSentry,
  isSentryEnabled,
  registerSentryNavigationContainer,
} from './src/monitoring/sentry';
import { LanguageProvider } from './src/i18n/LanguageProvider';
import { ThemeProvider } from './src/theme/appTheme';

const queryClient = new QueryClient();
initializeSentry();

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <QueryClientProvider client={queryClient}>
            <NavigationContainer
              ref={navigationRef}
              onReady={() => {
                registerSentryNavigationContainer(navigationRef);
                flushPendingPushNavigation();
                flushPendingAuthNavigation();
              }}
            >
              <AppNavigator />
              <PushNotificationsBridge />
              <VerificationLinkBridge />
              <PasswordResetLinkBridge />
            </NavigationContainer>
          </QueryClientProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default isSentryEnabled() ? Sentry.wrap(App) : App;
