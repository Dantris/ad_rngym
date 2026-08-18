import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import {
    removePushTokenForUser,
    savePushTokenForUser,
    sendPushToUser,
} from '../services/pushNotifications.js';
import { sendSimpleEmail } from '../services/mailer.js';

const router = Router();

/* ------------ Schemas ------------ */

const pushTokenSchema = z.object({
    token: z.string().min(1),
    platform: z.string().optional(), // "ios" | "android" | "web"
});

const pushTestSchema = z.object({
    body: z.string().min(1).default('Test push from FitPartner 🚀'),
    title: z.string().optional(),
});

const emailTestSchema = z.object({
    to: z.string().email().optional(), // if omitted, send to current user.email
    subject: z.string().min(1).default('Test email from FitPartner'),
    message: z.string().min(1).default('Hello from FitPartner API 👋'),
});

/* ------------ Routes ------------ */

/**
 * POST /api/notifications/push-token
 * Save Expo push token for current user.
 * Called from the mobile app after it gets an Expo push token.
 */
router.post(
    '/push-token',
    requireAuth,
    async (req: AuthRequest, res) => {
        if (!req.user?.id) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const parsed = pushTokenSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({
                error: 'Validation failed',
                details: parsed.error.flatten(),
            });
        }

        const { token, platform } = parsed.data;

        await savePushTokenForUser(req.user.id, token, platform);

        res.json({ ok: true });
    },
);

router.delete(
    '/push-token',
    requireAuth,
    async (req: AuthRequest, res) => {
        if (!req.user?.id) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const parsed = pushTokenSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({
                error: 'Validation failed',
                details: parsed.error.flatten(),
            });
        }

        await removePushTokenForUser(req.user.id, parsed.data.token);

        res.json({ ok: true });
    },
);

/**
 * POST /api/notifications/push/test
 * Sends a test push notification to the current user (all their devices).
 * Great for verifying end-to-end push setup from the app.
 */
router.post(
    '/push/test',
    requireAuth,
    async (req: AuthRequest, res) => {
        if (!req.user?.id) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const parsed = pushTestSchema.safeParse(req.body || {});
        if (!parsed.success) {
            return res.status(400).json({
                error: 'Validation failed',
                details: parsed.error.flatten(),
            });
        }

        const { body, title } = parsed.data;

        const sent = await sendPushToUser(req.user.id, body, title);
        if (!sent) {
            return res.status(409).json({
                error: 'No registered push token found for this user yet',
            });
        }

        res.json({ ok: true });
    },
);

/**
 * POST /api/notifications/email/test
 * Sends a test email via Resend.
 * - If `to` provided, uses that.
 * - Otherwise uses current user's email.
 */
router.post(
    '/email/test',
    requireAuth,
    async (req: AuthRequest, res) => {
        if (!req.user?.email) {
            return res.status(400).json({ error: 'Current user has no email' });
        }

        const parsed = emailTestSchema.safeParse(req.body || {});
        if (!parsed.success) {
            return res.status(400).json({
                error: 'Validation failed',
                details: parsed.error.flatten(),
            });
        }

        const { to, subject, message } = parsed.data;
        const target = to || req.user.email;

        const delivery = await sendSimpleEmail(target, subject, message);
        if (!delivery.sent) {
            return res.status(502).json({
                error: 'The email provider rejected the test message.',
            });
        }

        return res.json({ ok: true });
    },
);

export default router;
