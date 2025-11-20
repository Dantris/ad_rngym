// src/services/verification.ts
import crypto from 'node:crypto';
import { prisma } from '../db/prisma.js';

const TOKEN_BYTES = 32;      // 256-bit random
const TTL_HOURS = 24;        // 24h expiry

export function generateRawToken(): string {
    return crypto.randomBytes(TOKEN_BYTES).toString('hex'); // 64 hex chars
}

export function hashToken(raw: string): string {
    return crypto.createHash('sha256').update(raw).digest('hex');
}

export async function createVerificationToken(userId: string) {
    const raw = generateRawToken();
    const tokenHash = hashToken(raw);
    const expiresAt = new Date(Date.now() + TTL_HOURS * 60 * 60 * 1000);

    await prisma.verificationToken.create({
        data: { userId, tokenHash, expiresAt },
    });

    return { raw, expiresAt };
}

/**
 * Verifies token.
 * - Marks token as used (idempotent safe)
 * - Sets user.isVerified = true
 * Returns user id if success, otherwise throws Error with message for 400.
 */
export async function consumeVerificationToken(raw: string): Promise<string> {
    const tokenHash = hashToken(raw);

    const vt = await prisma.verificationToken.findUnique({
        where: { tokenHash },
    });

    if (!vt) throw new Error('Invalid token');
    if (vt.usedAt) throw new Error('Token already used');
    if (vt.expiresAt <= new Date()) throw new Error('Token expired');

    // mark used first to avoid reuse races
    await prisma.verificationToken.update({
        where: { tokenHash },
        data: { usedAt: new Date() },
    });

    await prisma.user.update({
        where: { id: vt.userId },
        data: { isVerified: true },
    });

    return vt.userId;
}
