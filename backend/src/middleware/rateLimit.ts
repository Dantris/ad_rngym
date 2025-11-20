import rateLimit from 'express-rate-limit';

export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,  // 15 minutes
    max: 100,                   // 100 requests per IP
    standardHeaders: true,      // adds RateLimit-* headers
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
});
