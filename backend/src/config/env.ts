// src/config/env.ts
import dotenv from 'dotenv';

const isTest = process.env.NODE_ENV === 'test';
dotenv.config({ path: isTest ? '.env.test' : '.env', override: isTest });

export const config = {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: Number(process.env.PORT ?? 3000),
    jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret',
    databaseUrl: process.env.DATABASE_URL!, // must exist
    appUrl: process.env.APP_URL ?? 'http://localhost:3000',
    allowedOrigins: (process.env.ALLOWED_ORIGINS ?? '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean),
};
