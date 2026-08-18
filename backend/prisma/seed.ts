// prisma/seed.ts
import { prisma } from '../src/db/prisma.js';
import { hashPassword } from '../src/utils/hashPassword.js';

async function main() {
    console.log('Seeding…');
    // clear
    await prisma.review.deleteMany({});
    await prisma.message.deleteMany({});
    await prisma.pushToken.deleteMany({});
    await prisma.verificationToken.deleteMany({});
    await prisma.activity.deleteMany({});
    await prisma.user.deleteMany({});

    const pass = await hashPassword('Passw0rd!');
    const alice = await prisma.user.create({
        data: {
            email: 'alice@example.com',
            password: pass,
            firstName: 'Alice',
            lastName: 'Runner',
            dateOfBirth: new Date('1990-01-01'),
            gender: 'FEMALE',
            fitnessLevel: 'INTERMEDIATE',
            interests: ['RUNNING', 'YOGA'] as any,
            latitude: 52.52,
            longitude: 13.405,
            city: 'Berlin',
            country: 'Germany',
            bio: 'Morning runs, recovery coffee, and consistent training blocks.',
            isVerified: true,
        },
    });

    const bob = await prisma.user.create({
        data: {
            email: 'bob@example.com',
            password: pass,
            firstName: 'Bob',
            lastName: 'Lifter',
            dateOfBirth: new Date('1988-06-15'),
            gender: 'MALE',
            fitnessLevel: 'INTERMEDIATE',
            interests: ['GYM'] as any,
            latitude: 48.137,
            longitude: 11.575,
            city: 'Munich',
            country: 'Germany',
            bio: 'Strength sessions, early starts, and a lot of deadlifts.',
            isVerified: false,
        },
    });

    const charlie = await prisma.user.create({
        data: {
            email: 'charlie@example.com',
            password: pass,
            firstName: 'Charlie',
            lastName: 'Cycler',
            dateOfBirth: new Date('1992-09-21'),
            gender: 'OTHER',
            fitnessLevel: 'BEGINNER',
            interests: ['CYCLING', 'RUNNING'] as any,
            latitude: 52.514,
            longitude: 13.39,
            city: 'Berlin',
            country: 'Germany',
            bio: 'Building endurance and looking for relaxed weekday training partners.',
            isVerified: true,
        },
    });

    await prisma.activity.createMany({
        data: [
            {
                userId: alice.id,
                type: 'RUNNING',
                title: 'Morning 5k',
                notes: 'Easy pace, ideal for a conversation run.',
                startsAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
                durationMin: 30,
                intensity: 'MEDIUM',
            },
            {
                userId: alice.id,
                type: 'GYM',
                title: 'Leg day',
                notes: 'Squat-focused workout with a short warmup.',
                startsAt: new Date(Date.now() + 1000 * 60 * 60 * 30),
                durationMin: 60,
                intensity: 'HIGH',
            },
            {
                userId: charlie.id,
                type: 'CYCLING',
                title: 'Sunset recovery ride',
                notes: 'Relaxed 45-minute spin around the city.',
                startsAt: new Date(Date.now() + 1000 * 60 * 60 * 18),
                durationMin: 45,
                intensity: 'LOW',
            },
        ],
    });

    console.log('Seeded users:', alice.email, bob.email, charlie.email);
}

main().catch(e => {
    console.error(e);
    process.exit(1);
}).finally(async () => {
    await prisma.$disconnect();
});
