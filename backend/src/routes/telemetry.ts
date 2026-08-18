import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { safeTrackTelemetryEvent } from '../services/telemetry.js';

const router = Router();

const metadataValueSchema = z.union([
    z.string().max(300),
    z.number(),
    z.boolean(),
    z.null(),
]);

const createTelemetrySchema = z.object({
    eventType: z
        .string()
        .trim()
        .min(2)
        .max(64)
        .regex(/^[a-z0-9_]+$/, 'Event type must use lowercase snake_case'),
    activityId: z.string().uuid().optional(),
    metadata: z.record(z.string(), metadataValueSchema).optional(),
});

router.post('/', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user?.id) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const parsed = createTelemetrySchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: parsed.error.flatten(),
        });
    }

    const { eventType, activityId, metadata } = parsed.data;

    void safeTrackTelemetryEvent({
        eventType,
        userId: req.user.id,
        ...(activityId ? { activityId } : {}),
        ...(metadata ? { metadata } : {}),
    });

    return res.status(202).json({ ok: true });
});

export default router;
