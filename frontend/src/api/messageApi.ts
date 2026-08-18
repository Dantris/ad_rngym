import { api, getApiErrorMessage } from './client';

export type Message = {
    id: string;
    activityId: string;
    senderId: string;
    recipientId: string;
    body: string;
    createdAt: string;
    readAt?: string | null;
};

export type MessagesResponse = {
    messages: Message[];
};

export async function getMessages(
    activityId: string,
): Promise<MessagesResponse> {
    try {
        const { data } = await api.get<MessagesResponse>(
            `/messages/${activityId}`,
        );
        return data;
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Failed to load messages'));
    }
}

export async function sendMessage(
    activityId: string,
    body: string,
): Promise<Message> {
    try {
        const { data } = await api.post<{ message: Message }>('/messages', {
            activityId,
            body,
        });
        return data.message;
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Failed to send message'));
    }
}

export async function markMessagesRead(activityId: string): Promise<number> {
    try {
        const { data } = await api.post<{ updated: number }>(
            `/messages/${activityId}/read`,
        );
        return data.updated;
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Failed to mark messages read'));
    }
}
