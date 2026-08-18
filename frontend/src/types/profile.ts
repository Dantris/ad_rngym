import type { TrustSummary } from './trust';

export type PublicPartnerProfileParams = {
    id: string;
    activityId?: string;
    name: string;
    age?: number;
    activity: string;
    location: string;
    level?: string;
    distanceKm?: number;
    title?: string;
    notes?: string | null;
    bio?: string | null;
    startsAt?: string;
    isFlexibleSchedule?: boolean;
    durationMin?: number;
    maxParticipants?: number;
    intensity?: string | null;
    image?: string | null;
    photos?: string[];
    trust?: TrustSummary;
};
