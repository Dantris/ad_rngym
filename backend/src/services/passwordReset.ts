import { prisma } from '../db/prisma.js';
import { hashPassword } from '../utils/hashPassword.js';
import { generateRawToken, hashToken } from './verification.js';

const TTL_HOURS = 2;

export async function createPasswordResetToken(userId: string) {
    const raw = generateRawToken();
    const tokenHash = hashToken(raw);
    const expiresAt = new Date(Date.now() + TTL_HOURS * 60 * 60 * 1000);

    await prisma.passwordResetToken.create({
        data: {
            userId,
            tokenHash,
            expiresAt,
        },
    });

    return { raw, expiresAt };
}

export async function consumePasswordResetToken(
    raw: string,
    nextPassword: string,
) {
    const tokenHash = hashToken(raw);
    const passwordResetToken = await prisma.passwordResetToken.findUnique({
        where: { tokenHash },
    });

    if (!passwordResetToken) {
        throw new Error('Invalid reset code');
    }
    if (passwordResetToken.usedAt) {
        throw new Error('Reset code already used');
    }
    if (passwordResetToken.expiresAt <= new Date()) {
        throw new Error('Reset code expired');
    }

    const hashedPassword = await hashPassword(nextPassword);

    await prisma.$transaction([
        prisma.passwordResetToken.update({
            where: { tokenHash },
            data: { usedAt: new Date() },
        }),
        prisma.user.update({
            where: { id: passwordResetToken.userId },
            data: { password: hashedPassword },
        }),
    ]);

    return { userId: passwordResetToken.userId };
}
