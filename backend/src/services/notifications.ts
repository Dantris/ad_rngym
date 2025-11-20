import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { savePushTokenForUser } from '../services/pushNotifications.js';

const router = Router();

const registerTokenSchema = z.object({
    token: z.string().min(1),
    platform: z.enum(['ios', 'android', 'web']).optional(),
});

/**
 * POST /api/notifications/register-token
 * Body: { token: string, platform?: "ios" | "android" | "web" }
 * Auth: required
 */
router.post(
    '/register-token',
    requireAuth,
    async (req: AuthRequest, res) => {
        const parsed = registerTokenSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({
                error: 'Validation failed',
                details: parsed.error.flatten(),
            });
        }

        const { token, platform } = parsed.data;

        await savePushTokenForUser(req.user!.id, token, platform);

        // No content needed; client can trust success
        return res.status(204).end();
    },
);

/**
 * Optional: simple self-test endpoint
 * Only enabled in non-production to verify push wiring.
 */
import { sendPushToUser } from '../services/pushNotifications.js';

router.post(
    '/test',
    requireAuth,
    async (req: AuthRequest, res) => {
        if (process.env.NODE_ENV === 'production') {
            return res.status(403).json({ error: 'Disabled in production' });
        }

        await sendPushToUser(
            req.user!.id,
            'Test notification from FitPartner backend',
            'Test push',
            { source: 'notifications/test' },
        );

        res.json({ ok: true });
    },
);

export default router;
