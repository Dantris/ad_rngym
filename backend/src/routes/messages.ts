// src/routes/messages.ts
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { sendPushToUser } from '../services/pushNotifications.js';
import {
    getExcludedUserIdsForSafety,
    hasSafetyBlockBetween,
} from '../services/safety.js';
import {
    safeTrackTelemetryEvent,
    TELEMETRY_EVENTS,
} from '../services/telemetry.js';

const router = Router();

/* ------------ Schemas ------------ */

const createMessageSchema = z.object({
    activityId: z.string().uuid(),
    body: z.string().min(1).max(2000),
});

const getMessagesParams = z.object({
    activityId: z.string().uuid(),
});

const markReadParams = z.object({
    activityId: z.string().uuid(),
});

/* ------------ Helpers ------------ */

/**
 * Ensure the current user is allowed to participate in this activity chat.
 * Allowed if:
 * - activity exists
 * - activity.acceptedByUserId is set
 * - not canceled
 * - user is owner (userId) OR acceptedByUserId
 */
async function assertActivityParticipant(activityId: string, userId: string) {
    const act = await prisma.activity.findUnique({
        where: { id: activityId },
        select: {
            id: true,
            userId: true,
            acceptedByUserId: true,
            canceledAt: true,
        },
    });

    if (!act) {
        return { ok: false as const, status: 404, error: 'Activity not found' };
    }
    if (act.canceledAt) {
        return { ok: false as const, status: 409, error: 'Activity canceled' };
    }
    if (!act.acceptedByUserId) {
        return {
            ok: false as const,
            status: 409,
            error: 'No match yet for this activity',
        };
    }
    if (userId !== act.userId && userId !== act.acceptedByUserId) {
        return {
            ok: false as const,
            status: 403,
            error: 'Not a participant of this activity',
        };
    }

    const otherUserId = userId === act.userId ? act.acceptedByUserId : act.userId;
    const blockStatus = await hasSafetyBlockBetween(userId, otherUserId);

    if (blockStatus.isBlocked) {
        return {
            ok: false as const,
            status: 403,
            error: 'Conversation unavailable because one of you blocked the other',
        };
    }

    return {
        ok: true as const,
        act,
        otherUserId,
    };
}

/* ------------ Routes ------------ */

/**
 * POST /api/messages
 * Body: { activityId, body }
 * - Only between owner and acceptedByUserId
 */
router.post('/', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const parsed = createMessageSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    const { activityId, body } = parsed.data;

    const check = await assertActivityParticipant(activityId, req.user.id);
    if (!check.ok) {
        return res.status(check.status).json({ error: check.error });
    }

    const message = await prisma.message.create({
        data: {
            activityId,
            senderId: req.user.id,
            recipientId: check.otherUserId,
            body,
        },
    });

    // Fire-and-forget push to other user
    void (async () => {
        try {
            const preview =
                body.length > 80 ? body.slice(0, 77) + '…' : body;

            await sendPushToUser(
                check.otherUserId,
                preview,
                'New message',
                {
                    type: 'chat_message',
                    target: 'chat',
                    activityId,
                    messageId: message.id,
                },
            );
        } catch (err) {
            console.error('[MESSAGE_PUSH] failed:', err);
        }
    })();

    void safeTrackTelemetryEvent({
        eventType: TELEMETRY_EVENTS.messageSent,
        userId: req.user.id,
        activityId,
        metadata: {
            length: body.length,
        },
    });

    return res.status(201).json({ message });
});

/**
 * GET /api/messages/unread/count
 * - Returns total unread and per-activity breakdown for current user.
 * - Shape: { total, byActivity: { [activityId]: number } }
 */
router.get('/unread/count', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    const me = req.user.id;

    const grouped = await prisma.message.groupBy({
        by: ['activityId'],
        where: {
            recipientId: me,
            readAt: null,
            senderId: {
                notIn: await getExcludedUserIdsForSafety(me),
            },
        },
        _count: {
            _all: true,
        },
    });

    const byActivity: Record<string, number> = {};
    let total = 0;

    for (const g of grouped) {
        const count =
            typeof g._count === 'object' && g._count
                ? (g._count._all ?? 0)
                : 0;
        byActivity[g.activityId] = count;
        total += count;
    }

    res.json({ total, byActivity });
});

/**
 * POST /api/messages/:activityId/read
 * - Marks all messages in this activity as read for the current user.
 * - Only allowed for participants.
 */
router.post('/:activityId/read', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const parsed = markReadParams.safeParse(req.params);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Invalid activityId',
            details: parsed.error.flatten(),
        });
    }

    const { activityId } = parsed.data;

    const check = await assertActivityParticipant(activityId, req.user.id);
    if (!check.ok) {
        return res.status(check.status).json({ error: check.error });
    }

    const result = await prisma.message.updateMany({
        where: {
            activityId,
            recipientId: req.user.id,
            readAt: null,
        },
        data: {
            readAt: new Date(),
        },
    });

    res.json({ updated: result.count });
});

/**
 * GET /api/messages/:activityId
 * - List messages for activity
 * - Only participants can view
 */
router.get('/:activityId', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const parsed = getMessagesParams.safeParse(req.params);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Invalid activityId',
            details: parsed.error.flatten(),
        });
    }

    const { activityId } = parsed.data;

    const check = await assertActivityParticipant(activityId, req.user.id);
    if (!check.ok) {
        return res.status(check.status).json({ error: check.error });
    }

    const messages = await prisma.message.findMany({
        where: { activityId },
        orderBy: { createdAt: 'asc' },
    });

    res.json({ messages });
});

export default router;
