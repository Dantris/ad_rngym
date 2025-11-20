// src/models/Activity.ts
import { prisma } from '../db/prisma.js';
import type { Prisma } from '@prisma/client';

export interface ActivityInput {
    type: string;
    title: string;
    notes?: string;
    startsAt: Date;
    durationMin: number;
    intensity?: string;
}

export interface Activity {
    id: string;
    userId: string;
    type: string;
    title: string;
    // With exactOptionalPropertyTypes, do NOT assign `undefined` to this.
    // Either include a string value, or omit the property entirely.
    notes?: string;
    startsAt: Date;
    durationMin: number;
    // Same rule as `notes`.
    intensity?: string;
    createdAt: Date;
    updatedAt: Date;
}

// Build the API shape without ever assigning `undefined` to optional fields.
function mapDbToActivity(db: {
    id: string;
    userId: string;
    type: string;
    title: string;
    notes: string | null;
    startsAt: Date;
    durationMin: number;
    intensity: string | null;
    createdAt: Date;
    updatedAt: Date;
}): Activity {
    const base: Omit<Activity, 'notes' | 'intensity'> & Partial<Pick<Activity, 'notes' | 'intensity'>> = {
        id: db.id,
        userId: db.userId,
        type: db.type,
        title: db.title,
        startsAt: db.startsAt,
        durationMin: db.durationMin,
        createdAt: db.createdAt,
        updatedAt: db.updatedAt,
    };

    if (db.notes !== null) base.notes = db.notes;           // include only if non-null
    if (db.intensity !== null) base.intensity = db.intensity;

    return base as Activity;
}

export async function createActivity(userId: string, data: ActivityInput): Promise<Activity> {
    const created = await prisma.activity.create({
        data: {
            userId,
            type: data.type,
            title: data.title,
            notes: data.notes ?? null,          // store null when absent
            startsAt: data.startsAt,
            durationMin: data.durationMin,
            intensity: data.intensity ?? null,  // store null when absent
        },
    });
    return mapDbToActivity(created);
}

export async function listMyActivities(params: {
    userId: string;
    page: number;
    pageSize: number;
    from?: Date;
    to?: Date;
    type?: string;
}): Promise<{ activities: Activity[]; total: number }> {
    const { userId, page, pageSize, from, to, type } = params;

    const where: Prisma.ActivityWhereInput = { userId };
    if (type) where.type = type;
    if (from || to) {
        where.startsAt = {};
        if (from) where.startsAt.gte = from;
        if (to) where.startsAt.lte = to;
    }

    const [rows, total] = await Promise.all([
        prisma.activity.findMany({
            where,
            orderBy: { startsAt: 'desc' },
            skip: (page - 1) * pageSize,
            take: pageSize,
        }),
        prisma.activity.count({ where }),
    ]);

    return { activities: rows.map(mapDbToActivity), total };
}

export async function getMyActivityById(userId: string, id: string): Promise<Activity | undefined> {
    const row = await prisma.activity.findUnique({ where: { id } });
    if (!row || row.userId !== userId) return undefined;
    return mapDbToActivity(row);
}

export async function updateMyActivity(
    userId: string,
    id: string,
    updates: Partial<ActivityInput>
): Promise<Activity | undefined> {
    const existing = await prisma.activity.findUnique({ where: { id } });
    if (!existing || existing.userId !== userId) return undefined;

    // Build a Prisma-friendly update object: omit keys that are not provided.
    const data: Prisma.ActivityUpdateInput = {};
    if (updates.type !== undefined) data.type = updates.type;
    if (updates.title !== undefined) data.title = updates.title;
    if (updates.startsAt !== undefined) data.startsAt = updates.startsAt;
    if (updates.durationMin !== undefined) data.durationMin = updates.durationMin;

    // For nullable columns, translate (provided) undefined vs null correctly:
    // - if key not provided => omit
    // - if provided as string => set string
    // - if provided explicitly as empty/clear => set null (caller can send empty string or null; here we handle `undefined` only)
    if (updates.notes !== undefined) data.notes = updates.notes ?? null;
    if (updates.intensity !== undefined) data.intensity = updates.intensity ?? null;

    const updated = await prisma.activity.update({
        where: { id },
        data,
    });

    return mapDbToActivity(updated);
}

export async function deleteMyActivity(userId: string, id: string): Promise<boolean> {
    const existing = await prisma.activity.findUnique({ where: { id } });
    if (!existing || existing.userId !== userId) return false;

    await prisma.activity.delete({ where: { id } });
    return true;
}
