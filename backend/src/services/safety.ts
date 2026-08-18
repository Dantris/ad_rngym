import { prisma } from '../db/prisma.js';

export type SafetyStatus = {
    blockedByMe: boolean;
    blockedMe: boolean;
};

export async function getSafetyStatus(
    viewerId: string,
    targetUserId: string,
): Promise<SafetyStatus> {
    const [blockedByMe, blockedMe] = await Promise.all([
        prisma.userBlock.findUnique({
            where: {
                blockerId_blockedUserId: {
                    blockerId: viewerId,
                    blockedUserId: targetUserId,
                },
            },
            select: { id: true },
        }),
        prisma.userBlock.findUnique({
            where: {
                blockerId_blockedUserId: {
                    blockerId: targetUserId,
                    blockedUserId: viewerId,
                },
            },
            select: { id: true },
        }),
    ]);

    return {
        blockedByMe: !!blockedByMe,
        blockedMe: !!blockedMe,
    };
}

export async function hasSafetyBlockBetween(
    firstUserId: string,
    secondUserId: string,
) {
    const status = await getSafetyStatus(firstUserId, secondUserId);
    return {
        ...status,
        isBlocked: status.blockedByMe || status.blockedMe,
    };
}

export async function getExcludedUserIdsForSafety(
    userId: string,
): Promise<string[]> {
    const rows = await prisma.userBlock.findMany({
        where: {
            OR: [
                { blockerId: userId },
                { blockedUserId: userId },
            ],
        },
        select: {
            blockerId: true,
            blockedUserId: true,
        },
    });

    return Array.from(
        new Set(
            rows.map((row): string =>
                row.blockerId === userId ? row.blockedUserId : row.blockerId,
            ),
        ),
    );
}
