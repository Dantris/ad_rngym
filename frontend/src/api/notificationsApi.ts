import { api, getApiErrorMessage } from './client';

type RegisterPushTokenInput = {
    token: string;
    platform?: string;
};

type SendPushTestInput = {
    title?: string;
    body?: string;
};

export async function registerPushToken(
    input: RegisterPushTokenInput,
): Promise<void> {
    try {
        await api.post('/notifications/push-token', input);
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to register push token'),
        );
    }
}

export async function unregisterPushToken(token: string): Promise<void> {
    try {
        await api.delete('/notifications/push-token', {
            data: { token },
        });
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to unregister push token'),
        );
    }
}

export async function sendPushTest(
    input: SendPushTestInput = {},
): Promise<void> {
    try {
        await api.post('/notifications/push/test', input);
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to send test push'),
        );
    }
}
