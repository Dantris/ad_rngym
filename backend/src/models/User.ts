import type { User as SharedUser } from '@fitpartner/shared';
import { Gender, FitnessLevel } from '@fitpartner/shared';
import { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';

// What you return externally
export type User = SharedUser & {
    profilePictures?: string[];
};

// Internal (DB) includes password hash
export interface UserWithPassword extends Omit<User, 'location'> {
    password: string;
    location: { latitude: number; longitude: number; address?: string; city?: string; country?: string };
    profilePictures?: string[];
}

// Create
export const createUser = async (userData: {
    email: string;
    password: string; // hashed
    firstName: string;
    lastName: string;
    dateOfBirth: Date;
    gender: Gender;
}): Promise<UserWithPassword> => {
    const created = await prisma.user.create({
        data: {
            email: userData.email,
            password: userData.password,
            firstName: userData.firstName,
            lastName: userData.lastName,
            dateOfBirth: userData.dateOfBirth,
            gender: userData.gender,
            fitnessLevel: FitnessLevel.BEGINNER,
            interests: [],     // JSON array
            latitude: 0,
            longitude: 0,
            profilePictures: [],
            discoveryRadiusKm: 25,
            isVerified: false,
        },
    });

    return mapDbToModel(created);
};

// Finders
export const findUserByEmail = async (email: string): Promise<UserWithPassword | undefined> => {
    const u = await prisma.user.findUnique({ where: { email } });
    return u ? mapDbToModel(u) : undefined;
};

export const findUserById = async (id: string): Promise<UserWithPassword | undefined> => {
    const u = await prisma.user.findUnique({ where: { id } });
    return u ? mapDbToModel(u) : undefined;
};

export const getAllUsers = async (): Promise<UserWithPassword[]> => {
    const all = await prisma.user.findMany();
    return all.map(mapDbToModel);
};

export const updateUser = async (
    id: string,
    updates: Partial<
        Pick<
            UserWithPassword,
            'firstName' | 'lastName' | 'bio' | 'fitnessLevel' | 'interests' | 'location' | 'profilePicture' | 'profilePictures' | 'isVerified'
            | 'discoveryRadiusKm'
        >
    >
): Promise<UserWithPassword | undefined> => {
    try {
        const data: Prisma.UserUpdateInput = {};

        // Scalars – only set when provided
        if (updates.firstName !== undefined) data.firstName = updates.firstName;
        if (updates.lastName !== undefined) data.lastName = updates.lastName;
        if (updates.bio !== undefined) data.bio = updates.bio ?? null; // nullable column
        if (updates.fitnessLevel !== undefined) data.fitnessLevel = updates.fitnessLevel;
        if (updates.profilePicture !== undefined) {
            // Treat "" as a request to clear the picture
            data.profilePicture =
                updates.profilePicture.trim() === '' ? null : updates.profilePicture;
        }
        if (updates.profilePictures !== undefined) {
            const photoList = Array.isArray(updates.profilePictures)
                ? updates.profilePictures
                : [];
            const cleanedPhotos = photoList
                .map((photo) => photo.trim())
                .filter(Boolean)
                .slice(0, 5);

            data.profilePictures = { set: cleanedPhotos };
            data.profilePicture = cleanedPhotos[0] ?? null;
        }
        if (updates.discoveryRadiusKm !== undefined) {
            data.discoveryRadiusKm = updates.discoveryRadiusKm;
        }
        if (updates.isVerified !== undefined) data.isVerified = updates.isVerified;
        // interests is JSON in DB; accept string[]
        if (updates.interests !== undefined) {
            data.interests = updates.interests; // Prisma will store as Json
        }

        // location fields – only set provided keys
        if (updates.location !== undefined) {
            const loc = updates.location;
            if (loc.latitude !== undefined) data.latitude = loc.latitude;
            if (loc.longitude !== undefined) data.longitude = loc.longitude;
            if (loc.address !== undefined) data.address = loc.address ?? null; // nullable
            if (loc.city !== undefined) data.city = loc.city ?? null;           // nullable
            if (loc.country !== undefined) data.country = loc.country ?? null;  // nullable
        }

        const u = await prisma.user.update({
            where: { id },
            data,
        });

        return mapDbToModel(u);
    } catch {
        return undefined;
    }
};

// Sanitize
export const sanitizeUser = (u: UserWithPassword): User => {
    const { password, ...rest } = u;
    return rest;
};

// Mapper from Prisma to your shared shape
function mapDbToModel(db: any): UserWithPassword {
    // interests JSON → string[]
    const interestsArray: string[] = Array.isArray(db.interests)
        ? db.interests.filter((x: unknown) => typeof x === 'string')
        : [];

    const base = {
        id: db.id,
        email: db.email,
        password: db.password,
        firstName: db.firstName,
        lastName: db.lastName,
        dateOfBirth: db.dateOfBirth,
        gender: db.gender as Gender,
        fitnessLevel: db.fitnessLevel as FitnessLevel,
        interests: interestsArray,
        discoveryRadiusKm: db.discoveryRadiusKm ?? 25,
        location: {
            latitude: db.latitude,
            longitude: db.longitude,
            // include only if non-null (avoid assigning undefined under exactOptionalPropertyTypes)
            ...(db.address !== null ? { address: db.address as string } : {}),
            ...(db.city !== null ? { city: db.city as string } : {}),
            ...(db.country !== null ? { country: db.country as string } : {}),
        },
        isVerified: db.isVerified,
        createdAt: db.createdAt,
        updatedAt: db.updatedAt,
    } as UserWithPassword;

    // attach optional fields only when non-null
    if (db.profilePicture !== null) (base as any).profilePicture = db.profilePicture as string;
    if (Array.isArray(db.profilePictures) && db.profilePictures.length > 0) {
        (base as any).profilePictures = db.profilePictures.filter(
            (value: unknown) => typeof value === 'string' && value.length > 0,
        ) as string[];
    }
    if (db.bio !== null) (base as any).bio = db.bio as string;

    return base;
}


export async function listUsers(params: { page: number; pageSize: number; q?: string }) {
    const { page, pageSize } = params;
    const q = params.q?.trim();

    let where: Prisma.UserWhereInput = {};
    if (q && q.length) {
        const ors: Prisma.UserWhereInput[] = [
            { firstName: { contains: q } },
            { lastName: { contains: q } },
            { email: { contains: q } },
        ];
        where = { OR: ors };
    }

    const [rows, total] = await Promise.all([
        prisma.user.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * pageSize,
            take: pageSize,
        }),
        prisma.user.count({ where }),
    ]);

    return { users: rows.map(mapDbToModel), total };
}

// For tests: clear table
export async function __resetUsersForTests() {
    await prisma.user.deleteMany({});
}
