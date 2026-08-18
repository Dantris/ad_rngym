import { Router } from 'express';
import { prisma } from '../db/prisma.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import {
    findUserById,
    listUsers,
    sanitizeUser,
    updateUser,
    type UserWithPassword,
} from '../models/User.js';
import { FitnessLevel } from '@fitpartner/shared';
import { z } from 'zod';
import {
    deleteProfileImageFromUrl,
    uploadProfileImage,
} from '../utils/uploadImage.js';
import {
    safeTrackTelemetryEvent,
    TELEMETRY_EVENTS,
} from '../services/telemetry.js';
import { comparePassword } from '../utils/hashPassword.js';
import {
    clampDiscoveryRadiusKm,
    MAX_DISCOVERY_RADIUS_KM,
    normalizeActivityTypePreferences,
} from '../services/discovery.js';

const router = Router();

/* ------------ Schemas ------------ */

const listQuery = z.object({
    page: z.coerce.number().min(1).default(1),
    pageSize: z.coerce.number().min(1).max(100).default(20),
    q: z.string().trim().max(100).optional(),
});

const profilePictureSchema = z
    .string()
    .trim()
    .refine(
        (value) =>
            value.length === 0 ||
            value.startsWith('http://') ||
            value.startsWith('https://'),
        {
            message: 'Profile picture must be an image URL.',
        },
    )
    .refine((value) => value.length <= 1_500_000, {
        message: 'Profile picture is too large.',
    });

const profilePicturesSchema = z
    .array(profilePictureSchema)
    .max(5, { message: 'You can save up to 5 profile photos.' });

// IMPORTANT: in your model, profilePicture is a string (later you coerce to null),
// so here we keep it a string to avoid TS `"string | null"` mismatch.
const updateMeSchema = z.object({
    firstName: z.string().min(1).optional(),
    lastName: z.string().min(1).optional(),
    bio: z.string().max(500).optional(),
    fitnessLevel: z.nativeEnum(FitnessLevel).optional(),
    interests: z.array(z.string()).optional(),
    discoveryRadiusKm: z.number().int().min(1).max(MAX_DISCOVERY_RADIUS_KM).optional(),
    location: z
        .object({
            latitude: z.number().gte(-90).lte(90),
            longitude: z.number().gte(-180).lte(180),
            address: z.string().optional(),
            city: z.string().optional(),
            country: z.string().optional(),
        })
        .optional(),
    profilePicture: profilePictureSchema.optional(),
    profilePictures: profilePicturesSchema.optional(),
});

// convenience just for location
const locationOnlySchema = z.object({
    latitude: z.number().gte(-90).lte(90),
    longitude: z.number().gte(-180).lte(180),
    address: z.string().optional(),
    city: z.string().optional(),
    country: z.string().optional(),
});

const uploadProfilePictureSchema = z.object({
    imageData: z
        .string()
        .trim()
        .startsWith('data:image/', {
            message: 'Profile photo must be image data.',
        }),
});

const uploadProfilePhotoSlotSchema = uploadProfilePictureSchema.extend({
    slot: z.number().int().min(0).max(4),
});

const deleteAccountSchema = z.object({
    password: z.string().min(1),
});

// remove keys present with value `undefined`
function stripUndefined<T extends Record<string, unknown>>(obj: T) {
    return Object.fromEntries(
        Object.entries(obj).filter(([, v]) => v !== undefined)
    ) as {
            [K in keyof T as T[K] extends undefined ? never : K]: Exclude<T[K], undefined>;
        };
}

/**
 * Only these keys are allowed to reach updateUser (this mirrors your model update)
 */
type AllowedUpdateKeys =
    | 'firstName'
    | 'lastName'
    | 'bio'
    | 'fitnessLevel'
    | 'interests'
    | 'discoveryRadiusKm'
    | 'location'
    | 'profilePicture'
    | 'profilePictures'
    | 'isVerified';

type UpdatePayload = Partial<Pick<UserWithPassword, AllowedUpdateKeys>>;

function getNormalizedProfilePhotos(user: UserWithPassword) {
    if (Array.isArray((user as any).profilePictures)) {
        return ((user as any).profilePictures as unknown[])
            .filter((value): value is string => typeof value === 'string' && value.length > 0)
            .slice(0, 5);
    }

    return user.profilePicture ? [user.profilePicture] : [];
}

function syncProfilePhotos(
    currentPhotos: string[],
    slot: number,
    nextUrl?: string | null,
) {
    const nextPhotos = currentPhotos.slice(0, 5);

    if (nextUrl) {
        nextPhotos[slot] = nextUrl;
    } else if (slot < nextPhotos.length) {
        nextPhotos.splice(slot, 1);
    }

    return nextPhotos
        .filter((value): value is string => typeof value === 'string' && value.length > 0)
        .slice(0, 5);
}

/* ------------ Routes ------------ */

/** GET /api/users (list) */
router.get('/', requireAuth, async (req, res) => {
    const { page, pageSize, q } = listQuery.parse(req.query);
    const params = q === undefined ? { page, pageSize } : { page, pageSize, q };
    const { users, total } = await listUsers(params);

    res.json({
        users: users.map(sanitizeUser),
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
    });
});

/** GET /api/users/me */
router.get('/me', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });
    const u = await findUserById(req.user.id);
    if (!u) return res.status(404).json({ error: 'User not found' });
    res.json({ user: sanitizeUser(u) });
});

/** GET /api/users/:id */
router.get('/:id', requireAuth, async (req, res) => {
    const { id } = req.params as { id: string };
    const u = await findUserById(id);
    if (!u) return res.status(404).json({ error: 'User not found' });
    res.json({ user: sanitizeUser(u) });
});

/** POST /api/users/me/profile-picture */
router.post('/me/profile-picture', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });

    const parsed = uploadProfilePictureSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    const existingUser = await findUserById(req.user.id);
    if (!existingUser) return res.status(404).json({ error: 'User not found' });

    try {
        const currentPhotos = getNormalizedProfilePhotos(existingUser);
        const upload = await uploadProfileImage({
            userId: req.user.id,
            imageData: parsed.data.imageData,
            ...(currentPhotos[0]
                ? { previousUrl: currentPhotos[0] }
                : {}),
        });

        const nextPhotos = syncProfilePhotos(currentPhotos, 0, upload.publicUrl);

        const updated = await updateUser(req.user.id, {
            profilePicture: upload.publicUrl,
            profilePictures: nextPhotos,
        });
        if (!updated) return res.status(404).json({ error: 'User not found' });

        void safeTrackTelemetryEvent({
            eventType: TELEMETRY_EVENTS.profilePhotoUploaded,
            userId: req.user.id,
        });

        return res.json({ user: sanitizeUser(updated) });
    } catch (error: any) {
        void safeTrackTelemetryEvent({
            eventType: TELEMETRY_EVENTS.profilePhotoUploadFailed,
            userId: req.user.id,
            metadata: {
                reason:
                    typeof error?.message === 'string'
                        ? error.message.slice(0, 200)
                        : 'unknown_upload_error',
            },
        });

        return res.status(400).json({
            error: error?.message || 'Could not upload profile picture',
        });
    }
});

/** POST /api/users/me/profile-photos */
router.post('/me/profile-photos', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });

    const parsed = uploadProfilePhotoSlotSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    const existingUser = await findUserById(req.user.id);
    if (!existingUser) return res.status(404).json({ error: 'User not found' });

    const currentPhotos = getNormalizedProfilePhotos(existingUser);
    const previousUrl = currentPhotos[parsed.data.slot];

    try {
        const upload = await uploadProfileImage({
            userId: req.user.id,
            imageData: parsed.data.imageData,
            ...(previousUrl ? { previousUrl } : {}),
        });

        const nextPhotos = syncProfilePhotos(
            currentPhotos,
            parsed.data.slot,
            upload.publicUrl,
        );

        const updated = await updateUser(req.user.id, {
            profilePictures: nextPhotos,
        });
        if (!updated) return res.status(404).json({ error: 'User not found' });

        void safeTrackTelemetryEvent({
            eventType: TELEMETRY_EVENTS.profilePhotoUploaded,
            userId: req.user.id,
            metadata: { slot: parsed.data.slot },
        });

        return res.json({ user: sanitizeUser(updated) });
    } catch (error: any) {
        void safeTrackTelemetryEvent({
            eventType: TELEMETRY_EVENTS.profilePhotoUploadFailed,
            userId: req.user.id,
            metadata: {
                slot: parsed.data.slot,
                reason:
                    typeof error?.message === 'string'
                        ? error.message.slice(0, 200)
                        : 'unknown_upload_error',
            },
        });

        return res.status(400).json({
            error: error?.message || 'Could not upload profile photo',
        });
    }
});

/** DELETE /api/users/me/profile-picture */
router.delete('/me/profile-picture', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });

    const existingUser = await findUserById(req.user.id);
    if (!existingUser) return res.status(404).json({ error: 'User not found' });

    const currentPhotos = getNormalizedProfilePhotos(existingUser);

    try {
        await deleteProfileImageFromUrl(currentPhotos[0] || existingUser.profilePicture);
    } catch (error) {
        console.warn('[PROFILE_PHOTO] delete failed', error);
    }

    const nextPhotos = syncProfilePhotos(currentPhotos, 0, null);

    const updated = await updateUser(req.user.id, {
        profilePicture: '',
        profilePictures: nextPhotos,
    });
    if (!updated) return res.status(404).json({ error: 'User not found' });

    return res.json({ user: sanitizeUser(updated) });
});

/** DELETE /api/users/me/profile-photos/:slot */
router.delete('/me/profile-photos/:slot', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });

    const slot = Number(req.params.slot);
    if (!Number.isInteger(slot) || slot < 0 || slot > 4) {
        return res.status(400).json({ error: 'Invalid photo slot' });
    }

    const existingUser = await findUserById(req.user.id);
    if (!existingUser) return res.status(404).json({ error: 'User not found' });

    const currentPhotos = getNormalizedProfilePhotos(existingUser);
    const previousUrl = currentPhotos[slot];

    if (previousUrl) {
        try {
            await deleteProfileImageFromUrl(previousUrl);
        } catch (error) {
            console.warn('[PROFILE_PHOTO] delete failed', error);
        }
    }

    const nextPhotos = syncProfilePhotos(currentPhotos, slot, null);

    const updated = await updateUser(req.user.id, {
        profilePictures: nextPhotos,
    });
    if (!updated) return res.status(404).json({ error: 'User not found' });

    return res.json({ user: sanitizeUser(updated) });
});

/** PATCH /api/users/me */
router.patch('/me', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });

    const parsed = updateMeSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    const {
        location,
        profilePicture,
        profilePictures,
        interests,
        discoveryRadiusKm,
        ...rest
    } = parsed.data;

    // Build updates exactly in the shape updateUser expects.
    const updates: UpdatePayload = stripUndefined({
        ...rest,
        ...(interests !== undefined
            ? { interests: normalizeActivityTypePreferences(interests) }
            : {}),
        ...(discoveryRadiusKm !== undefined
            ? {
                  discoveryRadiusKm:
                      clampDiscoveryRadiusKm(discoveryRadiusKm),
              }
            : {}),
        // only include profilePicture if provided AND it's a string
        ...(typeof profilePicture === 'string'
            ? { profilePicture }
            : {}),
        ...(profilePictures ? { profilePictures } : {}),
        ...(location
            ? {
                // your model's location shape:
                location: stripUndefined({
                    latitude: location.latitude,
                    longitude: location.longitude,
                    address: location.address,
                    city: location.city,
                    country: location.country,
                }) as UserWithPassword['location'],
            }
            : {}),
    });

    const updated = await updateUser(req.user.id, updates);
    if (!updated) return res.status(404).json({ error: 'User not found' });

    res.json({ user: sanitizeUser(updated) });
});

/** PATCH /api/users/me/location */
router.patch('/me/location', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });

    const parsed = locationOnlySchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    const updates: UpdatePayload = {
        location: stripUndefined({
            latitude: parsed.data.latitude,
            longitude: parsed.data.longitude,
            address: parsed.data.address,
            city: parsed.data.city,
            country: parsed.data.country,
        }) as UserWithPassword['location'],
    };

    const updated = await updateUser(req.user.id, updates);
    if (!updated) return res.status(404).json({ error: 'User not found' });

    res.json({ user: sanitizeUser(updated) });
});

/** DELETE /api/users/me */
router.delete('/me', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });

    const parsed = deleteAccountSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    const existingUser = await findUserById(req.user.id);
    if (!existingUser) return res.status(404).json({ error: 'User not found' });

    const isPasswordValid = await comparePassword(
        parsed.data.password,
        existingUser.password,
    );
    if (!isPasswordValid) {
        return res.status(400).json({ error: 'Password is incorrect' });
    }

    try {
        await deleteProfileImageFromUrl(existingUser.profilePicture);
    } catch (error) {
        console.warn('[ACCOUNT_DELETE] profile photo delete failed', error);
    }

    await prisma.$transaction(async (tx) => {
        await tx.activity.updateMany({
            where: {
                acceptedByUserId: existingUser.id,
                userId: { not: existingUser.id },
            },
            data: {
                acceptedByUserId: null,
                confirmedStartsAt: null,
                meetingPoint: null,
                meetingNotes: null,
                creatorOutcome: null,
                acceptedOutcome: null,
                creatorCheckInStatus: null,
                creatorCheckInAt: null,
                acceptedCheckInStatus: null,
                acceptedCheckInAt: null,
            },
        });

        await tx.activity.deleteMany({
            where: {
                userId: existingUser.id,
            },
        });

        await tx.user.delete({
            where: { id: existingUser.id },
        });
    });

    return res.json({ ok: true });
});

export default router;
