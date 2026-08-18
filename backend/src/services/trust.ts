import { prisma } from '../db/prisma.js';
import { buildPastActivityWhere } from './sessionState.js';

export type TrustSummary = {
    averageRating: number | null;
    reviewCount: number;
    completedSessions: number;
};

export async function getTrustSummaryMap(userIds: string[]) {
    const uniqueIds = Array.from(
        new Set(userIds.filter((value): value is string => typeof value === 'string')),
    );

    const result = new Map<string, TrustSummary>();
    if (uniqueIds.length === 0) {
        return result;
    }

    const [reviewAgg, pastMatchedActivities] = await Promise.all([
        prisma.review.groupBy({
            by: ['targetUserId'],
            where: {
                targetUserId: { in: uniqueIds },
            },
            _count: {
                _all: true,
            },
            _avg: {
                rating: true,
            },
        }),
        prisma.activity.findMany({
            where: {
                canceledAt: null,
                acceptedByUserId: { not: null },
                creatorOutcome: 'COMPLETED',
                acceptedOutcome: 'COMPLETED',
                AND: [
                    buildPastActivityWhere(new Date()),
                    {
                        OR: [
                            { userId: { in: uniqueIds } },
                            { acceptedByUserId: { in: uniqueIds } },
                        ],
                    },
                ],
            },
            select: {
                id: true,
                userId: true,
                acceptedByUserId: true,
            },
        }),
    ]);

    const completedSessionCount = new Map<string, number>();
    for (const activity of pastMatchedActivities) {
        completedSessionCount.set(
            activity.userId,
            (completedSessionCount.get(activity.userId) ?? 0) + 1,
        );

        if (activity.acceptedByUserId) {
            completedSessionCount.set(
                activity.acceptedByUserId,
                (completedSessionCount.get(activity.acceptedByUserId) ?? 0) + 1,
            );
        }
    }

    for (const userId of uniqueIds) {
        result.set(userId, {
            averageRating: null,
            reviewCount: 0,
            completedSessions: completedSessionCount.get(userId) ?? 0,
        });
    }

    for (const row of reviewAgg) {
        result.set(row.targetUserId, {
            averageRating:
                typeof row._avg.rating === 'number'
                    ? Number(row._avg.rating.toFixed(1))
                    : null,
            reviewCount: row._count._all,
            completedSessions:
                completedSessionCount.get(row.targetUserId) ?? 0,
        });
    }

    return result;
}
