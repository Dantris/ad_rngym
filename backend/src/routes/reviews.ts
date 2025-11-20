import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { findUserById } from '../models/User.js';

const router = Router();

const createReviewSchema = z.object({
    activityId: z.string().uuid(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().max(1000).optional(),
});

/**
 * POST /api/reviews
 * Body: { activityId, rating(1-5), comment? }
 *
 * Rules:
 * - auth required & verified
 * - activity exists
 * - activity has acceptedByUserId
 * - not canceled
 * - in the past (startsAt < now)
 * - current user is owner or acceptedByUserId
 * - target user is the other participant
 * - one review per (activityId, reviewerId) (upsert semantics)
 */
router.post('/', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const me = await findUserById(req.user.id);
    if (!me) return res.status(404).json({ error: 'User not found' });
    if (!me.isVerified) {
        return res.status(403).json({ error: 'Email not verified' });
    }

    const parsed = createReviewSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    const { activityId, rating, comment } = parsed.data;
    const now = new Date();

    const act = await prisma.activity.findUnique({
        where: { id: activityId },
        select: {
            id: true,
            userId: true,
            acceptedByUserId: true,
            canceledAt: true,
            startsAt: true,
        },
    });

    if (!act) {
        return res.status(404).json({ error: 'Activity not found' });
    }
    if (act.canceledAt) {
        return res.status(409).json({ error: 'Activity canceled' });
    }
    if (!act.acceptedByUserId) {
        return res
            .status(409)
            .json({ error: 'No match for this activity yet' });
    }
    if (act.startsAt > now) {
        return res
            .status(409)
            .json({ error: 'You can only review after the activity time' });
    }

    const meId = me.id;
    if (meId !== act.userId && meId !== act.acceptedByUserId) {
        return res
            .status(403)
            .json({ error: 'You are not a participant of this activity' });
    }

    const targetUserId =
        meId === act.userId ? act.acceptedByUserId : act.userId;

    // Upsert: reviewer can edit their review for this activity
    const createData: Prisma.ReviewUncheckedCreateInput = {
        activityId: act.id,
        reviewerId: meId,
        targetUserId,
        rating,
        ...(comment !== undefined ? { comment } : {}),
    };

    const updateData: Prisma.ReviewUncheckedUpdateInput = {
        rating,
        ...(comment !== undefined ? { comment } : {}),
    };

    const review = await prisma.review.upsert({
        where: {
            activityId_reviewerId: {
                activityId: act.id,
                reviewerId: meId,
            },
        },
        create: createData,
        update: updateData,
    });

    res.status(201).json({ review });

});

/**
 * GET /api/reviews/me
 *
 * Returns:
 * - averageRating: number | null
 * - receivedCount: number
 * - breakdown: { rating: number; count: number }[]
 * - recentReceived: last 10 reviews about me
 */
router.get('/me', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const meId = req.user.id;

    const [agg, recent] = await Promise.all([
        prisma.review.groupBy({
            by: ['rating'],
            where: { targetUserId: meId },
            _count: { _all: true },
        }),
        prisma.review.findMany({
            where: { targetUserId: meId },
            orderBy: { createdAt: 'desc' },
            take: 10,
            select: {
                id: true,
                rating: true,
                comment: true,
                createdAt: true,
                reviewer: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        profilePicture: true,
                    },
                },
                activity: {
                    select: {
                        id: true,
                        title: true,
                        startsAt: true,
                    },
                },
            },
        }),
    ]);

    const receivedCount = agg.reduce((sum, r) => sum + r._count._all, 0);
    const averageRating =
        receivedCount === 0
            ? null
            : agg.reduce(
                (sum, r) => sum + r.rating * r._count._all,
                0,
            ) / receivedCount;

    const breakdown = agg
        .map((r) => ({
            rating: r.rating,
            count: r._count._all,
        }))
        .sort((a, b) => b.rating - a.rating);

    res.json({
        averageRating,
        receivedCount,
        breakdown,
        recentReceived: recent,
    });
});

export default router;
