import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const FALLBACK_PREFIX = 'secure_fallback:';

async function canUseSecureStore() {
    try {
        return await SecureStore.isAvailableAsync();
    } catch {
        return false;
    }
}

export async function getSecureSessionValue(key: string) {
    if (await canUseSecureStore()) {
        return SecureStore.getItemAsync(key);
    }

    return AsyncStorage.getItem(`${FALLBACK_PREFIX}${key}`);
}

export async function setSecureSessionValue(key: string, value: string) {
    if (await canUseSecureStore()) {
        await SecureStore.setItemAsync(key, value, {
            keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
        });
        await AsyncStorage.removeItem(`${FALLBACK_PREFIX}${key}`);
        return;
    }

    await AsyncStorage.setItem(`${FALLBACK_PREFIX}${key}`, value);
}

export async function deleteSecureSessionValue(key: string) {
    await Promise.all([
        canUseSecureStore().then(async (available) => {
            if (available) {
                await SecureStore.deleteItemAsync(key);
            }
        }),
        AsyncStorage.removeItem(`${FALLBACK_PREFIX}${key}`),
    ]);
}
