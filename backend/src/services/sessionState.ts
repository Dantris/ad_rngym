import type {
    Prisma,
    SessionCheckInStatus,
    SessionOutcome,
} from '@prisma/client';

export type SessionOutcomeStatus =
    | 'PENDING'
    | 'COMPLETED'
    | 'CANCELED'
    | 'NO_SHOW';

type ActivityTimingInput = {
    startsAt: Date;
    confirmedStartsAt?: Date | null;
};

type ActivityOutcomeInput = ActivityTimingInput & {
    userId: string;
    acceptedByUserId?: string | null;
    creatorOutcome?: SessionOutcome | null;
    acceptedOutcome?: SessionOutcome | null;
};

type ActivityCheckInInput = ActivityTimingInput & {
    userId: string;
    acceptedByUserId?: string | null;
    creatorCheckInStatus?: SessionCheckInStatus | null;
    creatorCheckInAt?: Date | null;
    acceptedCheckInStatus?: SessionCheckInStatus | null;
    acceptedCheckInAt?: Date | null;
};

const SESSION_CHECK_IN_WINDOW_MS = 12 * 60 * 60 * 1000;

export function getActualStartsAt(activity: ActivityTimingInput) {
    return activity.confirmedStartsAt ?? activity.startsAt;
}

export function canCheckInToSession(activity: ActivityTimingInput) {
    if (!activity.confirmedStartsAt) {
        return false;
    }

    const actualStartsAt = getActualStartsAt(activity).getTime();
    const diff = actualStartsAt - Date.now();

    return diff >= 0 && diff <= SESSION_CHECK_IN_WINDOW_MS;
}

export function buildUpcomingActivityWhere(
    now: Date,
): Prisma.ActivityWhereInput {
    return {
        OR: [
            {
                confirmedStartsAt: { gte: now },
            },
            {
                confirmedStartsAt: null,
                startsAt: { gte: now },
            },
        ],
    };
}

export function buildPastActivityWhere(now: Date): Prisma.ActivityWhereInput {
    return {
        OR: [
            {
                confirmedStartsAt: { lt: now },
            },
            {
                confirmedStartsAt: null,
                startsAt: { lt: now },
            },
        ],
    };
}

export function getSessionOutcomeStatus(
    creatorOutcome?: SessionOutcome | null,
    acceptedOutcome?: SessionOutcome | null,
): SessionOutcomeStatus {
    if (creatorOutcome === 'NO_SHOW' || acceptedOutcome === 'NO_SHOW') {
        return 'NO_SHOW';
    }

    if (creatorOutcome === 'CANCELED' || acceptedOutcome === 'CANCELED') {
        return 'CANCELED';
    }

    if (
        creatorOutcome === 'COMPLETED' &&
        acceptedOutcome === 'COMPLETED'
    ) {
        return 'COMPLETED';
    }

    return 'PENDING';
}

export function buildSessionOutcomeSummary(
    activity: ActivityOutcomeInput,
    meId: string,
    hasReviewed: boolean,
) {
    if (!activity.acceptedByUserId) {
        return null;
    }

    const actualStartsAt = getActualStartsAt(activity);
    const isPast = actualStartsAt.getTime() < Date.now();
    const myOutcome =
        activity.userId === meId
            ? activity.creatorOutcome ?? null
            : activity.acceptedOutcome ?? null;
    const partnerOutcome =
        activity.userId === meId
            ? activity.acceptedOutcome ?? null
            : activity.creatorOutcome ?? null;
    const status = getSessionOutcomeStatus(
        activity.creatorOutcome,
        activity.acceptedOutcome,
    );

    return {
        actualStartsAt,
        isPast,
        myOutcome,
        partnerOutcome,
        status,
        needsMyResponse: isPast && myOutcome == null,
        canReview: status === 'COMPLETED' && !hasReviewed,
        hasReviewed,
    };
}

export function buildSessionCheckInSummary(
    activity: ActivityCheckInInput,
    meId: string,
) {
    if (!activity.acceptedByUserId || !activity.confirmedStartsAt) {
        return null;
    }

    const myStatus =
        activity.userId === meId
            ? activity.creatorCheckInStatus ?? null
            : activity.acceptedCheckInStatus ?? null;
    const partnerStatus =
        activity.userId === meId
            ? activity.acceptedCheckInStatus ?? null
            : activity.creatorCheckInStatus ?? null;
    const myUpdatedAt =
        activity.userId === meId
            ? activity.creatorCheckInAt ?? null
            : activity.acceptedCheckInAt ?? null;
    const partnerUpdatedAt =
        activity.userId === meId
            ? activity.acceptedCheckInAt ?? null
            : activity.creatorCheckInAt ?? null;

    return {
        actualStartsAt: getActualStartsAt(activity),
        isAvailable: canCheckInToSession(activity),
        myStatus,
        partnerStatus,
        myUpdatedAt,
        partnerUpdatedAt,
    };
}
