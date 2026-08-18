import type { Request, Response, NextFunction } from 'express';
import { config } from '../config/env.js';

function readAdminKey(req: Request) {
    const headerValue = req.header('x-admin-key');
    if (headerValue) {
        return headerValue.trim();
    }

    const queryValue =
        typeof req.query.key === 'string' ? req.query.key.trim() : '';
    return queryValue;
}

export function requireAdminKey(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    if (!config.adminPanelKey) {
        return res.status(503).json({
            error: 'Admin panel is not configured. Add ADMIN_PANEL_KEY to backend/.env.',
        });
    }

    const providedKey = readAdminKey(req);
    if (!providedKey || providedKey !== config.adminPanelKey) {
        return res.status(401).json({ error: 'Invalid admin key' });
    }

    return next();
}
