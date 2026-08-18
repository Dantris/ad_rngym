import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import {
    registerPushToken,
    unregisterPushToken,
} from '../api/notificationsApi';
import { translateText } from '../i18n/LanguageProvider';
import {
    openActivityFromPush,
    openActivityChatFromPush,
    openMatchesFromPush,
} from '../navigation/navigationRef';
import { EAS_PROJECT_ID } from '../constants/config';

const PUSH_TOKEN_STORAGE_KEY = 'fp_push_token';
const NOTIFICATION_CHANNEL_ID = 'fitpartner-updates';

let lastHandledNotificationId: string | null = null;

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

function getProjectId() {
    return (
        EAS_PROJECT_ID ||
        Constants.expoConfig?.extra?.eas?.projectId ||
        Constants.easConfig?.projectId
    );
}

export function getPushTestingReadiness() {
    const executionEnvironment = Constants.executionEnvironment;
    const hasProjectId = Boolean(getProjectId());
    const isExpoGo = executionEnvironment === 'storeClient';

    if (!Device.isDevice) {
        return {
            canSendTestPush: false,
            title: translateText('Push needs a physical device'),
            detail: translateText(
                'iOS Simulator and Android emulators can help with layout, but real remote push testing needs a physical phone.',
            ),
        };
    }

    if (isExpoGo) {
        return {
            canSendTestPush: false,
            title: translateText('Use an internal build for push'),
            detail: translateText(
                'Expo Go is fine for quick UI checks, but closed-beta push testing is more reliable in a development or preview build installed on your device.',
            ),
        };
    }

    if (!hasProjectId) {
        return {
            canSendTestPush: false,
            title: translateText('Project ID missing'),
            detail: translateText(
                'This build is missing the Expo project ID, so push registration cannot complete yet.',
            ),
        };
    }

    return {
        canSendTestPush: true,
        title: translateText('Push testing is ready'),
        detail: translateText(
            'This device/build can test real notification delivery for messages, matches, and plan updates.',
        ),
    };
}

function getActivityIdFromData(data: unknown) {
    if (!data || typeof data !== 'object') {
        return null;
    }

    const activityId = (data as { activityId?: unknown }).activityId;
    return typeof activityId === 'string' ? activityId : null;
}

function getNotificationTargetFromData(data: unknown) {
    if (!data || typeof data !== 'object') {
        return null;
    }

    const target = (data as { target?: unknown }).target;
    return typeof target === 'string' ? target : null;
}

function handleNotificationNavigation(data: unknown, identifier?: string) {
    if (identifier && lastHandledNotificationId === identifier) {
        return;
    }

    if (identifier) {
        lastHandledNotificationId = identifier;
    }

    const activityId = getActivityIdFromData(data);
    const target = getNotificationTargetFromData(data);
    if (
        target === 'matches' ||
        (!activityId && (target === 'activity' || target === 'candidates'))
    ) {
        openMatchesFromPush();
        return;
    }

    if (activityId && (target === 'activity' || target === 'candidates')) {
        openActivityFromPush(activityId, target);
        return;
    }

    if (activityId) {
        openActivityChatFromPush(activityId);
    }
}

export function extractActivityIdFromNotificationData(data: unknown) {
    return getActivityIdFromData(data);
}

export async function registerForPushNotificationsAsync() {
    if (Platform.OS === 'web') {
        return null;
    }

    if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(
            NOTIFICATION_CHANNEL_ID,
            {
                name: 'FitPartner Updates',
                importance: Notifications.AndroidImportance.MAX,
            },
        );
    }

    if (!Device.isDevice) {
        console.log('[PUSH] Push notifications require a physical device');
        return null;
    }

    const permissionStatus = await Notifications.getPermissionsAsync();
    let finalStatus = permissionStatus.status;

    if (finalStatus !== 'granted') {
        const requested = await Notifications.requestPermissionsAsync();
        finalStatus = requested.status;
    }

    if (finalStatus !== 'granted') {
        console.log('[PUSH] Notification permissions not granted');
        return null;
    }

    const projectId = getProjectId();
    if (!projectId) {
        throw new Error(
            'Expo project ID is missing. Add EXPO_PUBLIC_EAS_PROJECT_ID or use a development build with EAS project config.',
        );
    }

    const expoPushToken = (
        await Notifications.getExpoPushTokenAsync({ projectId })
    ).data;

    await registerPushToken({
        token: expoPushToken,
        platform: Platform.OS,
    });
    await AsyncStorage.setItem(PUSH_TOKEN_STORAGE_KEY, expoPushToken);

    return expoPushToken;
}

export async function unregisterStoredPushTokenFromBackend() {
    const storedToken = await AsyncStorage.getItem(PUSH_TOKEN_STORAGE_KEY);
    if (!storedToken) {
        return;
    }

    await unregisterPushToken(storedToken);
    await AsyncStorage.removeItem(PUSH_TOKEN_STORAGE_KEY);
}

export function addPushTokenRefreshListener() {
    return Notifications.addPushTokenListener((token) => {
        void registerPushToken({
            token: token.data,
            platform: Platform.OS,
        })
            .then(() =>
                AsyncStorage.setItem(PUSH_TOKEN_STORAGE_KEY, token.data),
            )
            .catch((error) => {
                console.warn('[PUSH] Token refresh registration failed', error);
            });
    });
}

export function addPushResponseListener() {
    return Notifications.addNotificationResponseReceivedListener((response) => {
        handleNotificationNavigation(
            response.notification.request.content.data,
            response.notification.request.identifier,
        );
    });
}

export async function syncLaunchNotificationResponse() {
    const response = await Notifications.getLastNotificationResponseAsync();
    if (!response) {
        return;
    }

    handleNotificationNavigation(
        response.notification.request.content.data,
        response.notification.request.identifier,
    );
}
