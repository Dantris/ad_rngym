export const ACTIVITY_TYPES = [
    'GYM',
    'RUNNING',
    'CYCLING',
    'YOGA',
    'HIKING',
    'SWIMMING',
    'WALKING',
    'OTHER',
] as const;

export const DISCOVERY_RADIUS_OPTIONS = [5, 10, 25, 50, 100, 250, 500] as const;

export function formatActivityTypeLabel(type: string) {
    return type
        .toLowerCase()
        .split('_')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

export function getNormalizedRadiusKm(value?: number | null) {
    if (typeof value !== 'number' || Number.isNaN(value)) {
        return 25;
    }

    const rounded = Math.round(value);
    return DISCOVERY_RADIUS_OPTIONS.reduce((best, current) => {
        const bestDelta = Math.abs(best - rounded);
        const currentDelta = Math.abs(current - rounded);
        return currentDelta < bestDelta ? current : best;
    }, DISCOVERY_RADIUS_OPTIONS[0]);
}
