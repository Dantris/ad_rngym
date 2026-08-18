import { prisma } from '../db/prisma.js';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_ACCESS_TOKEN = process.env.EXPO_ACCESS_TOKEN;

/**
 * Save or update an Expo push token for a user.
 * - One row per token (unique).
 * - Reassigns token to the latest user if reused.
 */
export async function savePushTokenForUser(
    userId: string,
    token: string,
    platform?: string,
) {
    if (!/^ExponentPushToken\[[A-Za-z0-9+\/=_-]+\]$/.test(token)) {
        console.warn('[PUSH] Token does not look like an Expo push token:', token);
    }

    // In Prisma schema, `platform` is very likely `String?` (string | null)
    const platformValue = platform ?? null;

    await prisma.pushToken.upsert({
        where: { token },
        create: {
            userId,
            token,
            platform: platformValue,
        },
        update: {
            userId,
            platform: platformValue,
        },
    });
}

export async function removePushTokenForUser(userId: string, token: string) {
    await prisma.pushToken.deleteMany({
        where: {
            userId,
            token,
        },
    });
}

/**
 * Fetch all Expo tokens for a user.
 */
export async function getPushTokensForUser(userId: string): Promise<string[]> {
    const rows = await prisma.pushToken.findMany({
        where: { userId },
        select: { token: true },
    });
    return rows.map((r) => r.token);
}

/**
 * Low-level: send push to a list of Expo tokens.
 */
export async function sendExpoPush(
    tokens: string[],
    message: {
        title?: string;
        body: string;
        data?: Record<string, unknown>;
    },
) {
    if (!tokens.length) return;

    const payload = tokens.map((to) => ({
        to,
        sound: 'default',
        title: message.title ?? 'FitPartner',
        body: message.body,
        data: message.data ?? {},
    }));

    const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(EXPO_ACCESS_TOKEN
                ? { Authorization: `Bearer ${EXPO_ACCESS_TOKEN}` }
                : {}),
        },
        body: JSON.stringify(payload),
    });

    if (!res.ok) {
        const text = await res.text().catch(() => '');
        console.error(
            '[PUSH] Expo push send failed:',
            res.status,
            res.statusText,
            text,
        );
        return;
    }

    const json = await res.json().catch(() => null as any);

    if (json && Array.isArray(json.data)) {
        const errors = json.data.filter((r: any) => r.status !== 'ok');
        if (errors.length) {
            console.error('[PUSH] Some notifications failed:', errors);
        }
    }
}

/**
 * High-level helper: send a push to all devices of a user.
 */
export async function sendPushToUser(
    userId: string,
    body: string,
    title = 'FitPartner',
    data?: Record<string, unknown>,
) {
    const tokens = await getPushTokensForUser(userId);
    if (!tokens.length) {
        console.log('[PUSH] No tokens for user', userId);
        return false;
    }

    // Build the message without forcing `data` to be `undefined` on the object
    const msg: { title?: string; body: string; data?: Record<string, unknown> } = {
        body,
    };
    if (title) msg.title = title;
    if (data) msg.data = data;

    await sendExpoPush(tokens, msg);
    return true;
}
