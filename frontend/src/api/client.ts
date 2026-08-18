// frontend/src/api/client.ts
import axios from 'axios';
import {
    addMonitoringBreadcrumb,
    captureAppException,
} from '../monitoring/sentry';
import { API_BASE_URL } from '../constants/config';

export const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json',
    },
});

let authToken: string | null = null;
let unauthorizedHandler: (() => boolean | void | Promise<boolean | void>) | null =
    null;
let isHandlingUnauthorized = false;

export function setAuthToken(token: string | null) {
    authToken = token;
}

export function setUnauthorizedHandler(
    handler: (() => boolean | void | Promise<boolean | void>) | null,
) {
    unauthorizedHandler = handler;
}

export function getApiErrorMessage(
    error: unknown,
    fallback = 'Request failed',
) {
    if (axios.isAxiosError(error)) {
        const apiError = error.response?.data as { error?: string } | undefined;
        return apiError?.error || error.message || fallback;
    }

    if (error instanceof Error) {
        return error.message;
    }

    return fallback;
}

api.interceptors.request.use((config) => {
    if (authToken) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${authToken}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        if (axios.isAxiosError(error)) {
            const requestUrl = error.config?.url || 'unknown';
            const method = (error.config?.method || 'get').toUpperCase();
            const status = error.response?.status;

            if (!status || status >= 500) {
                addMonitoringBreadcrumb({
                    category: 'http',
                    message: `${method} ${requestUrl}`,
                    level: 'error',
                    data: {
                        status: status ?? 'network_error',
                    },
                });
                captureAppException(error, {
                    area: 'api.response',
                    data: {
                        url: requestUrl,
                        method,
                        status: status ?? null,
                    },
                });
            }
        }

        if (
            axios.isAxiosError(error) &&
            error.response?.status === 401 &&
            authToken &&
            unauthorizedHandler &&
            !isHandlingUnauthorized
        ) {
            const requestUrl = error.config?.url || '';
            const isAuthAttempt =
                requestUrl.includes('/auth/login') ||
                requestUrl.includes('/auth/register') ||
                requestUrl.includes('/auth/refresh');
            const requestConfig = error.config as
                | (typeof error.config & { _retry?: boolean })
                | undefined;

            if (!isAuthAttempt && requestConfig && !requestConfig._retry) {
                isHandlingUnauthorized = true;
                try {
                    const didRefresh = await unauthorizedHandler();
                    if (didRefresh) {
                        requestConfig._retry = true;
                        return api(requestConfig);
                    }
                } finally {
                    isHandlingUnauthorized = false;
                }
            }
        }

        return Promise.reject(error);
    },
);
