import { Platform } from 'react-native';
import * as Location from 'expo-location';
import type { User } from '../api/auth';

export type ResolvedProfileLocation = {
    latitude: number;
    longitude: number;
    address?: string;
    city?: string;
    country?: string;
};

type UserLocation = User['location'];

export function hasResolvedLocation(
    location?: UserLocation | ResolvedProfileLocation | null,
): location is NonNullable<UserLocation> | ResolvedProfileLocation {
    return !!location &&
        location.latitude != null &&
        location.longitude != null &&
        (location.latitude !== 0 || location.longitude !== 0);
}

export function getResolvedLocationLabel(
    location?: UserLocation | ResolvedProfileLocation | null,
): string {
    if (!location) {
        return 'Location not set';
    }

    const parts = [location.city, location.country].filter(Boolean);
    if (parts.length > 0) {
        return parts.join(', ');
    }

    if (location.address?.trim()) {
        return location.address.trim();
    }

    if (hasResolvedLocation(location)) {
        return 'Current area saved';
    }

    return 'Location not set';
}

export function getSavedResolvedLocation(
    location?: UserLocation | null,
): ResolvedProfileLocation | null {
    if (!hasResolvedLocation(location)) {
        return null;
    }

    return {
        latitude: location.latitude,
        longitude: location.longitude,
        ...(location.address ? { address: location.address } : {}),
        ...(location.city ? { city: location.city } : {}),
        ...(location.country ? { country: location.country } : {}),
    };
}

function buildResolvedLocation(
    latitude: number,
    longitude: number,
    address?: Location.LocationGeocodedAddress | null,
    manualFallback?: { city?: string; country?: string },
): ResolvedProfileLocation {
    return {
        latitude,
        longitude,
        ...(address?.formattedAddress
            ? { address: address.formattedAddress }
            : {}),
        ...(address?.city
            ? { city: address.city }
            : manualFallback?.city
                ? { city: manualFallback.city }
                : {}),
        ...(address?.country
            ? { country: address.country }
            : manualFallback?.country
                ? { country: manualFallback.country }
                : {}),
    };
}

async function ensureForegroundPermission(purpose: 'current' | 'city') {
    const existing = await Location.getForegroundPermissionsAsync();
    if (existing.granted) {
        return;
    }

    const next = await Location.requestForegroundPermissionsAsync();
    if (next.granted) {
        return;
    }

    if (purpose === 'current') {
        throw new Error(
            'Location access is off. Allow it to use your current spot, or enter your city instead.',
        );
    }

    throw new Error(
        'This device needs location permission to turn that city into a nearby discovery area. You can also skip it for now.',
    );
}

async function reverseGeocode(
    latitude: number,
    longitude: number,
): Promise<Location.LocationGeocodedAddress | null> {
    try {
        const results = await Location.reverseGeocodeAsync({
            latitude,
            longitude,
        });
        return results[0] ?? null;
    } catch {
        return null;
    }
}

export async function resolveCurrentProfileLocation(): Promise<ResolvedProfileLocation> {
    await ensureForegroundPermission('current');

    const lastKnown = await Location.getLastKnownPositionAsync({
        maxAge: 1000 * 60 * 15,
        requiredAccuracy: 500,
    });

    const position =
        lastKnown ??
        (await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
            mayShowUserSettingsDialog: true,
        }));

    if (!position) {
        throw new Error(
            'We could not read your current location yet. If you are in the iOS Simulator, choose Features > Location first.',
        );
    }

    const address = await reverseGeocode(
        position.coords.latitude,
        position.coords.longitude,
    );

    return buildResolvedLocation(
        position.coords.latitude,
        position.coords.longitude,
        address,
    );
}

export async function resolveProfileLocationFromCity(input: {
    city: string;
    country: string;
}): Promise<ResolvedProfileLocation | null> {
    const city = input.city.trim();
    const country = input.country.trim();

    if (!city && !country) {
        return null;
    }

    if (!city) {
        throw new Error('Add at least a city, or use your current location.');
    }

    if (Platform.OS === 'android') {
        await ensureForegroundPermission('city');
    }

    const query = [city, country].filter(Boolean).join(', ');
    const results = await Location.geocodeAsync(query);

    if (!results.length) {
        throw new Error(
            'We could not find that city yet. Try a more specific city or use your current location.',
        );
    }

    const bestMatch = results[0];
    const address = await reverseGeocode(
        bestMatch.latitude,
        bestMatch.longitude,
    );

    return buildResolvedLocation(
        bestMatch.latitude,
        bestMatch.longitude,
        address,
        { city, country: country || undefined },
    );
}
