// prisma/seed.ts
import { prisma } from '../src/db/prisma.js';
import { hashPassword } from '../src/utils/hashPassword.js';

async function main() {
    console.log('Seeding…');
    // clear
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
            fitnessLevel: 'BEGINNER',
            interests: ['Running', 'Yoga'] as any,
            latitude: 52.52,
            longitude: 13.405,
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
            interests: ['Strength'] as any,
            latitude: 48.137,
            longitude: 11.575,
            isVerified: false,
        },
    });

    await prisma.activity.createMany({
        data: [
            {
                userId: alice.id,
                type: 'RUN',
                title: 'Morning 5k',
                startsAt: new Date(),
                durationMin: 30,
                intensity: 'MEDIUM',
            },
            {
                userId: alice.id,
                type: 'GYM',
                title: 'Leg day',
                startsAt: new Date(),
                durationMin: 60,
                intensity: 'HIGH',
            },
        ],
    });

    console.log('Seeded users:', alice.email, bob.email);
}

main().catch(e => {
    console.error(e);
    process.exit(1);
}).finally(async () => {
    await prisma.$disconnect();
});
