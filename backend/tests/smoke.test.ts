import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import dotenv from 'dotenv';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

dotenv.config({ path: '.env' });

process.env.NODE_ENV = 'test';
process.env.RESEND_API_KEY = '';

const { app } = await import('../src/server.ts');
const { prisma } = await import('../src/db/prisma.ts');

let server: Server | null = null;
let baseUrl = '';
let cleanupUserId: string | null = null;

function authHeaders(token: string) {
    return {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
    };
}

async function startServer() {
    if (server && baseUrl) {
        return;
    }

    server = await new Promise<Server>((resolve) => {
        const nextServer = app.listen(0, '127.0.0.1', () => {
            resolve(nextServer);
        });
    });

    const address = server.address() as AddressInfo | null;
    if (!address) {
        throw new Error('Could not resolve test server address');
    }

    baseUrl = `http://127.0.0.1:${address.port}`;
}

async function requestJson(
    path: string,
    init?: RequestInit,
): Promise<{ status: number; body: any }> {
    const response = await fetch(`${baseUrl}${path}`, init);
    const text = await response.text();
    const body = text ? JSON.parse(text) : null;

    return {
        status: response.status,
        body,
    };
}

after(async () => {
    if (cleanupUserId) {
        await prisma.activity.deleteMany({
            where: {
                userId: cleanupUserId,
            },
        });

        await prisma.user.deleteMany({
            where: {
                id: cleanupUserId,
            },
        });
    }

    if (server) {
        await new Promise<void>((resolve, reject) => {
            server?.close((error) => {
                if (error) {
                    reject(error);
                    return;
                }
                resolve();
            });
        });
    }

    await prisma.$disconnect();
});

test('core auth and activity lifecycle works for a temporary user', async () => {
    await startServer();

    const unique = `${Date.now()}-${randomUUID().slice(0, 8)}`;
    const email = `smoke.${unique}@example.com`;
    const password = 'Passw0rd!';
    const nextPassword = 'NewPassw0rd!';

    const registerResponse = await requestJson('/api/auth/register', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            email,
            password,
            firstName: 'Smoke',
            lastName: 'Tester',
            dateOfBirth: '1995-01-01',
            gender: 'MALE',
        }),
    });

    assert.equal(registerResponse.status, 201);
    assert.equal(registerResponse.body.user.email, email);
    assert.ok(registerResponse.body.token);
    assert.ok(registerResponse.body.refreshToken);

    const userId = registerResponse.body.user.id as string;
    cleanupUserId = userId;
    let authToken = registerResponse.body.token as string;

    const meResponse = await requestJson('/api/auth/me', {
        headers: {
            Authorization: `Bearer ${authToken}`,
        },
    });

    assert.equal(meResponse.status, 200);
    assert.equal(meResponse.body.user.id, userId);

    const refreshResponse = await requestJson('/api/auth/refresh', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            refreshToken: registerResponse.body.refreshToken,
        }),
    });

    assert.equal(refreshResponse.status, 200);
    assert.ok(refreshResponse.body.token);
    assert.ok(refreshResponse.body.refreshToken);
    authToken = refreshResponse.body.token as string;

    const updateProfileResponse = await requestJson('/api/users/me', {
        method: 'PATCH',
        headers: authHeaders(authToken),
        body: JSON.stringify({
            bio: 'Smoke test profile',
            fitnessLevel: 'BEGINNER',
            location: {
                latitude: 52.52,
                longitude: 13.405,
                city: 'Berlin',
                country: 'Germany',
            },
        }),
    });

    assert.equal(updateProfileResponse.status, 200);
    assert.equal(updateProfileResponse.body.user.bio, 'Smoke test profile');

    await prisma.user.update({
        where: { id: userId },
        data: { isVerified: true },
    });

    const changePasswordResponse = await requestJson('/api/auth/change-password', {
        method: 'POST',
        headers: authHeaders(authToken),
        body: JSON.stringify({
            currentPassword: password,
            newPassword: nextPassword,
        }),
    });

    assert.equal(changePasswordResponse.status, 200);
    assert.equal(changePasswordResponse.body.ok, true);

    const oldLoginResponse = await requestJson('/api/auth/login', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            email,
            password,
        }),
    });

    assert.equal(oldLoginResponse.status, 401);

    const newLoginResponse = await requestJson('/api/auth/login', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            email,
            password: nextPassword,
        }),
    });

    assert.equal(newLoginResponse.status, 200);
    assert.ok(newLoginResponse.body.token);
    assert.ok(newLoginResponse.body.refreshToken);
    authToken = newLoginResponse.body.token as string;

    const createActivityResponse = await requestJson('/api/activities', {
        method: 'POST',
        headers: authHeaders(authToken),
        body: JSON.stringify({
            type: 'GYM',
            title: 'Smoke test session',
            startsAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
            durationMin: 60,
            intensity: 'MEDIUM',
            notes: 'Created by automated smoke test',
        }),
    });

    assert.equal(createActivityResponse.status, 201);
    assert.equal(createActivityResponse.body.activity.title, 'Smoke test session');

    const activityId = createActivityResponse.body.activity.id as string;

    const deleteActivityResponse = await fetch(
        `${baseUrl}/api/activities/${activityId}`,
        {
            method: 'DELETE',
            headers: {
                Authorization: `Bearer ${authToken}`,
            },
        },
    );

    assert.equal(deleteActivityResponse.status, 204);

    const deleteAccountResponse = await requestJson('/api/users/me', {
        method: 'DELETE',
        headers: authHeaders(authToken),
        body: JSON.stringify({
            password: nextPassword,
        }),
    });

    assert.equal(deleteAccountResponse.status, 200);
    assert.equal(deleteAccountResponse.body.ok, true);

    cleanupUserId = null;
});
