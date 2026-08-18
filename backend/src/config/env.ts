// src/config/env.ts
import dotenv from 'dotenv';

const isTest = process.env.NODE_ENV === 'test';
dotenv.config({ path: isTest ? '.env.test' : '.env', override: isTest });

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProduction = nodeEnv === 'production';
const jwtSecret = process.env.JWT_SECRET ?? (isProduction ? '' : 'dev-only-secret');
const databaseUrl = process.env.DATABASE_URL;
const appUrl = process.env.APP_URL ?? 'fitpartner://';
const supabaseUrl = process.env.SUPABASE_URL ?? '';
const supabaseSecretKey =
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    '';
const supabaseStorageBucket =
    process.env.SUPABASE_STORAGE_BUCKET ?? 'profile-photos';
const resendApiKey = process.env.RESEND_API_KEY ?? '';
const emailFrom = process.env.EMAIL_FROM ?? '';
const googlePlacesApiKey = process.env.GOOGLE_PLACES_API_KEY ?? '';
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
const publicMailboxDomains = new Set([
    'gmail.com',
    'googlemail.com',
    'yahoo.com',
    'outlook.com',
    'hotmail.com',
    'icloud.com',
]);

function getEmailDomain(value: string) {
    const match = value.match(/<?[^<>\s@]+@([^<>\s]+)>?$/);
    return match?.[1]?.toLowerCase() ?? '';
}

const emailFromDomain = getEmailDomain(emailFrom);
const usesPublicMailboxSender = publicMailboxDomains.has(emailFromDomain);

if (!isProduction && emailFrom && usesPublicMailboxSender) {
    console.warn(
        `[config] EMAIL_FROM uses ${emailFromDomain}. Resend requires a sender on a domain you have verified in Resend.`,
    );
}

function isLocalOrigin(value: string) {
    return /localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]/i.test(value);
}

function isHttpsOrigin(value: string) {
    try {
        const parsed = new URL(value);
        return parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

function isValidAppUrl(value: string) {
    if (value === 'fitpartner://') return true;

    try {
        const parsed = new URL(value);
        return parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

if (!databaseUrl) {
    throw new Error('DATABASE_URL is required.');
}

if (isProduction) {
    const missing: string[] = [];
    const invalid: string[] = [];

    if (!process.env.JWT_SECRET) missing.push('JWT_SECRET');
    if (jwtSecret.length < 32) missing.push('JWT_SECRET (32+ chars)');
    if (allowedOrigins.length === 0) missing.push('ALLOWED_ORIGINS');
    if (!process.env.ADMIN_PANEL_KEY) missing.push('ADMIN_PANEL_KEY');
    if (!supabaseUrl) missing.push('SUPABASE_URL');
    if (!supabaseSecretKey) missing.push('SUPABASE_SECRET_KEY');
    if (!supabaseStorageBucket) missing.push('SUPABASE_STORAGE_BUCKET');
    if (!resendApiKey) missing.push('RESEND_API_KEY');
    if (!emailFrom) missing.push('EMAIL_FROM');
    if (!googlePlacesApiKey) missing.push('GOOGLE_PLACES_API_KEY');

    if (!isValidAppUrl(appUrl)) invalid.push('APP_URL must be fitpartner:// or https://...');
    if (!supabaseUrl.startsWith('https://')) {
        invalid.push('SUPABASE_URL must start with https://');
    }
    if (allowedOrigins.some((origin) => origin === '*')) {
        invalid.push('ALLOWED_ORIGINS cannot contain * in production');
    }
    if (allowedOrigins.some(isLocalOrigin)) {
        invalid.push('ALLOWED_ORIGINS cannot contain localhost in production');
    }
    if (allowedOrigins.some((origin) => !isHttpsOrigin(origin))) {
        invalid.push('ALLOWED_ORIGINS must be HTTPS origins in production');
    }
    if (usesPublicMailboxSender) {
        invalid.push(
            'EMAIL_FROM must use a domain verified in Resend, not a public mailbox domain',
        );
    }

    if (missing.length > 0 || invalid.length > 0) {
        throw new Error(
            [
                missing.length
                    ? `missing: ${missing.join(', ')}`
                    : '',
                invalid.length
                    ? `invalid: ${invalid.join(', ')}`
                    : '',
            ]
                .filter(Boolean)
                .join('; ')
                .replace(/^/, 'Production configuration is incomplete: '),
        );
    }
}

export const config = {
    nodeEnv,
    port: Number(process.env.PORT ?? 3000),
    jwtSecret,
    databaseUrl,
    appUrl,
    supabaseUrl,
    supabaseSecretKey,
    supabaseStorageBucket,
    sentryDsn: process.env.SENTRY_DSN ?? '',
    sentryEnvironment:
        process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development',
    adminPanelKey: process.env.ADMIN_PANEL_KEY ?? '',
    allowedOrigins,
    googlePlacesApiKey,
};
