// src/routes/matches.ts
import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { findUserById } from '../models/User.js';

const router = Router();

/* ------------ Schemas ------------ */

const suggestionsQuerySchema = z.object({
    radiusKm: z.coerce.number().positive().max(200).default(25),
    type: z.string().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
});

/* ------------ Helpers ------------ */

function latLngBounds(lat: number, lng: number, radiusKm: number) {
    const dLat = radiusKm / 111; // ~111km per degree latitude
    const dLng = radiusKm / (111 * Math.cos((lat * Math.PI) / 180) || 1);

    return {
        minLat: lat - dLat,
        maxLat: lat + dLat,
        minLng: lng - dLng,
        maxLng: lng + dLng,
    };
}

// Keep activity shape consistent with /api/activities
const activitySelect = {
    id: true,
    userId: true,
    type: true,
    title: true,
    notes: true,
    startsAt: true,
    durationMin: true,
    intensity: true,
    createdAt: true,
    updatedAt: true,
    acceptedByUserId: true,
    canceledAt: true,
} satisfies Prisma.ActivitySelect;

/* ------------ Routes ------------ */

/**
 * GET /api/matches/suggestions
 *
 * Returns nearby, open activities for the current (verified) user:
 * - not created by me
 * - not accepted yet
 * - not canceled
 * - startsAt in the future
 * - creator located within radiusKm of my location
 * - optional filter by type
 *
 * Response: { suggestions: Activity[] }
 */
router.get('/suggestions', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const parsed = suggestionsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Invalid query',
            details: parsed.error.flatten(),
        });
    }

    const { radiusKm, type, limit } = parsed.data;

    const me = await findUserById(req.user.id);
    if (!me) {
        return res.status(404).json({ error: 'User not found' });
    }
    if (!me.isVerified) {
        return res.status(403).json({ error: 'Email not verified' });
    }

    const lat = me.location?.latitude;
    const lng = me.location?.longitude;

    // Require a meaningful location to avoid suggesting from (0,0) ocean
    if (
        typeof lat !== 'number' ||
        typeof lng !== 'number' ||
        (lat === 0 && lng === 0)
    ) {
        return res
            .status(400)
            .json({ error: 'Please set your location to get suggestions' });
    }

    const now = new Date();
    const { minLat, maxLat, minLng, maxLng } = latLngBounds(lat, lng, radiusKm);

    const where: Prisma.ActivityWhereInput = {
        userId: { not: me.id },
        acceptedByUserId: null,
        canceledAt: null,
        startsAt: { gte: now },
        user: {
            latitude: { gte: minLat, lte: maxLat },
            longitude: { gte: minLng, lte: maxLng },
        },
    };

    if (type) {
        where.type = type;
    }

    const suggestions = await prisma.activity.findMany({
        where,
        select: activitySelect,
        orderBy: { startsAt: 'asc' },
        take: limit,
    });

    res.json({ suggestions });
});

export default router;
