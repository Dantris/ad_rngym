import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { register, login } from '../controllers/authController.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { findUserByEmail, findUserById, sanitizeUser } from '../models/User.js';
import { validate, registerSchema, loginSchema } from '../middleware/validation.js';
import { createVerificationToken, consumeVerificationToken } from '../services/verification.js';
import {
    sendPasswordResetEmail,
    sendVerificationEmail,
} from '../services/mailer.js';
import {
    createPasswordResetToken,
    consumePasswordResetToken,
} from '../services/passwordReset.js';
import {
    revokeAuthSession,
    revokeAllAuthSessionsForUser,
    rotateAuthSession,
} from '../services/authSessions.js';
import {
    authCredentialLimiter,
    authRecoveryLimiter,
    authRefreshLimiter,
} from '../middleware/rateLimit.js';
import { comparePassword, hashPassword } from '../utils/hashPassword.js';
import { generateToken } from '../utils/generateToken.js';
import { config } from '../config/env.js';
import { buildAppLink } from '../utils/appLinks.js';

const router = Router();

const forgotPasswordSchema = z.object({
    email: z.string().email(),
});

const resetPasswordSchema = z.object({
    token: z.string().trim().min(10),
    password: z.string().min(8).max(100),
});

const changePasswordSchema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8).max(100),
});

const refreshSchema = z.object({
    refreshToken: z.string().trim().min(32),
});

/**
 * POST /api/auth/register
 * Uses your existing controller (signature: (req, res)).
 * We intercept res.json to observe the payload and send a verification email
 * only when a user was actually created and the response is a 2xx.
 */
router.post('/register', authCredentialLimiter, validate(registerSchema), async (req, res, next) => {
    // keep original res.json
    const originalJson = res.json.bind(res);

    // monkey-patch res.json to observe the payload your controller sends
    (res as any).json = async (body: any) => {
        try {
            // Only try to send a verification email if the response is success
            // and the controller actually returned a user object.
            if (res.statusCode >= 200 && res.statusCode < 300) {
                const userId: string | undefined = body?.user?.id;
                const email: string | undefined = body?.user?.email;

                if (userId && email) {
                    const { raw } = await createVerificationToken(userId);
                    const verifyUrl = buildAppLink(
                        config.appUrl,
                        'verify-email',
                        raw,
                    );
                    const delivery = await sendVerificationEmail(
                        email,
                        verifyUrl,
                        raw,
                    );
                    body.verificationEmailSent = delivery.sent;
                    if (!delivery.sent) {
                        body.verificationEmailError =
                            'Your account was created, but the verification email could not be delivered. Please try resending it.';
                    }
                }
            }
        } catch (e) {
            // Do not break the response if email sending fails — just log
            console.error('register: post-send verification error:', e);
        }
        // finally send the original response
        return originalJson(body);
    };

    try {
        // IMPORTANT: only 2 args; your controller’s signature is (req, res)
        await register(req, res);
    } catch (err) {
        next(err);
    }
});

router.post('/login', authCredentialLimiter, validate(loginSchema), login);

router.post('/refresh', authRefreshLimiter, async (req, res) => {
    const parsed = refreshSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    try {
        const { userId, refreshToken } = await rotateAuthSession(
            parsed.data.refreshToken,
        );
        const user = await findUserById(userId);
        if (!user) {
            return res.status(401).json({ error: 'Invalid refresh token' });
        }

        const token = generateToken(user.id, user.email);

        return res.json({
            user: sanitizeUser(user),
            token,
            refreshToken,
        });
    } catch {
        return res.status(401).json({ error: 'Invalid refresh token' });
    }
});

router.post('/logout', async (req, res) => {
    const parsed = refreshSchema.safeParse(req.body);
    if (parsed.success) {
        await revokeAuthSession(parsed.data.refreshToken);
    }

    return res.json({ ok: true });
});

router.post('/logout-all', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.user?.id ?? req.user?.userId;
    if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    await revokeAllAuthSessionsForUser(userId);
    return res.json({ ok: true });
});

/**
 * GET /api/auth/me
 */
router.get('/me', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.user?.id ?? req.user?.userId; // safe read
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const user = await findUserById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    res.json({ user: sanitizeUser(user) });
});

/**
 * POST /api/auth/verify
 * Body: { token: string }
 * Confirms the verification token and marks the user as verified.
 */
router.post('/verify', async (req, res) => {
    const token = String(req.body?.token ?? '').trim();
    if (!token) return res.status(400).json({ error: 'Token is required' });

    try {
        const userId = await consumeVerificationToken(token);
        return res.json({ ok: true, userId });
    } catch (e: any) {
        return res.status(400).json({ error: e?.message ?? 'Invalid token' });
    }
});

/**
 * POST /api/auth/verify/resend
 * Auth required. Issues a fresh token and sends another verification email.
 * Useful if a user lost/expired the first email.
 */
router.post('/verify/resend', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.user?.id ?? req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const user = await findUserById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.isVerified) return res.status(400).json({ error: 'User already verified' });

    try {
        const { raw } = await createVerificationToken(user.id);
        const verifyUrl = buildAppLink(config.appUrl, 'verify-email', raw);
        const delivery = await sendVerificationEmail(user.email, verifyUrl, raw);
        if (!delivery.sent) {
            return res.status(502).json({
                error:
                    'The email provider rejected the verification message. Check the configured sender domain and try again.',
            });
        }
        return res.json({ ok: true });
    } catch (e) {
        console.error('verify/resend error:', e);
        res.status(500).json({ error: 'Failed to resend verification email' });
    }
});

/**
 * POST /api/auth/forgot-password
 * Body: { email: string }
 * Always returns ok to avoid leaking account existence.
 */
router.post('/forgot-password', authRecoveryLimiter, async (req, res) => {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    try {
        const user = await findUserByEmail(parsed.data.email);
        if (user) {
            const { raw } = await createPasswordResetToken(user.id);
            const resetUrl = buildAppLink(config.appUrl, 'reset-password', raw);
            await sendPasswordResetEmail(user.email, resetUrl, raw);
        }
    } catch (error) {
        console.error('forgot-password error:', error);
    }

    return res.json({ ok: true });
});

/**
 * POST /api/auth/reset-password
 * Body: { token: string, password: string }
 */
router.post('/reset-password', authRecoveryLimiter, async (req, res) => {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    try {
        const result = await consumePasswordResetToken(
            parsed.data.token,
            parsed.data.password,
        );
        return res.json({ ok: true, userId: result.userId });
    } catch (error: any) {
        return res.status(400).json({
            error: error?.message || 'Could not reset password',
        });
    }
});

/**
 * POST /api/auth/change-password
 * Body: { currentPassword: string, newPassword: string }
 */
router.post('/change-password', requireAuth, async (req: AuthRequest, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    const userId = req.user?.id ?? req.user?.userId;
    if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const user = await findUserById(userId);
    if (!user) {
        return res.status(404).json({ error: 'User not found' });
    }

    const isCurrentPasswordValid = await comparePassword(
        parsed.data.currentPassword,
        user.password,
    );
    if (!isCurrentPasswordValid) {
        return res.status(400).json({ error: 'Current password is incorrect' });
    }

    const hashedPassword = await hashPassword(parsed.data.newPassword);
    await prisma.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
    });

    return res.json({ ok: true });
});

export default router;
