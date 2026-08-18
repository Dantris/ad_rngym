import type { User } from '../api/auth';
import { translateText } from '../i18n/LanguageProvider';
import { hasResolvedLocation } from './profileLocation';

export type AccountReadiness = {
    hasPhoto: boolean;
    hasBio: boolean;
    hasLocation: boolean;
    isVerified: boolean;
    onboardingComplete: boolean;
    completedCount: number;
    totalCount: number;
};

export function getAccountReadiness(user: User | null | undefined): AccountReadiness {
    const hasPhoto = !!user?.profilePicture;
    const hasBio = (user?.bio?.trim().length || 0) >= 12;
    const hasLocation = hasResolvedLocation(user?.location);
    const isVerified = !!user?.isVerified;
    const onboardingComplete = hasBio && hasLocation;
    const completedCount = [hasPhoto, hasBio, hasLocation, isVerified].filter(Boolean)
        .length;

    return {
        hasPhoto,
        hasBio,
        hasLocation,
        isVerified,
        onboardingComplete,
        completedCount,
        totalCount: 4,
    };
}

export function getReadinessLabel(readiness: AccountReadiness) {
    if (readiness.completedCount === readiness.totalCount) {
        return translateText('Ready for discovery');
    }

    if (readiness.onboardingComplete) {
        return translateText('Almost ready');
    }

    return translateText('Finish setup');
}
