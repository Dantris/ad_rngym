import type { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/generateToken.js';
import { prisma } from '../db/prisma.js';

export interface AuthUser {
    id: string;      // canonical
    email: string;
    userId?: string; // legacy alias
}

export interface AuthRequest extends Request {
    user?: AuthUser;
}

/**
 * Require a valid Bearer token.
 * Attaches req.user = { id, email }.
 */
export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
    const auth = req.header('Authorization') || '';
    const [, token] = auth.split(' '); // "Bearer <token>"

    if (!token) {
        return res.status(401).json({ error: 'Missing bearer token' });
    }

    try {
        const payload = verifyToken(token); // { userId, email }
        if (!payload?.userId || !payload?.email) {
            return res.status(401).json({ error: 'Invalid token payload' });
        }

        req.user = {
            id: payload.userId,
            userId: payload.userId,
            email: payload.email,
        };

        next();
    } catch {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}

/**
 * Require the authenticated user to have a verified email.
 * Use this on routes that should only work for real users:
 * - activities
 * - notifications
 */
export async function requireVerified(req: AuthRequest, res: Response, next: NextFunction) {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        const user = await prisma.user.findUnique({
            where: { id: req.user.id },
            select: { isVerified: true },
        });

        if (!user) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        if (!user.isVerified) {
            return res.status(403).json({ error: 'Email not verified' });
        }

        return next();
    } catch (err) {
        console.error('requireVerified error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
