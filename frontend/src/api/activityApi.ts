import { api, getApiErrorMessage } from './client';
import type { TrustSummary } from '../types/trust';

export type SessionOutcome = 'COMPLETED' | 'CANCELED' | 'NO_SHOW';
export type SessionCheckInStatus = 'ON_MY_WAY' | 'RUNNING_LATE' | 'ARRIVED';
export type ActivityInterestStatus =
    | 'PENDING'
    | 'ACCEPTED'
    | 'DECLINED'
    | 'WAITLISTED'
    | 'CANCELED';

export type SessionOutcomeSummary = {
    actualStartsAt: string;
    isPast: boolean;
    myOutcome?: SessionOutcome | null;
    partnerOutcome?: SessionOutcome | null;
    status: 'PENDING' | 'COMPLETED' | 'CANCELED' | 'NO_SHOW';
    needsMyResponse: boolean;
    canReview: boolean;
    hasReviewed: boolean;
};

export type SessionCheckInSummary = {
    actualStartsAt: string;
    isAvailable: boolean;
    myStatus?: SessionCheckInStatus | null;
    partnerStatus?: SessionCheckInStatus | null;
    myUpdatedAt?: string | null;
    partnerUpdatedAt?: string | null;
};

export type ActivitySummary = {
    id: string;
    userId: string;
    type: string;
    title: string;
    notes?: string | null;
    startsAt: string;
    visibilityRadiusKm: number;
    isFlexibleSchedule?: boolean;
    confirmedStartsAt?: string | null;
    meetingPoint?: string | null;
    meetingNotes?: string | null;
    durationMin: number;
    maxParticipants?: number;
    intensity?: string | null;
    createdAt: string;
    updatedAt: string;
    acceptedByUserId?: string | null;
    canceledAt?: string | null;
    creatorOutcome?: SessionOutcome | null;
    acceptedOutcome?: SessionOutcome | null;
    partner?: {
        id: string;
        firstName: string;
        lastName: string;
        age?: number;
        fitnessLevel: string;
        bio?: string | null;
        profilePicture?: string | null;
        profilePictures?: string[];
        city?: string | null;
        country?: string | null;
        trust: TrustSummary;
    } | null;
    lastMessage?: {
        id: string;
        body: string;
        createdAt: string;
        senderId: string;
        readAt?: string | null;
    } | null;
    unreadCount?: number;
    interestCount?: number;
    sessionOutcome?: SessionOutcomeSummary | null;
    sessionCheckIn?: SessionCheckInSummary | null;
};

export type CreateActivityInput = {
    type: string;
    title: string;
    notes?: string;
    startsAt: string;
    visibilityRadiusKm?: number;
    isFlexibleSchedule?: boolean;
    durationMin: number;
    maxParticipants?: number;
    intensity?: string;
};

export type UpdateActivityInput = Partial<CreateActivityInput>;

export type UpdateActivityPlanInput = {
    confirmedStartsAt: string;
    meetingPoint?: string;
    meetingNotes?: string;
};

export type UpdateActivityOutcomeInput = {
    outcome: SessionOutcome;
};

export type UpdateActivityCheckInInput = {
    status: SessionCheckInStatus;
};

export type ActivityCandidate = {
    id: string;
    firstName: string;
    lastName: string;
    age: number;
    fitnessLevel: string;
    interests: string[];
    bio?: string | null;
    profilePicture?: string | null;
    profilePictures?: string[];
    city?: string | null;
    country?: string | null;
    trust: TrustSummary;
    distanceKm: number;
    locationLabel: string;
    matchReason: string;
    source: 'incoming_interest' | 'reciprocal_request';
    interestId?: string;
    interestMessage?: string | null;
    interestStatus?: ActivityInterestStatus;
    interestedAt?: string;
    activeRequestCount: number;
    activeRequest?: {
        id: string;
        type: string;
        title: string;
        notes?: string | null;
        startsAt: string;
        visibilityRadiusKm?: number;
        isFlexibleSchedule?: boolean;
        durationMin: number;
        maxParticipants?: number;
        intensity?: string | null;
    } | null;
};

export type CandidateQueueMode = 'interested' | 'broader';

export type ActivityCandidatesResult = {
    candidates: ActivityCandidate[];
    queue: {
        mode: CandidateQueueMode;
        interestedCount: number;
        broaderCount: number;
    };
};

export type UpcomingActivitiesResponse = {
    created: ActivitySummary[];
    joined: ActivitySummary[];
};

export type PastActivitiesResponse = UpcomingActivitiesResponse;
export type ActivityRole = 'Created' | 'Joined';

type CreateActivityResponse = {
    activity: ActivitySummary;
};

type GetActivityResponse = {
    activity: ActivitySummary;
    role: ActivityRole;
};

type ExpressInterestResponse = {
    interest: {
        id: string;
        activityId: string;
        userId: string;
        createdAt: string;
        message?: string | null;
        status: ActivityInterestStatus;
        decidedAt?: string | null;
        alreadyInterested: boolean;
    };
};

type SelectCandidateInput = {
    userId: string;
    candidateActivityId?: string;
};

export async function acceptActivity(
    activityId: string,
): Promise<ActivitySummary> {
    try {
        const { data } = await api.post<{ activity: ActivitySummary }>(
            `/activities/${activityId}/accept`,
        );
        return data.activity;
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Failed to join activity'));
    }
}

export async function expressActivityInterest(
    activityId: string,
    input: { message?: string } = {},
): Promise<ExpressInterestResponse['interest']> {
    try {
        const { data } = await api.post<ExpressInterestResponse>(
            `/activities/${activityId}/interest`,
            input,
        );
        return data.interest;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to send interest'),
        );
    }
}

export async function declineActivityCandidate(
    activityId: string,
    userId: string,
): Promise<void> {
    try {
        await api.post(`/activities/${activityId}/candidates/${userId}/decline`);
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to decline interest'),
        );
    }
}

export async function getUpcomingActivities(): Promise<UpcomingActivitiesResponse> {
    try {
        const { data } = await api.get<UpcomingActivitiesResponse>(
            '/activities/me/upcoming',
        );
        return data;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to load upcoming activities'),
        );
    }
}

export async function getPastActivities(): Promise<PastActivitiesResponse> {
    try {
        const { data } = await api.get<PastActivitiesResponse>(
            '/activities/me/past',
        );
        return data;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to load past activities'),
        );
    }
}

export async function getActivityById(
    activityId: string,
): Promise<GetActivityResponse> {
    try {
        const { data } = await api.get<GetActivityResponse>(
            `/activities/${activityId}`,
        );
        return data;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to load activity'),
        );
    }
}

export async function createActivity(
    input: CreateActivityInput,
): Promise<ActivitySummary> {
    try {
        const { data } = await api.post<CreateActivityResponse>(
            '/activities',
            input,
        );
        return data.activity;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to create activity'),
        );
    }
}

export async function updateActivity(
    activityId: string,
    input: UpdateActivityInput,
): Promise<ActivitySummary> {
    try {
        const { data } = await api.patch<CreateActivityResponse>(
            `/activities/${activityId}`,
            input,
        );
        return data.activity;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to update activity'),
        );
    }
}

export async function cancelActivity(activityId: string): Promise<void> {
    try {
        await api.post(`/activities/${activityId}/cancel`);
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to cancel activity'),
        );
    }
}

export async function updateActivityPlan(
    activityId: string,
    input: UpdateActivityPlanInput,
): Promise<ActivitySummary> {
    try {
        const { data } = await api.patch<CreateActivityResponse>(
            `/activities/${activityId}/plan`,
            input,
        );
        return data.activity;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to update session plan'),
        );
    }
}

export async function updateActivityOutcome(
    activityId: string,
    input: UpdateActivityOutcomeInput,
): Promise<ActivitySummary> {
    try {
        const { data } = await api.patch<CreateActivityResponse>(
            `/activities/${activityId}/outcome`,
            input,
        );
        return data.activity;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to update session outcome'),
        );
    }
}

export async function updateActivityCheckIn(
    activityId: string,
    input: UpdateActivityCheckInInput,
): Promise<ActivitySummary> {
    try {
        const { data } = await api.patch<CreateActivityResponse>(
            `/activities/${activityId}/check-in`,
            input,
        );
        return data.activity;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to update day-of check-in'),
        );
    }
}

export async function getActivityCandidates(
    activityId: string,
    mode: CandidateQueueMode = 'interested',
): Promise<ActivityCandidatesResult> {
    try {
        const { data } = await api.get<ActivityCandidatesResult>(
            `/activities/${activityId}/candidates`,
            {
                params: { mode },
            },
        );
        return data;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to load partner candidates'),
        );
    }
}

export async function selectActivityCandidate(
    activityId: string,
    input: SelectCandidateInput,
): Promise<ActivitySummary> {
    try {
        const { data } = await api.post<CreateActivityResponse>(
            `/activities/${activityId}/select-candidate`,
            input,
        );
        return data.activity;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to select partner'),
        );
    }
}
