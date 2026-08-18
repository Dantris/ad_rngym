import { api } from './client';
import type { ResolvedProfileLocation } from '../utils/profileLocation';

export type CitySuggestion = {
    placeId: string;
    description?: string;
    mainText: string;
    secondaryText?: string;
    country?: string;
};

export async function searchCitySuggestions(input: {
    query: string;
    countryCode?: string;
}) {
    const response = await api.get<{
        configured?: boolean;
        suggestions: CitySuggestion[];
    }>(
        '/locations/cities',
        {
            params: {
                q: input.query,
                ...(input.countryCode ? { country: input.countryCode } : {}),
            },
        },
    );

    if (response.data.configured === false) {
        throw new Error('Location search is not configured.');
    }

    return response.data.suggestions;
}

export async function resolveCitySuggestion(placeId: string) {
    const response = await api.get<{
        location: ResolvedProfileLocation & {
            countryCode?: string;
            placeId?: string;
        };
    }>('/locations/place', {
        params: { placeId },
    });

    return response.data.location;
}
