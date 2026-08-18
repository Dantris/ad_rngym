import type { ExpoConfig, ConfigContext } from 'expo/config';

type AppVariant = 'development' | 'preview' | 'production';

const APP_NAME = 'FitPartner';
const APP_SLUG = 'fitpartner';
const APP_VERSION = '1.0.0';
const APP_ID_BASE = process.env.APP_ID_BASE || 'com.fitpartner.mobile';

function getAppVariant(): AppVariant {
    const rawVariant = process.env.APP_VARIANT;

    if (
        rawVariant === 'development' ||
        rawVariant === 'preview' ||
        rawVariant === 'production'
    ) {
        return rawVariant;
    }

    return 'development';
}

function getVariantLabel(appVariant: AppVariant) {
    if (appVariant === 'production') {
        return APP_NAME;
    }

    if (appVariant === 'preview') {
        return `${APP_NAME} Preview`;
    }

    return `${APP_NAME} Dev`;
}

function getBundleIdentifier(appVariant: AppVariant) {
    if (appVariant === 'production') {
        return APP_ID_BASE;
    }

    if (appVariant === 'preview') {
        return `${APP_ID_BASE}.preview`;
    }

    return `${APP_ID_BASE}.dev`;
}

export default ({ config }: ConfigContext): ExpoConfig => {
    const appVariant = getAppVariant();
    const bundleIdentifier = getBundleIdentifier(appVariant);

    return {
        ...config,
        name: getVariantLabel(appVariant),
        slug: APP_SLUG,
        scheme: 'fitpartner',
        version: APP_VERSION,
        orientation: 'portrait',
        icon: './assets/icon.png',
        userInterfaceStyle: 'automatic',
        newArchEnabled: true,
        splash: {
            image: './assets/splash-icon.png',
            resizeMode: 'contain',
            backgroundColor: '#030812',
        },
        ios: {
            supportsTablet: true,
            bundleIdentifier,
        },
        android: {
            package: bundleIdentifier,
            adaptiveIcon: {
                foregroundImage: './assets/adaptive-icon.png',
                backgroundColor: '#ffffff',
            },
            edgeToEdgeEnabled: true,
            predictiveBackGestureEnabled: false,
        },
        plugins: [
            [
                '@sentry/react-native/expo',
                {
                    organization: process.env.SENTRY_ORG,
                    project: process.env.SENTRY_PROJECT,
                    url: process.env.SENTRY_URL,
                },
            ],
            'expo-notifications',
            'expo-secure-store',
            [
                'expo-location',
                {
                    locationWhenInUsePermission:
                        'FitPartner uses your location to help you find nearby gym partners and sessions.',
                },
            ],
            [
                'expo-image-picker',
                {
                    photosPermission:
                        'FitPartner uses your photos so you can add a real profile picture for safer, more trustworthy matches.',
                },
            ],
        ],
        extra: {
            appVariant,
            sentry: {
                org: process.env.SENTRY_ORG || '',
                project: process.env.SENTRY_PROJECT || '',
            },
            eas: {
                projectId:
                    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ||
                    process.env.EAS_PROJECT_ID ||
                    '',
            },
        },
        web: {
            favicon: './assets/favicon.png',
        },
    };
};
