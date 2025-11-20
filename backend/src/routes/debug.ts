// src/routes/debug.ts
import { Router } from 'express';
import { prisma } from '../db/prisma.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';

const router = Router();

/**
 * GET /api/debug/info
 * Basic env + db sanity. Dev-only (mounted only when NODE_ENV !== 'production').
 */
router.get('/info', requireAuth, async (req: AuthRequest, res) => {
    try {
        const me = req.user
            ? { id: req.user.id ?? req.user.userId, email: req.user.email }
            : null;

        const [userCount] = await Promise.all([
            prisma.user.count(),
        ]);

        res.json({
            environment: process.env.NODE_ENV || 'development',
            me,
            db: {
                ok: true,
                userCount,
            },
            hasResendKey: !!process.env.RESEND_API_KEY,
            hasJwtSecret: !!process.env.JWT_SECRET,
        });
    } catch (err) {
        console.error('[DEBUG_INFO_ERROR]', err);
        res.status(500).json({ error: 'Debug info failed' });
    }
});

/**
 * POST /api/debug/activities/:id/time-travel
 *
 * Dev helper:
 * - Moves an activity's startsAt into the past (or to a provided timestamp)
 * - Lets us test review & "past activity" logic without touching real code.
 *
 * Body (optional):
 *   { "startsAt": "2025-01-01T10:00:00.000Z" }
 *
 * If omitted, defaults to 24h in the past.
 */
router.post(
    '/activities/:id/time-travel',
    requireAuth,
    async (req: AuthRequest, res) => {
        // Extra safety: never allow this in production
        if (process.env.NODE_ENV === 'production') {
            return res.status(403).json({ error: 'Not allowed in production' });
        }

        const { id } = req.params;
        if (!id) {
            return res.status(400).json({ error: 'Missing activity id' });
        }

        // Only allow the creator OR an admin-like future hook
        const meId = req.user?.id ?? req.user?.userId;
        if (!meId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const act = await prisma.activity.findUnique({
            where: { id },
            select: { id: true, userId: true },
        });

        if (!act) {
            return res.status(404).json({ error: 'Activity not found' });
        }

        if (act.userId !== meId) {
            return res
                .status(403)
                .json({ error: 'Only the activity owner can time-travel it' });
        }

        const raw = req.body?.startsAt as string | undefined;

        let startsAt: Date;
        if (raw) {
            const d = new Date(raw);
            if (Number.isNaN(d.getTime())) {
                return res
                    .status(400)
                    .json({ error: 'Invalid startsAt datetime' });
            }
            startsAt = d;
        } else {
            // default: push it 24h into the past
            startsAt = new Date(Date.now() - 24 * 60 * 60 * 1000);
        }

        const updated = await prisma.activity.update({
            where: { id },
            data: { startsAt },
            select: {
                id: true,
                startsAt: true,
            },
        });

        res.json({ activity: updated });
    }
);

export default router;
