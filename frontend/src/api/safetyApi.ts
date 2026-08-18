import { api, getApiErrorMessage } from './client';
import type {
    SafetyReportReason,
    SafetyStatus,
} from '../types/safety';

type SafetyStatusResponse = {
    status: SafetyStatus;
};

type BlockResponse = {
    status: SafetyStatus;
};

type ReportUserInput = {
    targetUserId: string;
    activityId?: string;
    reason: SafetyReportReason;
    details?: string;
};

export async function getSafetyStatus(
    userId: string,
): Promise<SafetyStatus> {
    try {
        const { data } = await api.get<SafetyStatusResponse>(
            `/safety/status/${userId}`,
        );
        return data.status;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to load safety status'),
        );
    }
}

export async function blockUser(userId: string): Promise<SafetyStatus> {
    try {
        const { data } = await api.post<BlockResponse>('/safety/blocks', {
            userId,
        });
        return data.status;
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Failed to block user'));
    }
}

export async function unblockUser(userId: string): Promise<SafetyStatus> {
    try {
        const { data } = await api.delete<BlockResponse>(
            `/safety/blocks/${userId}`,
        );
        return data.status;
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Failed to unblock user'));
    }
}

export async function reportUser(input: ReportUserInput): Promise<void> {
    try {
        await api.post('/safety/reports', input);
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Failed to send report'));
    }
}
