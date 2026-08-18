import rateLimit from 'express-rate-limit';

export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,  // 15 minutes
    max: 100,                   // 100 requests per IP
    standardHeaders: true,      // adds RateLimit-* headers
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
});

export const authCredentialLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    message: {
        error: 'Too many login attempts. Please wait a bit and try again.',
    },
});

export const authRefreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    message: {
        error: 'Too many session refresh attempts. Please try again later.',
    },
});

export const authRecoveryLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    message: {
        error: 'Too many account recovery attempts. Please try again later.',
    },
});

export const locationSearchLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    message: {
        error: 'Too many location searches. Please slow down and try again.',
    },
});
