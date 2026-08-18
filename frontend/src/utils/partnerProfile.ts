import type { ActivitySummary } from '../api/activityApi';
import type { PublicPartnerProfileParams } from '../types/profile';
import { translateText } from '../i18n/LanguageProvider';
import { formatPublicName } from './displayName';

function formatType(value: string) {
    return value
        .toLowerCase()
        .split('_')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

export function buildPartnerProfileParamsFromActivity(
    activity: ActivitySummary,
): PublicPartnerProfileParams | null {
    if (!activity.partner) {
        return null;
    }

    return {
        id: activity.partner.id,
        name: formatPublicName(activity.partner),
        age: activity.partner.age,
        activity: formatType(activity.type),
        location:
            [activity.partner.city, activity.partner.country]
                .filter(Boolean)
                .join(', ') || translateText('Location coming soon'),
        level: activity.partner.fitnessLevel,
        title: activity.title,
        notes: activity.notes,
        bio: activity.partner.bio,
        startsAt: activity.startsAt,
        isFlexibleSchedule: activity.isFlexibleSchedule,
        durationMin: activity.durationMin,
        maxParticipants: activity.maxParticipants,
        intensity: activity.intensity,
        image: activity.partner.profilePicture,
        photos: activity.partner.profilePictures,
        trust: activity.partner.trust,
    };
}
