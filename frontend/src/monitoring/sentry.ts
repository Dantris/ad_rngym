import Constants from 'expo-constants';
import * as Sentry from '@sentry/react-native';

import type { User } from '../api/auth';

type MonitoringBreadcrumbInput = {
    category: string;
    message: string;
    level?: 'fatal' | 'error' | 'warning' | 'log' | 'info' | 'debug';
    data?: Record<string, unknown>;
};

type MonitoringExceptionContext = {
    area: string;
    data?: Record<string, unknown>;
};

const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN ?? '';
const sentryEnabled = Boolean(sentryDsn);

const navigationIntegration = Sentry.reactNavigationIntegration({
    enableTimeToInitialDisplay: true,
});

let sentryInitialized = false;

export function initializeSentry() {
    if (!sentryEnabled || sentryInitialized) {
        return;
    }

    Sentry.init({
        dsn: sentryDsn,
        enabled: sentryEnabled,
        debug: __DEV__,
        environment: __DEV__ ? 'development' : 'production',
        release: Constants.expoConfig?.version ?? 'unknown',
        integrations: [navigationIntegration],
        tracesSampleRate: __DEV__ ? 1.0 : 0.2,
    });

    sentryInitialized = true;
}

export function registerSentryNavigationContainer(
    navigationContainerRef: unknown,
) {
    if (!sentryEnabled) {
        return;
    }

    navigationIntegration.registerNavigationContainer(navigationContainerRef);
}

export function isSentryEnabled() {
    return sentryEnabled;
}

export function setMonitoringUser(user: User) {
    if (!sentryEnabled) {
        return;
    }

    Sentry.setUser({
        id: user.id,
        email: user.email,
        username: [user.firstName, user.lastName].filter(Boolean).join(' '),
    });
}

export function clearMonitoringUser() {
    if (!sentryEnabled) {
        return;
    }

    Sentry.setUser(null);
}

export function addMonitoringBreadcrumb({
    category,
    message,
    level = 'info',
    data,
}: MonitoringBreadcrumbInput) {
    if (!sentryEnabled) {
        return;
    }

    Sentry.addBreadcrumb({
        category,
        message,
        level,
        data,
    });
}

export function captureAppException(
    error: unknown,
    context?: MonitoringExceptionContext,
) {
    if (!sentryEnabled) {
        return;
    }

    const normalizedError =
        error instanceof Error
            ? error
            : new Error(
                  typeof error === 'string'
                      ? error
                      : 'Unknown mobile app error',
              );

    Sentry.withScope(scope => {
        if (context?.area) {
            scope.setTag('area', context.area);
        }

        if (context?.data) {
            scope.setContext('app_context', context.data);
        }

        Sentry.captureException(normalizedError);
    });
}
