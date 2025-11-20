import { ActivityType } from '../types/Activity.js';

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
    [ActivityType.GYM]: 'Gym Workout',
    [ActivityType.RUNNING]: 'Running',
    [ActivityType.CYCLING]: 'Cycling',
    [ActivityType.YOGA]: 'Yoga',
    [ActivityType.HIKING]: 'Hiking',
    [ActivityType.SWIMMING]: 'Swimming',
    [ActivityType.WALKING]: 'Walking',
    [ActivityType.TENNIS]: 'Tennis',
    [ActivityType.BASKETBALL]: 'Basketball',
    [ActivityType.FOOTBALL]: 'Football',
    [ActivityType.CLIMBING]: 'Climbing',
    [ActivityType.OTHER]: 'Other',
};

export const ACTIVITY_TYPE_ICONS: Record<ActivityType, string> = {
    [ActivityType.GYM]: '💪',
    [ActivityType.RUNNING]: '🏃',
    [ActivityType.CYCLING]: '🚴',
    [ActivityType.YOGA]: '🧘',
    [ActivityType.HIKING]: '🥾',
    [ActivityType.SWIMMING]: '🏊',
    [ActivityType.WALKING]: '🚶',
    [ActivityType.TENNIS]: '🎾',
    [ActivityType.BASKETBALL]: '🏀',
    [ActivityType.FOOTBALL]: '⚽',
    [ActivityType.CLIMBING]: '🧗',
    [ActivityType.OTHER]: '🏃',
};