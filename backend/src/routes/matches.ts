// src/routes/matches.ts
import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { findUserById } from '../models/User.js';
import { getExcludedUserIdsForSafety } from '../services/safety.js';
import { getTrustSummaryMap } from '../services/trust.js';
import {
    buildActivityTypeWhere,
    buildRadiusSteps,
    clampDiscoveryRadiusKm,
    hasMeaningfulLocation,
    MAX_DISCOVERY_RADIUS_KM,
    normalizeActivityTypePreferences,
} from '../services/discovery.js';

const router = Router();

/* ------------ Schemas ------------ */

const suggestionsQuerySchema = z.object({
    radiusKm: z.coerce.number().positive().max(MAX_DISCOVERY_RADIUS_KM).optional(),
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

function toRadians(value: number) {
    return (value * Math.PI) / 180;
}

function distanceKmBetween(
    aLat: number,
    aLng: number,
    bLat: number,
    bLng: number,
) {
    const earthRadiusKm = 6371;
    const dLat = toRadians(bLat - aLat);
    const dLng = toRadians(bLng - aLng);

    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);

    const a =
        sinLat * sinLat +
        Math.cos(toRadians(aLat)) *
            Math.cos(toRadians(bLat)) *
            sinLng *
            sinLng;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return earthRadiusKm * c;
}

function getAge(dateOfBirth: Date) {
    const today = new Date();
    let age = today.getFullYear() - dateOfBirth.getFullYear();
    const hasBirthdayPassed =
        today.getMonth() > dateOfBirth.getMonth() ||
        (today.getMonth() === dateOfBirth.getMonth() &&
            today.getDate() >= dateOfBirth.getDate());

    if (!hasBirthdayPassed) {
        age -= 1;
    }

    return age;
}

function formatActivityType(type: string) {
    return type
        .toLowerCase()
        .split('_')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

// Keep activity shape consistent with /api/activities
const suggestionSelect = {
    id: true,
    userId: true,
    type: true,
    title: true,
    notes: true,
    startsAt: true,
    visibilityRadiusKm: true,
    isFlexibleSchedule: true,
    durationMin: true,
    maxParticipants: true,
    intensity: true,
    createdAt: true,
    updatedAt: true,
    acceptedByUserId: true,
    canceledAt: true,
    user: {
        select: {
            id: true,
            firstName: true,
            lastName: true,
            dateOfBirth: true,
            fitnessLevel: true,
            bio: true,
            profilePicture: true,
            profilePictures: true,
            city: true,
            country: true,
            latitude: true,
            longitude: true,
        },
    },
} satisfies Prisma.ActivitySelect;

type SuggestionContext = {
    state: 'ready' | 'needs_location' | 'needs_verification' | 'empty';
    requestedRadiusKm: number;
    usedRadiusKm: number;
    searchExpanded: boolean;
    totalSuggestions: number;
    headline: string;
    message: string;
    action: 'none' | 'refresh' | 'open_profile' | 'clear_filters';
    nearestSuggestionDistanceKm?: number;
};

type SuggestionItem = {
    activityId: string;
    title: string;
    type: string;
    notes: string | null;
    startsAt: Date;
    isFlexibleSchedule: boolean;
    durationMin: number;
    maxParticipants: number;
    intensity: string | null;
    creator: {
        id: string;
        firstName: string;
        lastName: string;
        age: number;
        fitnessLevel: string;
        bio: string | null;
        profilePicture: string | null;
        profilePictures: string[];
        city: string | null;
        country: string | null;
        trust: {
            averageRating: number | null;
            reviewCount: number;
            completedSessions: number;
        };
    };
    distanceKm: number;
    locationLabel: string;
};

async function fetchSuggestionsWithinRadius(params: {
    meId: string;
    lat: number;
    lng: number;
    radiusKm: number;
    excludedUserIds: string[];
    typeWhere?: Prisma.ActivityWhereInput['type'];
    limit: number;
    now: Date;
}): Promise<SuggestionItem[]> {
    const { meId, lat, lng, radiusKm, excludedUserIds, typeWhere, limit, now } =
        params;
    const { minLat, maxLat, minLng, maxLng } = latLngBounds(lat, lng, radiusKm);

    const where: Prisma.ActivityWhereInput = {
        userId: {
            notIn: [meId, ...excludedUserIds],
        },
        acceptedByUserId: null,
        canceledAt: null,
        startsAt: { gte: now },
        interests: {
            none: {
                userId: meId,
            },
        },
        user: {
            latitude: { gte: minLat, lte: maxLat },
            longitude: { gte: minLng, lte: maxLng },
        },
        ...(typeWhere !== undefined ? { type: typeWhere } : {}),
    };

    const candidates = await prisma.activity.findMany({
        where,
        select: suggestionSelect,
        orderBy: { startsAt: 'asc' },
        take: Math.max(limit * 8, 60),
    });

    const trustMap = await getTrustSummaryMap(
        candidates.map((activity) => activity.user.id),
    );

    return candidates
        .map((activity) => {
            const distanceKm = distanceKmBetween(
                lat,
                lng,
                activity.user.latitude,
                activity.user.longitude,
            );
            if (
                distanceKm > radiusKm ||
                distanceKm > activity.visibilityRadiusKm
            ) {
                return null;
            }
            const trust =
                trustMap.get(activity.user.id) ?? {
                    averageRating: null,
                    reviewCount: 0,
                    completedSessions: 0,
                };

            return {
                activityId: activity.id,
                title: activity.title,
                type: activity.type,
                notes: activity.notes,
                startsAt: activity.startsAt,
                isFlexibleSchedule: activity.isFlexibleSchedule,
                durationMin: activity.durationMin,
                maxParticipants: activity.maxParticipants,
                intensity: activity.intensity,
                creator: {
                    id: activity.user.id,
                    firstName: activity.user.firstName,
                    lastName: activity.user.lastName,
                    age: getAge(activity.user.dateOfBirth),
                    fitnessLevel: activity.user.fitnessLevel,
                    bio: activity.user.bio,
                    profilePicture: activity.user.profilePicture,
                    profilePictures: activity.user.profilePictures,
                    city: activity.user.city,
                    country: activity.user.country,
                    trust,
                },
                distanceKm: Number(distanceKm.toFixed(1)),
                locationLabel:
                    [activity.user.city, activity.user.country]
                        .filter(Boolean)
                        .join(', ') || `${Number(distanceKm.toFixed(1))} km away`,
            };
        })
        .filter((activity): activity is SuggestionItem => activity !== null)
        .sort((a, b) => {
            if (a.distanceKm !== b.distanceKm) {
                return a.distanceKm - b.distanceKm;
            }

            return a.startsAt.getTime() - b.startsAt.getTime();
        })
        .slice(0, limit);
}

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
 * Response: { suggestions: MatchSuggestion[] }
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
    const fallbackRadiusKm = clampDiscoveryRadiusKm(
        radiusKm ?? me.discoveryRadiusKm,
    );
    if (!me.isVerified) {
        const context: SuggestionContext = {
            state: 'needs_verification',
            requestedRadiusKm: fallbackRadiusKm,
            usedRadiusKm: fallbackRadiusKm,
            searchExpanded: false,
            totalSuggestions: 0,
            headline: 'Verify your email to unlock discovery',
            message:
                'Once your email is verified, we will start showing nearby training partners here.',
            action: 'refresh',
        };

        return res.json({ suggestions: [], context });
    }

    const lat = me.location?.latitude;
    const lng = me.location?.longitude;

    // Require a meaningful location to avoid suggesting from (0,0) ocean
    if (!hasMeaningfulLocation(lat, lng)) {
        const context: SuggestionContext = {
            state: 'needs_location',
            requestedRadiusKm: fallbackRadiusKm,
            usedRadiusKm: fallbackRadiusKm,
            searchExpanded: false,
            totalSuggestions: 0,
            headline: 'Add your location to unlock discovery',
            message:
                'We use your area to show open sessions nearby, not sessions across the country.',
            action: 'open_profile',
        };

        return res.json({ suggestions: [], context });
    }

    const now = new Date();
    const preferredTypes = normalizeActivityTypePreferences(me.interests);
    const maxRadiusKm = clampDiscoveryRadiusKm(me.discoveryRadiusKm);
    const requestedRadiusKm = radiusKm
        ? Math.min(clampDiscoveryRadiusKm(radiusKm), maxRadiusKm)
        : maxRadiusKm;
    const radiusSteps = buildRadiusSteps({
        requestedRadiusKm,
        maxRadiusKm,
    });
    const excludedUserIds = await getExcludedUserIdsForSafety(me.id);
    const typeWhere = buildActivityTypeWhere({
        ...(type ? { requestedType: type } : {}),
        preferredTypes,
    });

    let suggestions: SuggestionItem[] = [];
    let usedRadiusKm = requestedRadiusKm;

    if (typeWhere !== '__never__') {
        for (const stepRadiusKm of radiusSteps) {
            usedRadiusKm = stepRadiusKm;
            suggestions = await fetchSuggestionsWithinRadius({
                meId: me.id,
                lat,
                lng,
                radiusKm: stepRadiusKm,
                excludedUserIds,
                limit,
                now,
                ...(typeWhere !== undefined ? { typeWhere } : {}),
            });

            if (suggestions.length > 0) {
                break;
            }
        }
    }

    if (suggestions.length === 0) {
        const context: SuggestionContext = {
            state: 'empty',
            requestedRadiusKm,
            usedRadiusKm,
            searchExpanded: usedRadiusKm > requestedRadiusKm,
            totalSuggestions: 0,
            headline: type
                ? `No ${formatActivityType(type)} sessions nearby yet`
                : 'No open sessions nearby yet',
            message: type
                ? `We checked up to ${usedRadiusKm} km. Clear the filter or try again a bit later.`
                : `We checked up to ${usedRadiusKm} km. Try again later when more people are looking for a partner.`,
            action: type ? 'clear_filters' : 'refresh',
        };

        return res.json({ suggestions: [], context });
    }

    const context: SuggestionContext = {
        state: 'ready',
        requestedRadiusKm,
        usedRadiusKm,
        searchExpanded: usedRadiusKm > requestedRadiusKm,
        totalSuggestions: suggestions.length,
        headline:
            usedRadiusKm > requestedRadiusKm
                ? 'Showing a wider discovery area'
                : 'Nearby sessions ready',
        message:
            usedRadiusKm > requestedRadiusKm
                ? `Nothing was open within ${requestedRadiusKm} km, so we widened the search to ${usedRadiusKm} km.`
                : 'Open sessions are sorted by distance so the closest options show up first.',
        action: 'none',
        ...(suggestions[0]?.distanceKm != null
            ? { nearestSuggestionDistanceKm: suggestions[0].distanceKm }
            : {}),
    };

    return res.json({ suggestions, context });
});

export default router;
