import { Router } from 'express';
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

const router = Router();

/* ------------ Schemas ------------ */

const listQuery = z.object({
    page: z.coerce.number().min(1).default(1),
    pageSize: z.coerce.number().min(1).max(100).default(20),
    q: z.string().trim().max(100).optional(),
});

// IMPORTANT: in your model, profilePicture is a string (later you coerce to null),
// so here we keep it a string to avoid TS `"string | null"` mismatch.
const updateMeSchema = z.object({
    firstName: z.string().min(1).optional(),
    lastName: z.string().min(1).optional(),
    bio: z.string().max(500).optional(),
    fitnessLevel: z.nativeEnum(FitnessLevel).optional(),
    interests: z.array(z.string()).optional(),
    location: z
        .object({
            latitude: z.number().gte(-90).lte(90),
            longitude: z.number().gte(-180).lte(180),
            address: z.string().optional(),
            city: z.string().optional(),
            country: z.string().optional(),
        })
        .optional(),
    profilePicture: z.union([z.string().url(), z.literal('')]).optional(),
});

// convenience just for location
const locationOnlySchema = z.object({
    latitude: z.number().gte(-90).lte(90),
    longitude: z.number().gte(-180).lte(180),
    address: z.string().optional(),
    city: z.string().optional(),
    country: z.string().optional(),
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
    | 'location'
    | 'profilePicture'
    | 'isVerified';

type UpdatePayload = Partial<Pick<UserWithPassword, AllowedUpdateKeys>>;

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

    const { location, profilePicture, ...rest } = parsed.data;

    // Build updates exactly in the shape updateUser expects.
    const updates: UpdatePayload = stripUndefined({
        ...rest,
        // only include profilePicture if provided AND it's a string
        ...(typeof profilePicture === 'string'
            ? { profilePicture }
            : {}),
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

export default router;
