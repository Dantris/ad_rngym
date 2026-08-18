import { prisma } from '../db/prisma.js';
import { generateRawToken, hashToken } from './verification.js';

const REFRESH_TOKEN_TTL_DAYS = 180;

function buildRefreshExpiry() {
    return new Date(
        Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    );
}

export async function createAuthSession(userId: string) {
    const refreshToken = generateRawToken();
    const refreshTokenHash = hashToken(refreshToken);
    const expiresAt = buildRefreshExpiry();

    await prisma.authSession.create({
        data: {
            userId,
            refreshTokenHash,
            expiresAt,
        },
    });

    return { refreshToken, expiresAt };
}

export async function rotateAuthSession(rawRefreshToken: string) {
    const refreshTokenHash = hashToken(rawRefreshToken);
    const session = await prisma.authSession.findUnique({
        where: { refreshTokenHash },
        select: {
            id: true,
            userId: true,
            revokedAt: true,
            expiresAt: true,
        },
    });

    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
        throw new Error('Invalid refresh token');
    }

    const nextRefreshToken = generateRawToken();
    const nextRefreshTokenHash = hashToken(nextRefreshToken);
    const nextExpiresAt = buildRefreshExpiry();

    await prisma.authSession.update({
        where: { id: session.id },
        data: {
            refreshTokenHash: nextRefreshTokenHash,
            expiresAt: nextExpiresAt,
            lastUsedAt: new Date(),
        },
    });

    return {
        userId: session.userId,
        refreshToken: nextRefreshToken,
        expiresAt: nextExpiresAt,
    };
}

export async function revokeAuthSession(rawRefreshToken: string) {
    const refreshTokenHash = hashToken(rawRefreshToken);

    await prisma.authSession.updateMany({
        where: {
            refreshTokenHash,
            revokedAt: null,
        },
        data: {
            revokedAt: new Date(),
        },
    });
}

export async function revokeAllAuthSessionsForUser(userId: string) {
    await prisma.authSession.updateMany({
        where: {
            userId,
            revokedAt: null,
        },
        data: {
            revokedAt: new Date(),
        },
    });
}
