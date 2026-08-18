import { api, getApiErrorMessage } from './client';
import type { TrustSummary } from '../types/trust';

export type ReviewSummaryResponse = {
    averageRating: number | null;
    receivedCount: number;
    completedSessions: number;
    breakdown: { rating: number; count: number }[];
    recentReceived: Array<{
        id: string;
        rating: number;
        comment?: string | null;
        createdAt: string;
        reviewer: {
            id: string;
            firstName: string;
            lastName: string;
            profilePicture?: string | null;
        };
        activity: {
            id: string;
            title: string;
            startsAt: string;
        };
    }>;
};

export type PendingReview = {
    activityId: string;
    title: string;
    startsAt: string;
    confirmedStartsAt?: string | null;
    type: string;
    durationMin: number;
    intensity?: string | null;
    partner: {
        id: string;
        firstName: string;
        lastName: string;
        fitnessLevel: string;
        profilePicture?: string | null;
        city?: string | null;
        country?: string | null;
        trust: TrustSummary;
    };
};

type PendingReviewsResponse = {
    pending: PendingReview[];
};

type CreateReviewInput = {
    activityId: string;
    rating: number;
    comment?: string;
};

export async function getMyReviewSummary(): Promise<ReviewSummaryResponse> {
    try {
        const { data } = await api.get<ReviewSummaryResponse>('/reviews/me');
        return data;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to load review summary'),
        );
    }
}

export async function getPendingReviews(): Promise<PendingReview[]> {
    try {
        const { data } = await api.get<PendingReviewsResponse>(
            '/reviews/pending',
        );
        return data.pending;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to load pending reviews'),
        );
    }
}

export async function createOrUpdateReview(input: CreateReviewInput) {
    try {
        const { data } = await api.post('/reviews', input);
        return data;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to save review'),
        );
    }
}
