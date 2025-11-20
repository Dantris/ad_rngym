import { Router } from 'express';
import type { Request, Response } from 'express';
import { register, login } from '../controllers/authController.js';
import { createVerificationToken, consumeVerificationToken } from '../services/verification.js';
import { sendVerificationEmail } from '../services/mailer.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';

const router = Router();

/**
 * POST /api/auth/register
 * Body: { email, password, firstName, lastName, dateOfBirth, gender }
 *
 * - Uses authController.register to:
 *   - validate input
 *   - create user
 *   - return { user, token }
 * - After successful response, we (best-effort) create + email a verification token.
 */
router.post('/register', async (req: Request, res: Response) => {
    await register(req, res);

    // If register failed, response is already sent with an { error }, nothing to do.
    if (res.headersSent) return;

    const locals = (res as any).locals ?? {};
    const user = locals.user as { id: string; email?: string } | undefined;

    if (!user?.email) {
        // Nothing fatal; just don't attempt email.
        return;
    }

    // Fire-and-forget verification email. Errors are logged only.
    (async () => {
        try {
            const token = await createVerificationToken(user.id);
            const baseUrl = process.env.APP_URL || 'http://localhost:3000';
            const verifyUrl = `${baseUrl}/verify-email?token=${token}`;
            await sendVerificationEmail(user.email!, verifyUrl);
        } catch (err) {
            console.error('register: post-send verification error:', err);
        }
    })();
});

/**
 * POST /api/auth/login
 * Body: { email, password }
 *
 * - Uses authController.login to:
 *   - validate credentials
 *   - return { user, token }
 *   - or { error: "Invalid credentials" }
 */
router.post('/login', login);

/**
 * POST /api/auth/verify
 * Body: { token }
 *
 * - Consumes a verification token.
 * - On success: marks user verified, returns { ok: true, userId }
 * - On failure: 400 { error: "Invalid or expired token" }
 */
router.post('/verify', async (req: Request, res: Response) => {
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';

    if (!token) {
        return res.status(400).json({ error: 'Missing token' });
    }

    try {
        const userId = await consumeVerificationToken(token);
        return res.json({ ok: true, userId });
    } catch (err: any) {
        // consumeVerificationToken already throws meaningful errors
        const message =
            typeof err?.message === 'string'
                ? err.message
                : 'Invalid or expired token';
        return res.status(400).json({ error: message });
    }
});

/**
 * GET /api/auth/me
 *
 * - Requires auth
 * - Returns the minimal identity snapshot from the JWT/db:
 *   { user: { id, email, isVerified } }
 *
 * (Frontend will usually call /api/users/me for the full profile;
 * this is just a cheap sanity endpoint.)
 */
router.get('/me', requireAuth, (req: AuthRequest, res: Response) => {
    if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    return res.json({
        user: {
            id: req.user.id,
            email: req.user.email,
            isVerified: req.user.isVerified,
        },
    });
});

export default router;
