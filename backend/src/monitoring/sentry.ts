import * as Sentry from '@sentry/node';

import { config } from '../config/env.js';
import type { AuthRequest } from '../middleware/auth.js';

const sentryEnabled = Boolean(config.sentryDsn);
let sentryInitialized = false;

export function initializeSentry() {
    if (!sentryEnabled || sentryInitialized) {
        return;
    }

    Sentry.init({
        dsn: config.sentryDsn,
        enabled: sentryEnabled,
        environment: config.sentryEnvironment,
        sendDefaultPii: false,
        maxBreadcrumbs: 50,
    });

    sentryInitialized = true;
}

export function captureServerException(error: unknown, req?: AuthRequest) {
    if (!sentryEnabled) {
        return;
    }

    const normalizedError =
        error instanceof Error
            ? error
            : new Error(
                  typeof error === 'string' ? error : 'Unknown server error',
              );

    Sentry.withScope(scope => {
        if (req) {
            scope.setTag('path', req.path);
            scope.setTag('method', req.method);
            scope.setContext('request', {
                path: req.path,
                method: req.method,
                params: req.params,
                query: req.query,
            });

            if (req.user?.id || req.user?.email) {
                scope.setUser({
                    id: req.user?.id,
                    email: req.user?.email,
                });
            }
        }

        Sentry.captureException(normalizedError);
    });
}
