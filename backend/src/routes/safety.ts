import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { getSafetyStatus } from '../services/safety.js';
import {
    safeTrackTelemetryEvent,
    TELEMETRY_EVENTS,
} from '../services/telemetry.js';

const router = Router();

const safetyStatusParamsSchema = z.object({
    userId: z.string().uuid(),
});

const blockUserSchema = z.object({
    userId: z.string().uuid(),
});

const reportUserSchema = z.object({
    targetUserId: z.string().uuid(),
    activityId: z.string().uuid().optional(),
    reason: z.enum([
        'INAPPROPRIATE_FLIRTING_OR_SEXUAL_MESSAGE',
        'SPAM',
        'HARASSMENT',
        'FAKE_PROFILE',
        'NO_SHOW',
        'UNSAFE_BEHAVIOR',
        'OTHER',
    ]),
    details: z.string().trim().max(1000).optional(),
});

router.get('/status/:userId', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const parsed = safetyStatusParamsSchema.safeParse(req.params);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Invalid user id',
            details: parsed.error.flatten(),
        });
    }

    const { userId } = parsed.data;
    if (userId === req.user.id) {
        return res.json({
            status: {
                blockedByMe: false,
                blockedMe: false,
            },
        });
    }

    const target = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
    });
    if (!target) {
        return res.status(404).json({ error: 'User not found' });
    }

    const status = await getSafetyStatus(req.user.id, userId);
    res.json({ status });
});

router.post('/blocks', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const parsed = blockUserSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    const { userId } = parsed.data;
    if (userId === req.user.id) {
        return res.status(409).json({ error: 'You cannot block yourself' });
    }

    const target = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
    });
    if (!target) {
        return res.status(404).json({ error: 'User not found' });
    }

    const block = await prisma.$transaction(async (tx) => {
        const nextBlock = await tx.userBlock.upsert({
            where: {
                blockerId_blockedUserId: {
                    blockerId: req.user!.id,
                    blockedUserId: userId,
                },
            },
            update: {},
            create: {
                blockerId: req.user!.id,
                blockedUserId: userId,
            },
        });

        await tx.activityInterest.deleteMany({
            where: {
                OR: [
                    {
                        userId,
                        activity: {
                            userId: req.user!.id,
                        },
                    },
                    {
                        userId: req.user!.id,
                        activity: {
                            userId,
                        },
                    },
                ],
            },
        });

        await tx.activity.updateMany({
            where: {
                canceledAt: null,
                startsAt: { gt: new Date() },
                OR: [
                    {
                        userId: req.user!.id,
                        acceptedByUserId: userId,
                    },
                    {
                        userId,
                        acceptedByUserId: req.user!.id,
                    },
                ],
            },
            data: {
                canceledAt: new Date(),
                confirmedStartsAt: null,
                meetingPoint: null,
                meetingNotes: null,
                creatorCheckInStatus: null,
                creatorCheckInAt: null,
                acceptedCheckInStatus: null,
                acceptedCheckInAt: null,
            },
        });

        return nextBlock;
    });
    const status = await getSafetyStatus(req.user.id, userId);

    res.status(201).json({
        block: {
            id: block.id,
            blockedUserId: block.blockedUserId,
            createdAt: block.createdAt,
        },
        status,
    });
});

router.delete('/blocks/:userId', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const parsed = safetyStatusParamsSchema.safeParse(req.params);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Invalid user id',
            details: parsed.error.flatten(),
        });
    }

    const { userId } = parsed.data;

    await prisma.userBlock.deleteMany({
        where: {
            blockerId: req.user.id,
            blockedUserId: userId,
        },
    });

    const status = await getSafetyStatus(req.user.id, userId);
    res.json({ status });
});

router.post('/reports', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const parsed = reportUserSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    const { targetUserId, activityId, reason, details } = parsed.data;
    if (targetUserId === req.user.id) {
        return res.status(409).json({ error: 'You cannot report yourself' });
    }

    const target = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true },
    });
    if (!target) {
        return res.status(404).json({ error: 'User not found' });
    }

    if (activityId) {
        const activity = await prisma.activity.findUnique({
            where: { id: activityId },
            select: {
                id: true,
                userId: true,
                acceptedByUserId: true,
            },
        });

        if (!activity) {
            return res.status(404).json({ error: 'Activity not found' });
        }

        const targetIsLinked =
            activity.userId === targetUserId ||
            activity.acceptedByUserId === targetUserId;
        const reporterIsLinked =
            activity.userId === req.user.id ||
            activity.acceptedByUserId === req.user.id;

        if (!targetIsLinked) {
            return res.status(400).json({
                error: 'Reported user is not linked to that session',
            });
        }
        if (!reporterIsLinked) {
            return res.status(403).json({
                error: 'You can only attach reports to your own sessions',
            });
        }
    }

    const report = await prisma.userReport.create({
        data: {
            reporterId: req.user.id,
            targetUserId,
            ...(activityId ? { activityId } : {}),
            reason,
            ...(details ? { details } : {}),
        },
        select: {
            id: true,
            reason: true,
            details: true,
            activityId: true,
            createdAt: true,
            status: true,
        },
    });

    void safeTrackTelemetryEvent({
        eventType: TELEMETRY_EVENTS.reportSubmitted,
        userId: req.user.id,
        ...(activityId ? { activityId } : {}),
        metadata: {
            reason,
        },
    });

    res.status(201).json({ report });
});

export default router;
