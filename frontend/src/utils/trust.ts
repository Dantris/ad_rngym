import type { TrustSummary } from '../types/trust';
import { translateText } from '../i18n/LanguageProvider';

export function formatTrustRating(trust?: TrustSummary | null) {
    if (!trust || trust.reviewCount === 0 || trust.averageRating == null) {
        return translateText('New');
    }

    return `${trust.averageRating.toFixed(1)}★`;
}

export function formatTrustMeta(trust?: TrustSummary | null) {
    if (!trust) {
        return translateText('No reviews yet');
    }

    if (trust.reviewCount === 0) {
        return trust.completedSessions > 0
            ? translateText('{count} completed sessions', {
                  count: trust.completedSessions,
              })
            : translateText('No reviews yet');
    }

    return translateText(
        trust.reviewCount === 1
            ? '{count} review • {completed} completed'
            : '{count} reviews • {completed} completed',
        {
            count: trust.reviewCount,
            completed: trust.completedSessions,
        },
    );
}
