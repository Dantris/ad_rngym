import type { Prisma } from '@prisma/client';

export const DEFAULT_DISCOVERY_RADIUS_KM = 25;
export const MAX_DISCOVERY_RADIUS_KM = 500;

export function clampDiscoveryRadiusKm(value?: number | null) {
    if (typeof value !== 'number' || Number.isNaN(value)) {
        return DEFAULT_DISCOVERY_RADIUS_KM;
    }

    return Math.min(
        MAX_DISCOVERY_RADIUS_KM,
        Math.max(1, Math.round(value)),
    );
}

export function hasMeaningfulLocation(
    latitude?: number | null,
    longitude?: number | null,
) {
    return (
        typeof latitude === 'number' &&
        typeof longitude === 'number' &&
        !Number.isNaN(latitude) &&
        !Number.isNaN(longitude) &&
        !(latitude === 0 && longitude === 0)
    );
}

export function normalizeActivityTypePreferences(value: unknown): string[] {
    if (!Array.isArray(value)) {
        return [];
    }

    return Array.from(
        new Set(
            value
                .filter((entry): entry is string => typeof entry === 'string')
                .map((entry) => entry.trim().toUpperCase())
                .filter(Boolean),
        ),
    );
}

export function isActivityTypeAllowed(
    preferredTypes: string[],
    activityType: string,
) {
    if (preferredTypes.length === 0) {
        return true;
    }

    return preferredTypes.includes(activityType.trim().toUpperCase());
}

export function getMutualRadiusKm(values: Array<number | null | undefined>) {
    return Math.min(...values.map((value) => clampDiscoveryRadiusKm(value)));
}

export function buildActivityTypeWhere(params: {
    requestedType?: string;
    preferredTypes?: string[];
}): Prisma.ActivityWhereInput['type'] | undefined {
    const requestedType = params.requestedType?.trim().toUpperCase();
    const preferredTypes = params.preferredTypes ?? [];

    if (requestedType) {
        if (
            preferredTypes.length > 0 &&
            !preferredTypes.includes(requestedType)
        ) {
            return '__never__';
        }

        return requestedType;
    }

    if (preferredTypes.length > 0) {
        return { in: preferredTypes };
    }

    return undefined;
}

export function buildRadiusSteps(params: {
    requestedRadiusKm: number;
    maxRadiusKm: number;
}) {
    const requestedRadiusKm = clampDiscoveryRadiusKm(params.requestedRadiusKm);
    const maxRadiusKm = clampDiscoveryRadiusKm(params.maxRadiusKm);

    return Array.from(
        new Set([requestedRadiusKm, 10, 25, 50, 100, maxRadiusKm]),
    )
        .filter(
            (radiusKm) =>
                radiusKm >= requestedRadiusKm && radiusKm <= maxRadiusKm,
        )
        .sort((left, right) => left - right);
}
