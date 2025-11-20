import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';

import { config } from './config/env.js';
import { authLimiter } from './middleware/rateLimit.js';
import routes from './routes/index.js';
import { swaggerSpec } from './docs/swagger.js';
import debugRoutes from './routes/debug.js';
import messagesRoutes from './routes/messages.js';



export const app = express();

// --- Security & body parsing ---
app.use(helmet());
app.use(express.json());

// --- CORS (env-driven) ---
app.use(
    cors({
        origin(origin, cb) {
            // Allow no-origin requests (curl, Postman)
            if (!origin) return cb(null, true);

            // If no list is configured, allow all (dev-friendly)
            if (config.allowedOrigins.length === 0) return cb(null, true);

            if (config.allowedOrigins.includes(origin)) {
                return cb(null, true);
            }
            return cb(new Error('Not allowed by CORS'));
        },
        credentials: true,
    })
);

if (process.env.NODE_ENV !== 'production') {
    app.use('/api/debug', debugRoutes);
}
// --- Rate limiting only for /api/auth in non-test ---
if (process.env.NODE_ENV !== 'test') {
    app.use('/api/auth', authLimiter);
}

// --- Swagger ---
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// --- Health check ---
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        environment: config.nodeEnv,
    });
});

// --- API routes ---
app.use('/api', routes);
app.use('/api/messages', messagesRoutes);

// --- Test route to verify @fitpartner/shared works ---
app.get('/api/test-shared', async (req, res) => {
    const { ActivityType, FitnessLevel } = await import('@fitpartner/shared');
    res.json({
        message: 'Shared package working!',
        activityTypes: Object.values(ActivityType),
        fitnessLevels: Object.values(FitnessLevel),
    });
});

// --- 404 handler ---
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// --- Error handler ---
app.use(
    (
        err: Error,
        req: express.Request,
        res: express.Response,
        _next: express.NextFunction
    ) => {
        console.error('Error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
);

// --- Start server (not during tests) ---
if (process.env.NODE_ENV !== 'test') {
    app.listen(config.port, () => {
        console.log(`🚀 Server running on http://localhost:${config.port}`);
        console.log(`📝 Environment: ${config.nodeEnv}`);
    });
}
