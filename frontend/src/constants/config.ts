import Constants from 'expo-constants';

type AppVariant = 'development' | 'preview' | 'production';

const expoExtra = Constants.expoConfig?.extra ?? {};
const publicApiHost = process.env.EXPO_PUBLIC_API_BASE_URL?.trim() || '';

export const APP_VARIANT =
    ((expoExtra.appVariant as AppVariant | undefined) ?? 'development');
export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';
export const API_HOST = publicApiHost || (__DEV__ ? 'http://localhost:3000' : '');
export const API_BASE_URL = API_HOST ? `${API_HOST}/api` : '';
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_PUBLISHABLE_KEY =
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
export const EAS_PROJECT_ID =
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ||
    (typeof expoExtra.eas === 'object' &&
    expoExtra.eas &&
    'projectId' in expoExtra.eas
        ? String(
              (expoExtra.eas as { projectId?: string }).projectId || '',
          )
        : '');

function isLocalUrl(value: string) {
    return /localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]/i.test(value);
}

function isHttpsUrl(value: string) {
    try {
        const parsed = new URL(value);
        return parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

function buildConfigProblems() {
    const problems: string[] = [];
    const isProductionLike = APP_VARIANT === 'preview' || APP_VARIANT === 'production';

    if (!API_HOST) {
        problems.push('EXPO_PUBLIC_API_BASE_URL is missing');
    }
    if (API_HOST && isProductionLike && isLocalUrl(API_HOST)) {
        problems.push('EXPO_PUBLIC_API_BASE_URL cannot be localhost in preview/production');
    }
    if (API_HOST && isProductionLike && !isHttpsUrl(API_HOST)) {
        problems.push('EXPO_PUBLIC_API_BASE_URL must be HTTPS in preview/production');
    }
    if (!SUPABASE_URL) {
        problems.push('EXPO_PUBLIC_SUPABASE_URL is missing');
    }
    if (SUPABASE_URL && !SUPABASE_URL.startsWith('https://')) {
        problems.push('EXPO_PUBLIC_SUPABASE_URL must start with https://');
    }
    if (!SUPABASE_PUBLISHABLE_KEY) {
        problems.push('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing');
    }
    if (isProductionLike && !EAS_PROJECT_ID) {
        problems.push('EXPO_PUBLIC_EAS_PROJECT_ID is missing');
    }

    return problems;
}

export const CONFIG_PROBLEMS = buildConfigProblems();

if (CONFIG_PROBLEMS.length > 0) {
    const message = `[config] ${CONFIG_PROBLEMS.join('; ')}`;
    if (APP_VARIANT === 'production') {
        throw new Error(message);
    }

    console.warn(message);
}
