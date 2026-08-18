import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { requireAuth, requireVerified, type AuthRequest } from '../middleware/auth.js';
import type {
    ActivityInterestStatus,
    Prisma,
    SessionCheckInStatus,
    SessionOutcome,
} from '@prisma/client';
import { sendPushToUser } from '../services/pushNotifications.js';
import { sendActivityCanceledEmail } from '../services/mailer.js';
import {
    getExcludedUserIdsForSafety,
    hasSafetyBlockBetween,
} from '../services/safety.js';
import { getTrustSummaryMap } from '../services/trust.js';
import {
    safeTrackTelemetryEvent,
    TELEMETRY_EVENTS,
} from '../services/telemetry.js';
import {
    clampDiscoveryRadiusKm,
    getMutualRadiusKm,
    hasMeaningfulLocation,
    isActivityTypeAllowed,
    MAX_DISCOVERY_RADIUS_KM,
    normalizeActivityTypePreferences,
} from '../services/discovery.js';
import {
    buildPastActivityWhere,
    buildSessionCheckInSummary,
    buildSessionOutcomeSummary,
    buildUpcomingActivityWhere,
    canCheckInToSession,
    getActualStartsAt,
} from '../services/sessionState.js';

// --------- Schemas ---------
const createActivitySchema = z.object({
    type: z.string().min(1),
    title: z.string().min(1),
    notes: z.string().optional(),
    startsAt: z.coerce.date(),
    visibilityRadiusKm: z.coerce.number().int().min(1).max(MAX_DISCOVERY_RADIUS_KM).optional(),
    isFlexibleSchedule: z.coerce.boolean().optional(),
    durationMin: z.number().int().positive(),
    maxParticipants: z.coerce.number().int().min(1).max(8).optional(),
    intensity: z.string().optional(), // "LOW" | "MEDIUM" | "HIGH"
});

const updateActivitySchema = createActivitySchema.partial();
const updateActivityPlanSchema = z.object({
    confirmedStartsAt: z.coerce.date(),
    meetingPoint: z.string().trim().max(200).optional(),
    meetingNotes: z.string().trim().max(1000).optional(),
});
const updateActivityOutcomeSchema = z.object({
    outcome: z.enum(['COMPLETED', 'CANCELED', 'NO_SHOW']),
});
const updateActivityCheckInSchema = z.object({
    status: z.enum(['ON_MY_WAY', 'RUNNING_LATE', 'ARRIVED']),
});
const activityIdParamsSchema = z.object({
    id: z.string().uuid(),
});
const candidateQueueQuerySchema = z.object({
    mode: z.enum(['interested', 'broader']).default('interested'),
});
const selectCandidateSchema = z.object({
    userId: z.string().uuid(),
    candidateActivityId: z.string().uuid().optional(),
});
const expressInterestSchema = z.object({
    message: z.string().trim().max(300).optional(),
});
const candidateUserParamsSchema = z.object({
    id: z.string().uuid(),
    userId: z.string().uuid(),
});

const listQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),

    // discovery filters
    type: z.string().optional(),
    include: z.enum(['all']).optional(), // include=all -> do NOT auto-hide accepted/canceled/past
    mine: z.coerce.boolean().optional(), // mine=1 -> only my activities
    ownerId: z.string().uuid().optional(), // ownerId=<uuid> -> another user's activities
    accepted: z.coerce.boolean().optional(), // accepted=1 -> activities I accepted

    // time window (optional)
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),

    // location discovery: near=lat,lng & radiusKm
    near: z
        .string()
        .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/)
        .optional(),
    radiusKm: z.coerce.number().positive().max(MAX_DISCOVERY_RADIUS_KM).default(25),
});

// --------- Helpers ---------
function parseNearParam(near?: string) {
    if (!near) return null;
    const [latStr, lngStr] = near.split(',');
    const lat = Number(latStr);
    const lng = Number(lngStr);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
    return { lat, lng };
}

function latLngBounds(lat: number, lng: number, radiusKm: number) {
    const dLat = radiusKm / 111; // ~111km per degree lat
    const dLng = radiusKm / (111 * Math.cos((lat * Math.PI) / 180) || 1);

    return {
        minLat: lat - dLat,
        maxLat: lat + dLat,
        minLng: lng - dLng,
        maxLng: lng + dLng,
    };
}

function toRadians(value: number) {
    return (value * Math.PI) / 180;
}

function distanceKmBetween(
    aLat: number,
    aLng: number,
    bLat: number,
    bLng: number,
) {
    const earthRadiusKm = 6371;
    const dLat = toRadians(bLat - aLat);
    const dLng = toRadians(bLng - aLng);

    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);

    const a =
        sinLat * sinLat +
        Math.cos(toRadians(aLat)) *
            Math.cos(toRadians(bLat)) *
            sinLng *
            sinLng;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return earthRadiusKm * c;
}

function getAge(dateOfBirth: Date) {
    const today = new Date();
    let age = today.getFullYear() - dateOfBirth.getFullYear();
    const hasBirthdayPassed =
        today.getMonth() > dateOfBirth.getMonth() ||
        (today.getMonth() === dateOfBirth.getMonth() &&
            today.getDate() >= dateOfBirth.getDate());

    if (!hasBirthdayPassed) {
        age -= 1;
    }

    return age;
}

// Lean payload
const activitySelect = {
    id: true,
    userId: true,
    type: true,
    title: true,
    notes: true,
    startsAt: true,
    visibilityRadiusKm: true,
    isFlexibleSchedule: true,
    confirmedStartsAt: true,
    meetingPoint: true,
    meetingNotes: true,
    durationMin: true,
    maxParticipants: true,
    intensity: true,
    createdAt: true,
    updatedAt: true,
    acceptedByUserId: true,
    canceledAt: true,
    creatorOutcome: true,
    acceptedOutcome: true,
    creatorCheckInStatus: true,
    creatorCheckInAt: true,
    acceptedCheckInStatus: true,
    acceptedCheckInAt: true,
} satisfies Prisma.ActivitySelect;

const activityPartnerSelect = {
    id: true,
    firstName: true,
    lastName: true,
    fitnessLevel: true,
    bio: true,
    dateOfBirth: true,
    profilePicture: true,
    profilePictures: true,
    city: true,
    country: true,
} satisfies Prisma.UserSelect;

const activityLastMessageSelect = {
    id: true,
    body: true,
    createdAt: true,
    senderId: true,
    readAt: true,
} satisfies Prisma.MessageSelect;

type ActivityRecord = Prisma.ActivityGetPayload<{
    select: typeof activitySelect;
}>;

type ActivityRole = 'Created' | 'Joined';

async function findPlanEligibleActivity(activityId: string) {
    return prisma.activity.findUnique({
        where: { id: activityId },
        select: {
            id: true,
            userId: true,
            acceptedByUserId: true,
            canceledAt: true,
            startsAt: true,
            confirmedStartsAt: true,
            creatorOutcome: true,
            acceptedOutcome: true,
            creatorCheckInStatus: true,
            creatorCheckInAt: true,
            acceptedCheckInStatus: true,
            acceptedCheckInAt: true,
            title: true,
        },
    });
}

function sortActivitiesByActualStartsAt(activities: ActivityRecord[]) {
    return [...activities].sort(
        (left, right) =>
            getActualStartsAt(left).getTime() - getActualStartsAt(right).getTime(),
    );
}

async function enrichActivities(
    activities: ActivityRecord[],
    role: ActivityRole,
    meId: string,
) {
    if (activities.length === 0) {
        return [];
    }

    const partnerIds = Array.from(
        new Set(
            activities
                .map((activity) =>
                    role === 'Created'
                        ? activity.acceptedByUserId
                        : activity.userId,
                )
                .filter((value): value is string => typeof value === 'string'),
        ),
    );

    const interestVisibleActivityIds =
        role === 'Created'
            ? activities
                  .filter(
                      (activity) =>
                          !activity.acceptedByUserId &&
                          !activity.canceledAt &&
                          getActualStartsAt(activity).getTime() >= Date.now(),
                  )
                  .map((activity) => activity.id)
            : [];

    const [partners, unreadGrouped, latestMessages, interestGrouped, myReviews] = await Promise.all([
        partnerIds.length > 0
            ? prisma.user.findMany({
                  where: {
                      id: { in: partnerIds },
                  },
                  select: activityPartnerSelect,
              })
            : Promise.resolve([]),
        prisma.message.groupBy({
            by: ['activityId'],
            where: {
                activityId: { in: activities.map((activity) => activity.id) },
                recipientId: meId,
                readAt: null,
            },
            _count: {
                _all: true,
            },
        }),
        Promise.all(
            activities.map(async (activity) => {
                const latestMessage = await prisma.message.findFirst({
                    where: { activityId: activity.id },
                    orderBy: { createdAt: 'desc' },
                    select: activityLastMessageSelect,
                });

                return [activity.id, latestMessage] as const;
            }),
        ),
        interestVisibleActivityIds.length > 0
            ? prisma.activityInterest.groupBy({
                  by: ['activityId'],
                  where: {
                      activityId: { in: interestVisibleActivityIds },
                      status: 'PENDING',
                  },
                  _count: {
                      _all: true,
                  },
              })
            : Promise.resolve([]),
        prisma.review.findMany({
            where: {
                activityId: { in: activities.map((activity) => activity.id) },
                reviewerId: meId,
            },
            select: {
                activityId: true,
            },
        }),
    ]);

    const partnerMap = new Map(partners.map((partner) => [partner.id, partner]));
    const trustMap = await getTrustSummaryMap(partnerIds);
    const unreadCountMap = new Map(
        unreadGrouped.map((row) => [row.activityId, row._count._all]),
    );
    const latestMessageMap = new Map(latestMessages);
    const interestCountMap = new Map(
        interestGrouped.map((row) => [row.activityId, row._count._all]),
    );
    const interestVisibleActivityIdsSet = new Set(interestVisibleActivityIds);
    const reviewedActivityIds = new Set(
        myReviews.map((review) => review.activityId),
    );

    return activities.map((activity) => {
        const partnerId =
            role === 'Created' ? activity.acceptedByUserId : activity.userId;

        return {
            ...activity,
            partner:
                typeof partnerId === 'string'
                    ? (() => {
                        const partner = partnerMap.get(partnerId);
                        if (!partner) {
                            return null;
                        }

                        return {
                            ...partner,
                            trust:
                                trustMap.get(partnerId) ?? {
                                    averageRating: null,
                                    reviewCount: 0,
                                    completedSessions: 0,
                                },
                        };
                    })()
                    : null,
            lastMessage: latestMessageMap.get(activity.id) ?? null,
            unreadCount: unreadCountMap.get(activity.id) ?? 0,
            interestCount: interestVisibleActivityIdsSet.has(activity.id)
                ? (interestCountMap.get(activity.id) ?? 0)
                : undefined,
            sessionOutcome: buildSessionOutcomeSummary(
                activity,
                meId,
                reviewedActivityIds.has(activity.id),
            ),
            sessionCheckIn: buildSessionCheckInSummary(activity, meId),
        };
    });
}

// --------- Router ---------
const router = Router();

/**
 * Shared list handler (for "/" and "/feed").
 */
const listHandler = async (req: AuthRequest, res: any) => {
    const parse = listQuerySchema.safeParse(req.query);
    if (!parse.success) {
        return res
            .status(400)
            .json({ error: 'Invalid query', details: parse.error.flatten() });
    }

    const {
        page,
        pageSize,
        type,
        include,
        mine,
        ownerId,
        accepted,
        from,
        to,
        near,
        radiusKm,
    } = parse.data;

    const now = new Date();
    const autoHide = include !== 'all';
    const isViewingOtherOwnersActivities =
        typeof ownerId === 'string' && ownerId !== req.user!.id;
    const excludedUserIds =
        !mine && !ownerId && !accepted
            ? await getExcludedUserIdsForSafety(req.user!.id)
            : [];

    const where: Prisma.ActivityWhereInput = {};

    if (type) where.type = type;
    if (excludedUserIds.length > 0) {
        where.userId = { notIn: excludedUserIds };
    }

    // Ownership / accepted filters
    if (mine) {
        where.userId = req.user!.id;
    } else if (ownerId) {
        where.userId = ownerId;
    }

    if (accepted) {
        where.acceptedByUserId = req.user!.id;
    } else if (isViewingOtherOwnersActivities) {
        // Privacy boundary: other users can only see still-open public posts,
        // never a creator's matched sessions, check-ins, or planning state.
        where.acceptedByUserId = null;
        where.canceledAt = null;
        where.startsAt = { gte: now };
    } else if (autoHide) {
        // Default discovery: only open, future activities
        where.acceptedByUserId = null;
        where.canceledAt = null;
        where.startsAt = { gte: now };
    }

    // Optional time window
    if (from || to) {
        const existing =
            typeof where.startsAt === 'object' && where.startsAt !== null
                ? (where.startsAt as Prisma.DateTimeFilter)
                : {};

        const startsAtCondition: Prisma.DateTimeFilter = { ...existing };
        if (from) startsAtCondition.gte = from;
        if (to) startsAtCondition.lte = to;
        where.startsAt = startsAtCondition;
    }

    // Location filter (by creator's location)
    const center = parseNearParam(near);
    if (center) {
        const { minLat, maxLat, minLng, maxLng } = latLngBounds(
            center.lat,
            center.lng,
            radiusKm,
        );
        where.user = {
            latitude: { gte: minLat, lte: maxLat },
            longitude: { gte: minLng, lte: maxLng },
        };
    }

    const [total, items] = await Promise.all([
        prisma.activity.count({ where }),
        prisma.activity.findMany({
            where,
            select: activitySelect,
            orderBy: { startsAt: 'asc' },
            skip: (page - 1) * pageSize,
            take: pageSize,
        }),
    ]);

    res.json({
        activities: items,
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
};

/**
 * GET /api/activities
 */
router.get('/', requireAuth, requireVerified, listHandler);

/**
 * GET /api/activities/feed
 * Alias of list for "discovery feed".
 */
router.get('/feed', requireAuth, requireVerified, listHandler);

/**
 * GET /api/activities/me/upcoming
 * Compact endpoint for the app:
 * - created: my upcoming (not canceled)
 * - joined: upcoming I have accepted (not canceled)
 */
router.get('/me/upcoming', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const me = req.user!.id;
    const now = new Date();

    const [created, joined] = await Promise.all([
        prisma.activity.findMany({
            where: {
                userId: me,
                canceledAt: null,
                ...buildUpcomingActivityWhere(now),
            },
            select: activitySelect,
            orderBy: { startsAt: 'asc' },
        }),
        prisma.activity.findMany({
            where: {
                acceptedByUserId: me,
                canceledAt: null,
                ...buildUpcomingActivityWhere(now),
            },
            select: activitySelect,
            orderBy: { startsAt: 'asc' },
        }),
    ]);

    const [createdWithDetails, joinedWithDetails] = await Promise.all([
        enrichActivities(sortActivitiesByActualStartsAt(created), 'Created', me),
        enrichActivities(sortActivitiesByActualStartsAt(joined), 'Joined', me),
    ]);

    res.json({ created: createdWithDetails, joined: joinedWithDetails });
});

/**
 * GET /api/activities/me/past
 * Compact endpoint for the app:
 * - created: my matched past sessions (not canceled)
 * - joined: past sessions I joined (not canceled)
 */
router.get('/me/past', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const me = req.user!.id;
    const now = new Date();

    const [created, joined] = await Promise.all([
        prisma.activity.findMany({
            where: {
                userId: me,
                acceptedByUserId: { not: null },
                canceledAt: null,
                ...buildPastActivityWhere(now),
            },
            select: activitySelect,
            orderBy: { startsAt: 'desc' },
        }),
        prisma.activity.findMany({
            where: {
                acceptedByUserId: me,
                canceledAt: null,
                ...buildPastActivityWhere(now),
            },
            select: activitySelect,
            orderBy: { startsAt: 'desc' },
        }),
    ]);

    const [createdWithDetails, joinedWithDetails] = await Promise.all([
        enrichActivities(
            sortActivitiesByActualStartsAt(created).reverse(),
            'Created',
            me,
        ),
        enrichActivities(
            sortActivitiesByActualStartsAt(joined).reverse(),
            'Joined',
            me,
        ),
    ]);

    res.json({ created: createdWithDetails, joined: joinedWithDetails });
});

/**
 * GET /api/activities/:id
 * Participant-safe activity detail for push/deep-link resolution.
 */
router.get('/:id', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const parsedParams = activityIdParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
        return res.status(400).json({
            error: 'Invalid activity id',
            details: parsedParams.error.flatten(),
        });
    }

    const me = req.user!.id;
    const activity = await prisma.activity.findUnique({
        where: { id: parsedParams.data.id },
        select: activitySelect,
    });

    if (!activity) {
        return res.status(404).json({ error: 'Activity not found' });
    }

    const role =
        activity.userId === me
            ? 'Created'
            : activity.acceptedByUserId === me
              ? 'Joined'
              : null;

    if (!role) {
        return res.status(403).json({ error: 'Not a participant of this activity' });
    }

    const [enriched] = await enrichActivities([activity], role, me);
    return res.json({ activity: enriched, role });
});

/**
 * POST /api/activities/:id/interest
 * Discovery-side opt-in:
 * - a user can express interest in someone else's open request
 * - owners later review that interest from their candidate queue
 */
router.post('/:id/interest', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const parsedParams = activityIdParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
        return res.status(400).json({
            error: 'Invalid activity id',
            details: parsedParams.error.flatten(),
        });
    }
    const parsedBody = expressInterestSchema.safeParse(req.body ?? {});
    if (!parsedBody.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsedBody.error.flatten(),
        });
    }

    const me = req.user!.id;
    const { id } = parsedParams.data;
    const message = parsedBody.data.message?.trim();
    const now = new Date();

    const [viewer, activity] = await Promise.all([
        prisma.user.findUnique({
            where: { id: me },
            select: {
                id: true,
                interests: true,
                discoveryRadiusKm: true,
                latitude: true,
                longitude: true,
            },
        }),
        prisma.activity.findUnique({
            where: { id },
            select: {
                id: true,
                userId: true,
                type: true,
                title: true,
                acceptedByUserId: true,
                canceledAt: true,
                startsAt: true,
                visibilityRadiusKm: true,
                user: {
                    select: {
                        latitude: true,
                        longitude: true,
                    },
                },
            },
        }),
    ]);

    if (!activity) {
        return res.status(404).json({ error: 'Activity not found' });
    }
    if (!viewer) {
        return res.status(404).json({ error: 'User not found' });
    }
    if (activity.userId === me) {
        return res.status(409).json({ error: 'You cannot express interest in your own request' });
    }
    if ((await hasSafetyBlockBetween(me, activity.userId)).isBlocked) {
        return res.status(403).json({
            error: 'You cannot interact with this request because one of you blocked the other',
        });
    }
    if (activity.acceptedByUserId) {
        return res.status(409).json({ error: 'This request is already matched' });
    }
    if (activity.canceledAt) {
        return res.status(409).json({ error: 'This request is no longer active' });
    }
    if (activity.startsAt < now) {
        return res.status(409).json({ error: 'This request is already in the past' });
    }

    const viewerPreferredTypes = normalizeActivityTypePreferences(
        viewer.interests,
    );
    if (!isActivityTypeAllowed(viewerPreferredTypes, activity.type)) {
        return res.status(409).json({
            error: 'This request is outside your discovery preferences',
        });
    }
    if (
        !hasMeaningfulLocation(viewer.latitude, viewer.longitude) ||
        !hasMeaningfulLocation(
            activity.user.latitude,
            activity.user.longitude,
        )
    ) {
        return res.status(409).json({
            error: 'Location is not ready for this request yet',
        });
    }

    const distanceKm = distanceKmBetween(
        viewer.latitude,
        viewer.longitude,
        activity.user.latitude,
        activity.user.longitude,
    );
    const maxAllowedDistanceKm = getMutualRadiusKm([
        viewer.discoveryRadiusKm,
        activity.visibilityRadiusKm,
    ]);
    if (distanceKm > maxAllowedDistanceKm) {
        return res.status(409).json({
            error: 'This request is outside the allowed discovery radius',
        });
    }

    const existing = await prisma.activityInterest.findUnique({
        where: {
            activityId_userId: {
                activityId: activity.id,
                userId: me,
            },
        },
        select: {
            id: true,
            createdAt: true,
            message: true,
            status: true,
            decidedAt: true,
        },
    });

    if (existing) {
        return res.json({
            interest: {
                id: existing.id,
                activityId: activity.id,
                userId: me,
                createdAt: existing.createdAt,
                message: existing.message,
                status: existing.status,
                decidedAt: existing.decidedAt,
                alreadyInterested: true,
            },
        });
    }

    const interest = await prisma.activityInterest.create({
        data: {
            activityId: activity.id,
            userId: me,
            ...(message ? { message } : {}),
        },
        select: {
            id: true,
            createdAt: true,
            message: true,
            status: true,
            decidedAt: true,
        },
    });

    void (async () => {
        try {
            const interestedUser = await prisma.user.findUnique({
                where: { id: me },
                select: { firstName: true },
            });

            await sendPushToUser(
                activity.userId,
                `${interestedUser?.firstName || 'Someone'} is interested in "${activity.title}"`,
                'New session interest',
                {
                    type: 'activity_interest',
                    target: 'candidates',
                    activityId: activity.id,
                },
            );
        } catch (err) {
            console.error('[ACTIVITY_INTEREST] notify failed:', err);
        }
    })();

    void safeTrackTelemetryEvent({
        eventType: TELEMETRY_EVENTS.activityInterestSent,
        userId: me,
        activityId: activity.id,
    });

    return res.status(201).json({
        interest: {
            id: interest.id,
            activityId: activity.id,
            userId: me,
            createdAt: interest.createdAt,
            message: interest.message,
            status: interest.status,
            decidedAt: interest.decidedAt,
            alreadyInterested: false,
        },
    });
});

/**
 * GET /api/activities/:id/candidates
 * Poster-side swipe deck:
 * - only for the owner of an open activity
 * - `mode=interested` is the real interested queue
 * - `mode=broader` is an optional wider pool of reciprocal nearby requests
 */
router.get('/:id/candidates', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const parsedParams = activityIdParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
        return res.status(400).json({
            error: 'Invalid activity id',
            details: parsedParams.error.flatten(),
        });
    }
    const parsedQuery = candidateQueueQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
        return res.status(400).json({
            error: 'Invalid candidate mode',
            details: parsedQuery.error.flatten(),
        });
    }

    const me = req.user!.id;
    const { id } = parsedParams.data;
    const { mode } = parsedQuery.data;
    const now = new Date();

    const activity = await prisma.activity.findUnique({
        where: { id },
        select: {
            id: true,
            userId: true,
            type: true,
            startsAt: true,
            visibilityRadiusKm: true,
            canceledAt: true,
            acceptedByUserId: true,
            user: {
                select: {
                    latitude: true,
                    longitude: true,
                    city: true,
                    country: true,
                },
            },
        },
    });

    if (!activity) {
        return res.status(404).json({ error: 'Activity not found' });
    }
    if (activity.userId !== me) {
        return res.status(403).json({ error: 'Only the poster can browse candidates' });
    }
    if (activity.canceledAt) {
        return res.status(409).json({ error: 'Activity canceled' });
    }
    if (activity.acceptedByUserId) {
        return res.status(409).json({ error: 'Partner already selected for this activity' });
    }
    if (activity.startsAt < now) {
        return res.status(409).json({ error: 'Activity already in the past' });
    }

    const ownerLat = activity.user.latitude;
    const ownerLng = activity.user.longitude;
    if (!hasMeaningfulLocation(ownerLat, ownerLng)) {
        return res.status(400).json({
            error: 'Set your location before browsing partner candidates',
        });
    }

    const ownerVisibilityRadiusKm = clampDiscoveryRadiusKm(
        activity.visibilityRadiusKm,
    );
    const { minLat, maxLat, minLng, maxLng } = latLngBounds(
        ownerLat,
        ownerLng,
        ownerVisibilityRadiusKm,
    );
    const excludedUserIds = await getExcludedUserIdsForSafety(me);

    const [incomingInterests, reciprocalUsers] = await Promise.all([
        (() => {
            const where: Prisma.ActivityInterestWhereInput = {
                activityId: id,
                status: 'PENDING',
            };
            if (excludedUserIds.length > 0) {
                where.userId = { notIn: excludedUserIds };
            }

            return prisma.activityInterest.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    createdAt: true,
                    message: true,
                    status: true,
                    user: {
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            dateOfBirth: true,
                            discoveryRadiusKm: true,
                            fitnessLevel: true,
                            interests: true,
                            bio: true,
                            profilePicture: true,
                            profilePictures: true,
                            city: true,
                            country: true,
                            latitude: true,
                            longitude: true,
                            Activity: {
                                where: {
                                    canceledAt: null,
                                    acceptedByUserId: null,
                                    startsAt: { gt: now },
                                },
                                select: {
                                    id: true,
                                    type: true,
                                    title: true,
                                    notes: true,
                                    startsAt: true,
                                    visibilityRadiusKm: true,
                                    isFlexibleSchedule: true,
                                    durationMin: true,
                                    maxParticipants: true,
                                    intensity: true,
                                },
                                orderBy: { startsAt: 'asc' },
                                take: 3,
                            },
                        },
                    },
                },
            });
        })(),
        prisma.user.findMany({
            where: {
                id: {
                    notIn: [me, ...excludedUserIds],
                },
                isVerified: true,
                latitude: { gte: minLat, lte: maxLat, not: 0 },
                longitude: { gte: minLng, lte: maxLng, not: 0 },
                Activity: {
                    some: {
                        canceledAt: null,
                        acceptedByUserId: null,
                        startsAt: { gt: now },
                    },
                },
                activityInterests: {
                    none: {
                        activityId: id,
                    },
                },
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                dateOfBirth: true,
                discoveryRadiusKm: true,
                fitnessLevel: true,
                interests: true,
                bio: true,
                profilePicture: true,
                profilePictures: true,
                city: true,
                country: true,
                latitude: true,
                longitude: true,
                Activity: {
                    where: {
                        canceledAt: null,
                        acceptedByUserId: null,
                        startsAt: { gt: now },
                    },
                    select: {
                        id: true,
                        type: true,
                        title: true,
                        notes: true,
                        startsAt: true,
                        visibilityRadiusKm: true,
                        isFlexibleSchedule: true,
                        durationMin: true,
                        maxParticipants: true,
                        intensity: true,
                    },
                    orderBy: { startsAt: 'asc' },
                    take: 3,
                },
            },
        }),
    ]);

    const incomingUserIds = new Set(incomingInterests.map((interest) => interest.user.id));
    const reciprocalCandidates = reciprocalUsers.filter(
        (candidate) => !incomingUserIds.has(candidate.id),
    );

    const trustMap = await getTrustSummaryMap([
        ...incomingInterests.map((interest) => interest.user.id),
        ...reciprocalCandidates.map((candidate) => candidate.id),
    ]);

    const normalizeCandidate = (
        candidate: {
            id: string;
            firstName: string;
            lastName: string;
            dateOfBirth: Date;
            discoveryRadiusKm: number;
            fitnessLevel: string;
            interests: Prisma.JsonValue;
            bio: string | null;
            profilePicture: string | null;
            profilePictures: string[];
            city: string | null;
            country: string | null;
            latitude: number;
            longitude: number;
            Activity: Array<{
                id: string;
                type: string;
                title: string;
                notes: string | null;
                startsAt: Date;
                visibilityRadiusKm: number;
                isFlexibleSchedule: boolean;
                durationMin: number;
                maxParticipants: number;
                intensity: string | null;
            }>;
        },
        options: {
            source: 'incoming_interest' | 'reciprocal_request';
            interestId?: string;
            interestMessage?: string | null;
            interestStatus?: ActivityInterestStatus;
            interestedAt?: Date;
        },
    ) => {
        const interests = normalizeActivityTypePreferences(candidate.interests);
        const distanceKm = Number(
            distanceKmBetween(
                ownerLat,
                ownerLng,
                candidate.latitude,
                candidate.longitude,
            ).toFixed(1),
        );
        if (
            options.source === 'incoming_interest' &&
            distanceKm > ownerVisibilityRadiusKm
        ) {
            return null;
        }

        if (
            options.source === 'reciprocal_request' &&
            !isActivityTypeAllowed(interests, activity.type)
        ) {
            return null;
        }

        const compatibleOpenRequests =
            options.source === 'reciprocal_request'
                ? candidate.Activity.filter(
                      (request) =>
                          distanceKm <=
                          getMutualRadiusKm([
                              ownerVisibilityRadiusKm,
                              candidate.discoveryRadiusKm,
                              request.visibilityRadiusKm,
                          ]),
                  )
                : candidate.Activity;
        const openRequests = compatibleOpenRequests;
        const featuredRequest =
            openRequests.find((request) => request.type === activity.type) ??
            openRequests[0] ??
            null;
        if (options.source === 'reciprocal_request' && !featuredRequest) {
            return null;
        }
        const requestTypeMatch = featuredRequest?.type === activity.type;
        const locationLabel =
            [candidate.city, candidate.country].filter(Boolean).join(', ') ||
            `${distanceKm} km away`;
        const trust =
            trustMap.get(candidate.id) ?? {
                averageRating: null,
                reviewCount: 0,
                completedSessions: 0,
            };
        const matchReason =
            options.source === 'incoming_interest'
                ? requestTypeMatch
                    ? `Interested in your request and also posted a live ${activity.type.toLowerCase()} session`
                    : 'Already interested in your request'
                : requestTypeMatch
                    ? `Also posted a live ${activity.type.toLowerCase()} request nearby`
                    : `Has ${openRequests.length} live partner request${openRequests.length === 1 ? '' : 's'} right now`;

        return {
            id: candidate.id,
            firstName: candidate.firstName,
            lastName: candidate.lastName,
            age: getAge(candidate.dateOfBirth),
            fitnessLevel: candidate.fitnessLevel,
            interests,
            bio: candidate.bio,
            profilePicture: candidate.profilePicture,
            profilePictures: candidate.profilePictures,
            city: candidate.city,
            country: candidate.country,
            trust,
            distanceKm,
            locationLabel,
            matchReason,
            source: options.source,
            interestId: options.interestId,
            interestMessage: options.interestMessage,
            interestStatus: options.interestStatus,
            interestedAt: options.interestedAt?.toISOString(),
            activeRequestCount: openRequests.length,
            activeRequest: featuredRequest
                ? {
                      id: featuredRequest.id,
                      type: featuredRequest.type,
                      title: featuredRequest.title,
                      notes: featuredRequest.notes,
                      startsAt: featuredRequest.startsAt,
                      visibilityRadiusKm: featuredRequest.visibilityRadiusKm,
                      isFlexibleSchedule: featuredRequest.isFlexibleSchedule,
                      durationMin: featuredRequest.durationMin,
                      maxParticipants: featuredRequest.maxParticipants,
                      intensity: featuredRequest.intensity,
                  }
                : null,
        };
    };

    const interestedCandidates = incomingInterests
        .map((interest) =>
            normalizeCandidate(interest.user, {
                source: 'incoming_interest',
                interestId: interest.id,
                interestMessage: interest.message,
                interestStatus: interest.status,
                interestedAt: interest.createdAt,
            }),
        )
        .filter(
            (
                candidate,
            ): candidate is NonNullable<typeof candidate> => candidate !== null,
        );

    const broaderCandidates = reciprocalCandidates
        .map((candidate) =>
            normalizeCandidate(candidate, {
                source: 'reciprocal_request',
            }),
        )
        .filter(
            (
                candidate,
            ): candidate is NonNullable<typeof candidate> => candidate !== null,
        );

    const compareInterestedCandidates = (
        a: (typeof interestedCandidates)[number],
        b: (typeof interestedCandidates)[number],
    ) => {
        const aExactRequestMatch = a.activeRequest?.type === activity.type ? 1 : 0;
        const bExactRequestMatch = b.activeRequest?.type === activity.type ? 1 : 0;
        if (aExactRequestMatch !== bExactRequestMatch) {
            return bExactRequestMatch - aExactRequestMatch;
        }

        const aRating = a.trust.averageRating ?? 0;
        const bRating = b.trust.averageRating ?? 0;
        if (aRating !== bRating) {
            return bRating - aRating;
        }

        if (a.trust.completedSessions !== b.trust.completedSessions) {
            return b.trust.completedSessions - a.trust.completedSessions;
        }

        if (a.trust.reviewCount !== b.trust.reviewCount) {
            return b.trust.reviewCount - a.trust.reviewCount;
        }

        if (a.distanceKm !== b.distanceKm) {
            return a.distanceKm - b.distanceKm;
        }

        if (a.interestedAt && b.interestedAt && a.interestedAt !== b.interestedAt) {
            return b.interestedAt.localeCompare(a.interestedAt);
        }

        return a.firstName.localeCompare(b.firstName);
    };

    const compareBroaderCandidates = (
        a: (typeof broaderCandidates)[number],
        b: (typeof broaderCandidates)[number],
    ) => {
        const aExactRequestMatch = a.activeRequest?.type === activity.type ? 1 : 0;
        const bExactRequestMatch = b.activeRequest?.type === activity.type ? 1 : 0;
        if (aExactRequestMatch !== bExactRequestMatch) {
            return bExactRequestMatch - aExactRequestMatch;
        }

        const aRating = a.trust.averageRating ?? 0;
        const bRating = b.trust.averageRating ?? 0;
        if (aRating !== bRating) {
            return bRating - aRating;
        }

        if (a.trust.completedSessions !== b.trust.completedSessions) {
            return b.trust.completedSessions - a.trust.completedSessions;
        }

        if (a.distanceKm !== b.distanceKm) {
            return a.distanceKm - b.distanceKm;
        }

        return a.firstName.localeCompare(b.firstName);
    };

    const normalized = mode === 'interested'
        ? [...interestedCandidates].sort(compareInterestedCandidates)
        : [...broaderCandidates].sort(compareBroaderCandidates);

    return res.json({
        candidates: normalized,
        queue: {
            mode,
            interestedCount: interestedCandidates.length,
            broaderCount: broaderCandidates.length,
        },
    });
});

/**
 * POST /api/activities
 */
router.post('/', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const parse = createActivitySchema.safeParse(req.body);
    if (!parse.success) {
        return res
            .status(400)
            .json({ error: 'Validation failed', details: parse.error.flatten() });
    }

    const body = parse.data;
    const userId = req.user!.id;

    const data: Prisma.ActivityCreateInput = {
        user: { connect: { id: userId } },
        type: body.type,
        title: body.title,
        startsAt: body.startsAt,
        durationMin: body.durationMin,
        maxParticipants: body.maxParticipants ?? 1,
        visibilityRadiusKm: clampDiscoveryRadiusKm(body.visibilityRadiusKm),
    };

    if (body.notes !== undefined) data.notes = body.notes;
    if (body.isFlexibleSchedule !== undefined) {
        data.isFlexibleSchedule = body.isFlexibleSchedule;
    }
    if (body.intensity !== undefined) data.intensity = body.intensity;

    const activity = await prisma.activity.create({
        data,
        select: activitySelect,
    });

    void safeTrackTelemetryEvent({
        eventType: TELEMETRY_EVENTS.activityCreated,
        userId,
        activityId: activity.id,
        metadata: {
            type: activity.type,
            flexible: activity.isFlexibleSchedule,
        },
    });

    return res.status(201).json({ activity });
});

/**
 * PATCH /api/activities/:id
 */
router.patch('/:id', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const { id } = req.params;
    if (!id) return res.status(400).json({ error: 'Missing id' });

    const parse = updateActivitySchema.safeParse(req.body);
    if (!parse.success) {
        return res
            .status(400)
            .json({ error: 'Validation failed', details: parse.error.flatten() });
    }

    const exists = await prisma.activity.findUnique({
        where: { id },
        select: { userId: true, acceptedByUserId: true },
    });
    if (!exists) return res.status(404).json({ error: 'Not found' });
    if (exists.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Forbidden' });
    }
    if (exists.acceptedByUserId) {
        return res
            .status(409)
            .json({ error: 'Already accepted; cannot update' });
    }

    const b = parse.data;
    const data: Prisma.ActivityUpdateInput = {};
    if (b.type !== undefined) data.type = b.type;
    if (b.title !== undefined) data.title = b.title;
    if (b.startsAt !== undefined) data.startsAt = b.startsAt;
    if (b.visibilityRadiusKm !== undefined) {
        data.visibilityRadiusKm = clampDiscoveryRadiusKm(b.visibilityRadiusKm);
    }
    if (b.isFlexibleSchedule !== undefined) {
        data.isFlexibleSchedule = b.isFlexibleSchedule;
    }
    if (b.durationMin !== undefined) data.durationMin = b.durationMin;
    if (b.maxParticipants !== undefined) data.maxParticipants = b.maxParticipants;
    if (b.notes !== undefined) data.notes = b.notes;
    if (b.intensity !== undefined) data.intensity = b.intensity;

    const activity = await prisma.activity.update({
        where: { id },
        data,
        select: activitySelect,
    });

    res.json({ activity });
});

/**
 * PATCH /api/activities/:id/plan
 * Update the confirmed meetup details for a matched activity.
 */
router.patch('/:id/plan', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const parsedParams = activityIdParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
        return res.status(400).json({
            error: 'Invalid activity id',
            details: parsedParams.error.flatten(),
        });
    }

    const parsedBody = updateActivityPlanSchema.safeParse(req.body);
    if (!parsedBody.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsedBody.error.flatten(),
        });
    }

    const me = req.user!.id;
    const { id } = parsedParams.data;
    const activity = await findPlanEligibleActivity(id);

    if (!activity) {
        return res.status(404).json({ error: 'Activity not found' });
    }
    if (!activity.acceptedByUserId) {
        return res.status(409).json({ error: 'This session is not matched yet' });
    }
    if (activity.canceledAt) {
        return res.status(409).json({ error: 'Activity canceled' });
    }
    if (getActualStartsAt(activity) < new Date()) {
        return res.status(409).json({ error: 'Activity already in the past' });
    }
    if (me !== activity.userId && me !== activity.acceptedByUserId) {
        return res.status(403).json({ error: 'Only participants can confirm session details' });
    }

    const { confirmedStartsAt, meetingPoint, meetingNotes } = parsedBody.data;
    if (confirmedStartsAt < new Date()) {
        return res.status(400).json({
            error: 'Confirmed meetup time must be in the future',
        });
    }

    const updated = await prisma.activity.update({
        where: { id },
        data: {
            confirmedStartsAt,
            meetingPoint: meetingPoint ? meetingPoint : null,
            meetingNotes: meetingNotes ? meetingNotes : null,
        },
        select: activitySelect,
    });

    const otherUserId =
        me === activity.userId ? activity.acceptedByUserId : activity.userId;

    void (async () => {
        try {
            await sendPushToUser(
                otherUserId,
                `Updated details for "${activity.title}"`,
                'Session plan confirmed',
                {
                    type: 'session_plan_confirmed',
                    target: 'chat',
                    activityId: updated.id,
                },
            );
        } catch (err) {
            console.error('[ACTIVITY_PLAN] notify failed:', err);
        }
    })();

    void safeTrackTelemetryEvent({
        eventType: TELEMETRY_EVENTS.sessionPlanConfirmed,
        userId: me,
        activityId: updated.id,
        metadata: {
            hasMeetingPoint: Boolean(updated.meetingPoint),
            hasMeetingNotes: Boolean(updated.meetingNotes),
            flexible: Boolean(updated.isFlexibleSchedule),
        },
    });

    res.json({ activity: updated });
});

/**
 * PATCH /api/activities/:id/check-in
 * Update a lightweight day-of coordination status for a confirmed meetup.
 */
router.patch('/:id/check-in', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const parsedParams = activityIdParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
        return res.status(400).json({
            error: 'Invalid activity id',
            details: parsedParams.error.flatten(),
        });
    }

    const parsedBody = updateActivityCheckInSchema.safeParse(req.body);
    if (!parsedBody.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsedBody.error.flatten(),
        });
    }

    const me = req.user!.id;
    const { id } = parsedParams.data;
    const activity = await findPlanEligibleActivity(id);

    if (!activity) {
        return res.status(404).json({ error: 'Activity not found' });
    }
    if (!activity.acceptedByUserId) {
        return res.status(409).json({ error: 'This session is not matched yet' });
    }
    if (activity.canceledAt) {
        return res.status(409).json({ error: 'Activity canceled' });
    }
    if (!activity.confirmedStartsAt) {
        return res.status(409).json({
            error: 'Confirm the meetup plan before using day-of check-ins',
        });
    }
    if (me !== activity.userId && me !== activity.acceptedByUserId) {
        return res.status(403).json({ error: 'Only participants can update day-of check-ins' });
    }
    if (!canCheckInToSession(activity)) {
        return res.status(409).json({
            error: 'Day-of check-ins open shortly before the confirmed meetup time',
        });
    }

    const status = parsedBody.data.status as SessionCheckInStatus;
    const checkedInAt = new Date();
    const data: Prisma.ActivityUpdateInput =
        me === activity.userId
            ? {
                creatorCheckInStatus: status,
                creatorCheckInAt: checkedInAt,
            }
            : {
                acceptedCheckInStatus: status,
                acceptedCheckInAt: checkedInAt,
            };

    const updated = await prisma.activity.update({
        where: { id },
        data,
        select: activitySelect,
    });

    const otherUserId =
        me === activity.userId ? activity.acceptedByUserId : activity.userId;
    const statusMessage =
        status === 'RUNNING_LATE'
            ? 'is running late'
            : status === 'ARRIVED'
                ? 'arrived at the meetup'
                : 'is on the way';

    void (async () => {
        try {
            await sendPushToUser(
                otherUserId,
                `Your partner ${statusMessage} for "${activity.title}"`,
                'Session check-in updated',
                {
                    type: 'session_check_in_updated',
                    target: 'chat',
                    activityId: updated.id,
                },
            );
        } catch (err) {
            console.error('[ACTIVITY_CHECK_IN] notify failed:', err);
        }
    })();

    void safeTrackTelemetryEvent({
        eventType: TELEMETRY_EVENTS.sessionCheckInUpdated,
        userId: me,
        activityId: updated.id,
        metadata: {
            status,
        },
    });

    res.json({ activity: updated });
});

/**
 * PATCH /api/activities/:id/outcome
 * Update what happened after a matched session took place.
 */
router.patch('/:id/outcome', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const parsedParams = activityIdParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
        return res.status(400).json({
            error: 'Invalid activity id',
            details: parsedParams.error.flatten(),
        });
    }

    const parsedBody = updateActivityOutcomeSchema.safeParse(req.body);
    if (!parsedBody.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsedBody.error.flatten(),
        });
    }

    const me = req.user!.id;
    const { id } = parsedParams.data;
    const activity = await findPlanEligibleActivity(id);

    if (!activity) {
        return res.status(404).json({ error: 'Activity not found' });
    }
    if (!activity.acceptedByUserId) {
        return res.status(409).json({ error: 'This session is not matched yet' });
    }
    if (activity.canceledAt) {
        return res.status(409).json({ error: 'Activity canceled before it happened' });
    }
    if (me !== activity.userId && me !== activity.acceptedByUserId) {
        return res.status(403).json({ error: 'Only participants can confirm the session outcome' });
    }
    if (getActualStartsAt(activity) >= new Date()) {
        return res.status(409).json({
            error: 'You can only confirm the outcome after the meetup time has passed',
        });
    }

    const outcome = parsedBody.data.outcome as SessionOutcome;
    const data: Prisma.ActivityUpdateInput =
        me === activity.userId
            ? { creatorOutcome: outcome }
            : { acceptedOutcome: outcome };

    const updated = await prisma.activity.update({
        where: { id },
        data,
        select: activitySelect,
    });

    const otherUserId =
        me === activity.userId ? activity.acceptedByUserId : activity.userId;
    const outcomeVerb =
        outcome === 'COMPLETED'
            ? 'marked the session as completed'
            : outcome === 'NO_SHOW'
                ? 'reported a no-show'
                : 'marked the session as canceled';

    void (async () => {
        try {
            await sendPushToUser(
                otherUserId,
                `Session outcome updated for "${activity.title}"`,
                `${outcomeVerb.charAt(0).toUpperCase()}${outcomeVerb.slice(1)}`,
                {
                    type: 'session_outcome_updated',
                    target: 'activity',
                    activityId: updated.id,
                },
            );
        } catch (err) {
            console.error('[ACTIVITY_OUTCOME] notify failed:', err);
        }
    })();

    res.json({ activity: updated });
});

/**
 * POST /api/activities/:id/cancel
 */
router.post('/:id/cancel', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const { id } = req.params;
    if (!id) return res.status(400).json({ error: 'Missing id' });

    const act = await prisma.activity.findUnique({
        where: { id },
        select: { userId: true, canceledAt: true },
    });
    if (!act) return res.status(404).json({ error: 'Not found' });
    if (act.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Forbidden' });
    }
    if (act.canceledAt) {
        return res.status(409).json({ error: 'Already canceled' });
    }

    await prisma.activity.update({
        where: { id },
        data: { canceledAt: new Date() },
    });

    // Notify joiner if there was one
    void (async () => {
        try {
            const actFull = await prisma.activity.findUnique({
                where: { id },
                select: { title: true, acceptedByUserId: true },
            });
            if (!actFull?.acceptedByUserId) return;

            const joiner = await prisma.user.findUnique({
                where: { id: actFull.acceptedByUserId },
                select: { email: true, firstName: true },
            });

            if (joiner?.email) {
                const jName = joiner.firstName?.trim();
                await sendActivityCanceledEmail({
                    joinerEmail: joiner.email,
                    ...(jName ? { joinerName: jName } : {}),
                    activityTitle: actFull.title,
                });
            }

            await sendPushToUser(
                actFull.acceptedByUserId,
                `The activity "${actFull.title}" was canceled.`,
                'Activity canceled',
                {
                    type: 'session_canceled',
                    target: 'matches',
                    activityId: id,
                },
            );
        } catch (err) {
            console.error('[ACTIVITY_CANCEL] notify failed:', err);
        }
    })();

    res.status(204).end();
});

/**
 * POST /api/activities/:id/accept
 * Legacy route kept only to return a safe product-level error.
 * Matching now always goes through interest -> creator review -> select candidate.
 */
router.post('/:id/accept', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    return res.status(409).json({
        error: 'Direct joining is disabled. Send interest and let the poster choose.',
    });
});

/**
 * POST /api/activities/:id/candidates/:userId/decline
 * Host-side decision for an incoming interest.
 */
router.post('/:id/candidates/:userId/decline', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const parsedParams = candidateUserParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
        return res.status(400).json({
            error: 'Invalid candidate decision parameters',
            details: parsedParams.error.flatten(),
        });
    }

    const me = req.user!.id;
    const { id, userId } = parsedParams.data;

    const activity = await prisma.activity.findUnique({
        where: { id },
        select: {
            id: true,
            userId: true,
            acceptedByUserId: true,
            canceledAt: true,
            startsAt: true,
            title: true,
        },
    });

    if (!activity) return res.status(404).json({ error: 'Activity not found' });
    if (activity.userId !== me) {
        return res.status(403).json({ error: 'Only the poster can decline interest' });
    }
    if (activity.acceptedByUserId) {
        return res.status(409).json({ error: 'Partner already selected' });
    }
    if (activity.canceledAt) {
        return res.status(409).json({ error: 'Activity canceled' });
    }
    if (activity.startsAt < new Date()) {
        return res.status(409).json({ error: 'Activity already in the past' });
    }

    const result = await prisma.activityInterest.updateMany({
        where: {
            activityId: id,
            userId,
            status: 'PENDING',
        },
        data: {
            status: 'DECLINED',
            decidedAt: new Date(),
            decidedByUserId: me,
        },
    });

    if (result.count === 0) {
        return res.status(404).json({ error: 'Pending interest not found' });
    }

    void (async () => {
        try {
            await sendPushToUser(
                userId,
                `Your interest for "${activity.title}" was declined this time.`,
                'Session interest update',
                {
                    type: 'activity_interest_declined',
                    target: 'matches',
                    activityId: id,
                },
            );
        } catch (err) {
            console.error('[ACTIVITY_DECLINE_CANDIDATE] notify failed:', err);
        }
    })();

    return res.json({ ok: true });
});

/**
 * POST /api/activities/:id/select-candidate
 * Poster-side choice flow:
 * - creator chooses someone from the incoming interest queue or reciprocal request pool
 * - chosen user becomes the paired user on the activity
 * - if a reciprocal live request was part of the match, it is consumed too
 */
router.post('/:id/select-candidate', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const parsedParams = activityIdParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
        return res.status(400).json({
            error: 'Invalid activity id',
            details: parsedParams.error.flatten(),
        });
    }

    const parsedBody = selectCandidateSchema.safeParse(req.body);
    if (!parsedBody.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsedBody.error.flatten(),
        });
    }

    const me = req.user!.id;
    const { id } = parsedParams.data;
    const { userId, candidateActivityId } = parsedBody.data;
    const now = new Date();

    const act = await prisma.activity.findUnique({
        where: { id },
        select: {
            id: true,
            userId: true,
            acceptedByUserId: true,
            canceledAt: true,
            startsAt: true,
            visibilityRadiusKm: true,
            title: true,
            user: {
                select: {
                    latitude: true,
                    longitude: true,
                },
            },
        },
    });

    if (!act) return res.status(404).json({ error: 'Activity not found' });
    if (act.userId !== me) {
        return res.status(403).json({ error: 'Only the poster can select a candidate' });
    }
    if (act.acceptedByUserId) {
        return res.status(409).json({ error: 'Partner already selected' });
    }
    if (act.canceledAt) {
        return res.status(409).json({ error: 'Activity canceled' });
    }
    if (act.startsAt < now) {
        return res.status(409).json({ error: 'Activity already in the past' });
    }
    if (userId === me) {
        return res.status(409).json({ error: 'You cannot select yourself' });
    }
    if ((await hasSafetyBlockBetween(me, userId)).isBlocked) {
        return res.status(403).json({
            error: 'You cannot select this person because one of you blocked the other',
        });
    }

    const ownerLat = act.user.latitude;
    const ownerLng = act.user.longitude;
    if (!hasMeaningfulLocation(ownerLat, ownerLng)) {
        return res.status(400).json({
            error: 'Set your location before selecting a partner',
        });
    }

    const candidate = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            email: true,
            firstName: true,
            isVerified: true,
            discoveryRadiusKm: true,
            latitude: true,
            longitude: true,
            Activity: {
                where: {
                    ...(candidateActivityId ? { id: candidateActivityId } : {}),
                    canceledAt: null,
                    acceptedByUserId: null,
                    startsAt: { gt: now },
                },
                select: {
                    id: true,
                    type: true,
                    title: true,
                    startsAt: true,
                    visibilityRadiusKm: true,
                },
                take: 1,
            },
            activityInterests: {
                where: {
                    activityId: id,
                    status: 'PENDING',
                },
                select: {
                    id: true,
                    createdAt: true,
                    message: true,
                    status: true,
                },
                take: 1,
            },
        },
    });

    if (!candidate) {
        return res.status(404).json({ error: 'Candidate not found' });
    }
    if (!candidate.isVerified) {
        return res.status(409).json({ error: 'Candidate must verify their email first' });
    }
    if (!hasMeaningfulLocation(candidate.latitude, candidate.longitude)) {
        return res.status(409).json({ error: 'Candidate location is not ready yet' });
    }

    const interestRecord = candidate.activityInterests[0] ?? null;
    const liveRequest = candidate.Activity[0];
    if (!interestRecord && candidateActivityId && !liveRequest) {
        return res.status(409).json({
            error: 'Candidate no longer has that live partner request',
        });
    }
    if (!interestRecord && !candidateActivityId) {
        return res.status(409).json({
            error: 'Candidate must either express interest or have a live reciprocal request',
        });
    }

    const distanceKm = distanceKmBetween(
        ownerLat,
        ownerLng,
        candidate.latitude,
        candidate.longitude,
    );
    const maxAllowedDistanceKm = interestRecord
        ? clampDiscoveryRadiusKm(act.visibilityRadiusKm)
        : liveRequest
            ? getMutualRadiusKm([
                  act.visibilityRadiusKm,
                  candidate.discoveryRadiusKm,
                  liveRequest.visibilityRadiusKm,
              ])
            : clampDiscoveryRadiusKm(act.visibilityRadiusKm);
    if (distanceKm > maxAllowedDistanceKm) {
        return res.status(409).json({
            error: 'Candidate is outside the nearby partner range for this post',
        });
    }

    const updated = await prisma.$transaction(async (tx) => {
        const selected = await tx.activity.update({
            where: { id },
            data: { acceptedByUserId: candidate.id },
            select: activitySelect,
        });

        await tx.activityInterest.updateMany({
            where: {
                activityId: id,
                userId: candidate.id,
                status: 'PENDING',
            },
            data: {
                status: 'ACCEPTED',
                decidedAt: new Date(),
                decidedByUserId: me,
            },
        });

        await tx.activityInterest.updateMany({
            where: {
                activityId: id,
                userId: { not: candidate.id },
                status: 'PENDING',
            },
            data: {
                status: 'DECLINED',
                decidedAt: new Date(),
                decidedByUserId: me,
            },
        });

        if (liveRequest) {
            await tx.activity.update({
                where: { id: liveRequest.id },
                data: { canceledAt: new Date() },
            });
        }

        return selected;
    });

    void (async () => {
        try {
            const owner = await prisma.user.findUnique({
                where: { id: me },
                select: { firstName: true },
            });

            await sendPushToUser(
                candidate.id,
                `${owner?.firstName || 'Someone'} matched with you for "${updated.title}"`,
                'Session accepted',
                {
                    type: 'session_accepted',
                    target: 'chat',
                    activityId: updated.id,
                },
            );

            await sendPushToUser(
                me,
                `You matched with ${candidate.firstName} for "${updated.title}"`,
                'Partner selected',
                {
                    type: 'session_partner_selected',
                    target: 'chat',
                    activityId: updated.id,
                },
            );
        } catch (err) {
            console.error('[ACTIVITY_SELECT_CANDIDATE] notify failed:', err);
        }
    })();

    void safeTrackTelemetryEvent({
        eventType: TELEMETRY_EVENTS.candidateSelected,
        userId: me,
        activityId: updated.id,
        metadata: {
            candidateUserId: candidate.id,
            source: interestRecord ? 'incoming_interest' : 'reciprocal_request',
            consumedRequest: Boolean(liveRequest),
        },
    });

    return res.json({ activity: updated });
});

/**
 * POST /api/activities/:id/unaccept
 */
router.post('/:id/unaccept', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const { id } = req.params;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    const me = req.user!.id;

    const act = await prisma.activity.findUnique({
        where: { id },
        select: { acceptedByUserId: true, startsAt: true, canceledAt: true },
    });

    if (!act) return res.status(404).json({ error: 'Not found' });
    if (!act.acceptedByUserId) {
        return res.status(409).json({ error: 'Not accepted yet' });
    }
    if (act.acceptedByUserId !== me) {
        return res
            .status(403)
            .json({ error: 'Only the acceptor can unaccept' });
    }
    if (act.canceledAt) {
        return res.status(409).json({ error: 'Activity canceled' });
    }
    if (act.startsAt < new Date()) {
        return res
            .status(409)
            .json({ error: 'Activity already in the past' });
    }

    const updated = await prisma.activity.update({
        where: { id },
        data: { acceptedByUserId: null },
        select: activitySelect,
    });

    res.json({ activity: updated });
});

/**
 * DELETE /api/activities/:id
 */
router.delete('/:id', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const { id } = req.params;
    if (!id) return res.status(400).json({ error: 'Missing id' });

    const act = await prisma.activity.findUnique({
        where: { id },
        select: { userId: true, acceptedByUserId: true },
    });
    if (!act) return res.status(404).json({ error: 'Not found' });
    if (act.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Forbidden' });
    }
    if (act.acceptedByUserId) {
        return res
            .status(409)
            .json({ error: 'Already accepted; cannot delete' });
    }

    await prisma.activity.delete({ where: { id } });
    res.status(204).end();
});

export default router;
