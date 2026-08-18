// frontend/src/api/matchApi.ts
import { api, getApiErrorMessage } from './client';
import type { TrustSummary } from '../types/trust';

export type MatchSuggestion = {
    activityId: string;
    title: string;
    type: string;
    notes?: string | null;
    startsAt: string;
    isFlexibleSchedule?: boolean;
    durationMin: number;
    maxParticipants?: number;
    intensity?: string | null;
    creator: {
        id: string;
        firstName: string;
        lastName: string;
        age: number;
        fitnessLevel: string;
        bio?: string | null;
        profilePicture?: string | null;
        profilePictures?: string[];
        city?: string | null;
        country?: string | null;
        trust: TrustSummary;
    };
    distanceKm: number;
    locationLabel: string;
};

export type MatchDiscoveryContext = {
    state: 'ready' | 'needs_location' | 'needs_verification' | 'empty';
    requestedRadiusKm: number;
    usedRadiusKm: number;
    searchExpanded: boolean;
    totalSuggestions: number;
    headline: string;
    message: string;
    action: 'none' | 'refresh' | 'open_profile' | 'clear_filters';
    nearestSuggestionDistanceKm?: number;
};

export type MatchSuggestionsResponse = {
    suggestions: MatchSuggestion[];
    context: MatchDiscoveryContext;
};

type MatchSuggestionParams = {
    type?: string;
    radiusKm?: number;
    limit?: number;
};

export async function getMatchSuggestions(
    params: MatchSuggestionParams = {},
): Promise<MatchSuggestionsResponse> {
    try {
        const { data } = await api.get<MatchSuggestionsResponse>(
            '/matches/suggestions',
            {
                params,
            },
        );
        return data;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to load match suggestions'),
        );
    }
}
