import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { requireAdminKey } from '../middleware/admin.js';
import { TELEMETRY_EVENTS } from '../services/telemetry.js';

const router = Router();

const listReportsQuerySchema = z.object({
    status: z.enum(['OPEN', 'REVIEWED', 'CLOSED']).optional(),
    reason: z
        .enum([
            'INAPPROPRIATE_FLIRTING_OR_SEXUAL_MESSAGE',
            'SPAM',
            'HARASSMENT',
            'FAKE_PROFILE',
            'NO_SHOW',
            'UNSAFE_BEHAVIOR',
            'OTHER',
        ])
        .optional(),
    q: z.string().trim().max(200).optional(),
    limit: z.coerce.number().min(1).max(100).default(30),
});

const reportIdParamsSchema = z.object({
    id: z.string().min(1),
});

const updateReportSchema = z.object({
    status: z.enum(['OPEN', 'REVIEWED', 'CLOSED']),
});

const reportSelect = {
    id: true,
    reason: true,
    status: true,
    details: true,
    createdAt: true,
    updatedAt: true,
    activityId: true,
    reporter: {
        select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            isVerified: true,
            city: true,
            country: true,
            profilePicture: true,
        },
    },
    targetUser: {
        select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            isVerified: true,
            city: true,
            country: true,
            profilePicture: true,
            createdAt: true,
        },
    },
    activity: {
        select: {
            id: true,
            title: true,
            type: true,
            startsAt: true,
            confirmedStartsAt: true,
            canceledAt: true,
            userId: true,
            acceptedByUserId: true,
        },
    },
} as const;

router.use(requireAdminKey);

router.get('/ops-summary', async (_req, res) => {
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const countTelemetry = async (eventType: string, since: Date) =>
        prisma.telemetryEvent.count({
            where: {
                eventType,
                createdAt: { gte: since },
            },
        });

    const [newUsers7d, activitiesCreated7d, interestsSent7d, matchesCreated7d, messagesSent24h, reviewsSubmitted7d, onboardingCompleted7d, photoUploads7d, openReports, backendErrors24h, recentErrors] =
        await Promise.all([
            prisma.user.count({
                where: { createdAt: { gte: weekAgo } },
            }),
            prisma.activity.count({
                where: { createdAt: { gte: weekAgo } },
            }),
            prisma.activityInterest.count({
                where: { createdAt: { gte: weekAgo } },
            }),
            countTelemetry(TELEMETRY_EVENTS.candidateSelected, weekAgo),
            prisma.message.count({
                where: { createdAt: { gte: dayAgo } },
            }),
            prisma.review.count({
                where: { createdAt: { gte: weekAgo } },
            }),
            countTelemetry(TELEMETRY_EVENTS.onboardingCompleted, weekAgo),
            countTelemetry(TELEMETRY_EVENTS.profilePhotoUploaded, weekAgo),
            prisma.userReport.count({
                where: { status: 'OPEN' },
            }),
            prisma.telemetryEvent.count({
                where: {
                    eventType: {
                        in: [
                            TELEMETRY_EVENTS.serverError,
                            TELEMETRY_EVENTS.requestPayloadTooLarge,
                            TELEMETRY_EVENTS.profilePhotoUploadFailed,
                        ],
                    },
                    createdAt: { gte: dayAgo },
                },
            }),
            prisma.telemetryEvent.findMany({
                where: {
                    eventType: {
                        in: [
                            TELEMETRY_EVENTS.serverError,
                            TELEMETRY_EVENTS.requestPayloadTooLarge,
                            TELEMETRY_EVENTS.profilePhotoUploadFailed,
                        ],
                    },
                },
                orderBy: { createdAt: 'desc' },
                take: 6,
                select: {
                    id: true,
                    eventType: true,
                    createdAt: true,
                    metadata: true,
                },
            }),
        ]);

    res.json({
        metrics: {
            newUsers7d,
            activitiesCreated7d,
            interestsSent7d,
            matchesCreated7d,
            messagesSent24h,
            reviewsSubmitted7d,
            onboardingCompleted7d,
            photoUploads7d,
            openReports,
            backendErrors24h,
        },
        recentErrors,
    });
});

router.get('/reports', async (req, res) => {
    const parsed = listReportsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Invalid query',
            details: parsed.error.flatten(),
        });
    }

    const { status, reason, q, limit } = parsed.data;
    const trimmedQuery = q?.trim();

    const where =
        status || reason || trimmedQuery
            ? {
                  ...(status ? { status } : {}),
                  ...(reason ? { reason } : {}),
                  ...(trimmedQuery
                      ? {
                            OR: [
                                { details: { contains: trimmedQuery, mode: 'insensitive' as const } },
                                {
                                    reporter: {
                                        OR: [
                                            {
                                                email: {
                                                    contains: trimmedQuery,
                                                    mode: 'insensitive' as const,
                                                },
                                            },
                                            {
                                                firstName: {
                                                    contains: trimmedQuery,
                                                    mode: 'insensitive' as const,
                                                },
                                            },
                                            {
                                                lastName: {
                                                    contains: trimmedQuery,
                                                    mode: 'insensitive' as const,
                                                },
                                            },
                                        ],
                                    },
                                },
                                {
                                    targetUser: {
                                        OR: [
                                            {
                                                email: {
                                                    contains: trimmedQuery,
                                                    mode: 'insensitive' as const,
                                                },
                                            },
                                            {
                                                firstName: {
                                                    contains: trimmedQuery,
                                                    mode: 'insensitive' as const,
                                                },
                                            },
                                            {
                                                lastName: {
                                                    contains: trimmedQuery,
                                                    mode: 'insensitive' as const,
                                                },
                                            },
                                        ],
                                    },
                                },
                                {
                                    activity: {
                                        title: {
                                            contains: trimmedQuery,
                                            mode: 'insensitive' as const,
                                        },
                                    },
                                },
                            ],
                        }
                      : {}),
              }
            : {};

    const [reports, groupedCounts, total] = await Promise.all([
        prisma.userReport.findMany({
            where,
            orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
            take: limit,
            select: reportSelect,
        }),
        prisma.userReport.groupBy({
            by: ['status'],
            _count: { _all: true },
        }),
        prisma.userReport.count({ where }),
    ]);

    const summary = {
        total,
        open: 0,
        reviewed: 0,
        closed: 0,
    };

    for (const row of groupedCounts) {
        const count = row._count._all;
        if (row.status === 'OPEN') summary.open = count;
        if (row.status === 'REVIEWED') summary.reviewed = count;
        if (row.status === 'CLOSED') summary.closed = count;
    }

    res.json({ summary, reports });
});

router.get('/reports/:id', async (req, res) => {
    const parsed = reportIdParamsSchema.safeParse(req.params);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Invalid report id',
            details: parsed.error.flatten(),
        });
    }

    const report = await prisma.userReport.findUnique({
        where: { id: parsed.data.id },
        select: reportSelect,
    });

    if (!report) {
        return res.status(404).json({ error: 'Report not found' });
    }

    const [otherReportsAboutTarget, recentBlocks] = await Promise.all([
        prisma.userReport.findMany({
            where: {
                targetUserId: report.targetUser.id,
                NOT: { id: report.id },
            },
            orderBy: { createdAt: 'desc' },
            take: 5,
            select: {
                id: true,
                reason: true,
                status: true,
                createdAt: true,
                reporter: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                    },
                },
            },
        }),
        prisma.userBlock.findMany({
            where: {
                OR: [
                    {
                        blockerId: report.reporter.id,
                        blockedUserId: report.targetUser.id,
                    },
                    {
                        blockerId: report.targetUser.id,
                        blockedUserId: report.reporter.id,
                    },
                ],
            },
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                blockerId: true,
                blockedUserId: true,
                createdAt: true,
            },
        }),
    ]);

    res.json({
        report,
        context: {
            otherReportsAboutTarget,
            recentBlocks,
        },
    });
});

router.patch('/reports/:id', async (req, res) => {
    const parsedParams = reportIdParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
        return res.status(400).json({
            error: 'Invalid report id',
            details: parsedParams.error.flatten(),
        });
    }

    const parsedBody = updateReportSchema.safeParse(req.body);
    if (!parsedBody.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsedBody.error.flatten(),
        });
    }

    const updated = await prisma.userReport.update({
        where: { id: parsedParams.data.id },
        data: {
            status: parsedBody.data.status,
        },
        select: reportSelect,
    }).catch(() => null);

    if (!updated) {
        return res.status(404).json({ error: 'Report not found' });
    }

    res.json({ report: updated });
});

export default router;
