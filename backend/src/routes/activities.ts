import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { requireAuth, requireVerified, type AuthRequest } from '../middleware/auth.js';
import type { Prisma } from '@prisma/client';
import { sendPushToUser } from '../services/pushNotifications.js';
import {
    sendActivityAcceptedEmail,
    sendActivityCanceledEmail,
} from '../services/mailer.js';

// --------- Schemas ---------
const createActivitySchema = z.object({
    type: z.string().min(1),
    title: z.string().min(1),
    notes: z.string().optional(),
    startsAt: z.coerce.date(),
    durationMin: z.number().int().positive(),
    intensity: z.string().optional(), // "LOW" | "MEDIUM" | "HIGH"
});

const updateActivitySchema = createActivitySchema.partial();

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
    radiusKm: z.coerce.number().positive().max(500).default(25),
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

// Lean payload
const activitySelect = {
    id: true,
    userId: true,
    type: true,
    title: true,
    notes: true,
    startsAt: true,
    durationMin: true,
    intensity: true,
    createdAt: true,
    updatedAt: true,
    acceptedByUserId: true,
    canceledAt: true,
} satisfies Prisma.ActivitySelect;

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

    const where: Prisma.ActivityWhereInput = {};

    if (type) where.type = type;

    // Ownership / accepted filters
    if (mine) {
        where.userId = req.user!.id;
    } else if (ownerId) {
        where.userId = ownerId;
    }

    if (accepted) {
        where.acceptedByUserId = req.user!.id;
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
                startsAt: { gte: now },
                canceledAt: null,
            },
            select: activitySelect,
            orderBy: { startsAt: 'asc' },
        }),
        prisma.activity.findMany({
            where: {
                acceptedByUserId: me,
                startsAt: { gte: now },
                canceledAt: null,
            },
            select: activitySelect,
            orderBy: { startsAt: 'asc' },
        }),
    ]);

    res.json({ created, joined });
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
    };

    if (body.notes !== undefined) data.notes = body.notes;
    if (body.intensity !== undefined) data.intensity = body.intensity;

    const activity = await prisma.activity.create({
        data,
        select: activitySelect,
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
    if (b.durationMin !== undefined) data.durationMin = b.durationMin;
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
                { activityId: id },
            );
        } catch (err) {
            console.error('[ACTIVITY_CANCEL] notify failed:', err);
        }
    })();

    res.status(204).end();
});

/**
 * POST /api/activities/:id/accept
 */
router.post('/:id/accept', requireAuth, requireVerified, async (req: AuthRequest, res) => {
    const { id } = req.params;
    if (!id) return res.status(400).json({ error: 'Missing id' });
    const me = req.user!.id;
    const now = new Date();

    const act = await prisma.activity.findUnique({
        where: { id },
        select: {
            userId: true,
            acceptedByUserId: true,
            canceledAt: true,
            startsAt: true,
            title: true,
        },
    });

    if (!act) return res.status(404).json({ error: 'Not found' });
    if (act.userId === me) {
        return res
            .status(409)
            .json({ error: 'You cannot accept your own activity' });
    }
    if (act.acceptedByUserId) {
        return res.status(409).json({ error: 'Activity already accepted' });
    }
    if (act.canceledAt) {
        return res.status(409).json({ error: 'Activity canceled' });
    }
    if (act.startsAt < now) {
        return res
            .status(409)
            .json({ error: 'Activity already in the past' });
    }

    const updated = await prisma.activity.update({
        where: { id },
        data: { acceptedByUserId: me },
        select: activitySelect,
    });

    // Notify both sides (fire-and-forget)
    void (async () => {
        try {
            const [owner, joiner] = await Promise.all([
                prisma.user.findUnique({
                    where: { id: act.userId },
                    select: { email: true, firstName: true },
                }),
                prisma.user.findUnique({
                    where: { id: me },
                    select: { email: true, firstName: true },
                }),
            ]);

            // Email owner
            if (owner?.email) {
                const oName = owner.firstName?.trim();
                const jName = joiner?.firstName?.trim();

                await sendActivityAcceptedEmail({
                    ownerEmail: owner.email,
                    ...(oName ? { ownerName: oName } : {}),
                    ...(jName ? { joinerName: jName } : {}),
                    activityTitle: updated.title,
                    startsAt: updated.startsAt,
                });
            }

            // Push: owner
            await sendPushToUser(
                act.userId,
                `${joiner?.firstName || 'Someone'} joined your activity "${updated.title}"`,
                'New activity match',
                { activityId: updated.id },
            );

            // Push: joiner
            await sendPushToUser(
                me,
                `You joined "${updated.title}"`,
                'Activity joined',
                { activityId: updated.id },
            );
        } catch (err) {
            console.error('[ACTIVITY_ACCEPT] notify failed:', err);
        }
    })();

    res.json({ activity: updated });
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

/**
 * GET /api/activities/me/upcoming
 * Returns activities I created and activities I've joined, in the future.
 * Shape: { created: Activity[], joined: Activity[] }
 */
router.get('/me/upcoming', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const meId = req.user.id;
    const now = new Date();

    const [created, joined] = await Promise.all([
        prisma.activity.findMany({
            where: {
                userId: meId,
                startsAt: { gte: now },
                canceledAt: null,
            },
            orderBy: { startsAt: 'asc' },
        }),
        prisma.activity.findMany({
            where: {
                acceptedByUserId: meId,
                startsAt: { gte: now },
                canceledAt: null,
            },
            orderBy: { startsAt: 'asc' },
        }),
    ]);

    return res.json({ created, joined });
});

export default router;
