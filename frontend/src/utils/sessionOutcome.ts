import type {
    ActivitySummary,
    SessionOutcome,
    SessionOutcomeSummary,
} from '../api/activityApi';
import { translateText } from '../i18n/LanguageProvider';

export function formatOutcomeLabel(value?: SessionOutcome | null) {
    if (!value) {
        return translateText('No response yet');
    }

    if (value === 'NO_SHOW') {
        return translateText('No-show');
    }

    if (value === 'COMPLETED') {
        return translateText('Completed');
    }
    if (value === 'CANCELED') {
        return translateText('Canceled');
    }

    return value;
}

export function formatOutcomeStatusLabel(
    outcome?: SessionOutcomeSummary | null,
) {
    if (!outcome) {
        return translateText('Not needed yet');
    }

    switch (outcome.status) {
        case 'COMPLETED':
            return translateText('Completed');
        case 'CANCELED':
            return translateText('Canceled');
        case 'NO_SHOW':
            return translateText('No-show');
        default:
            return outcome.needsMyResponse
                ? translateText('Needs your response')
                : translateText('Waiting on partner');
    }
}

export function formatOutcomeSummary(
    activity: ActivitySummary,
    partnerFirstName?: string,
) {
    const outcome = activity.sessionOutcome;
    if (!outcome) {
        return translateText('This session is still upcoming.');
    }

    if (outcome.needsMyResponse) {
        return translateText(
            'Confirm whether the meetup happened, got canceled, or turned into a no-show.',
        );
    }

    if (outcome.status === 'PENDING') {
        return partnerFirstName
            ? translateText(
                  'You marked this session {outcome}. Waiting for {partnerFirstName} to confirm.',
                  {
                      outcome: formatOutcomeLabel(outcome.myOutcome).toLowerCase(),
                      partnerFirstName,
                  },
              )
            : translateText(
                  'You already submitted your session outcome. Waiting on the other person.',
              );
    }

    if (outcome.status === 'COMPLETED') {
        return outcome.hasReviewed
            ? translateText(
                  'Both people confirmed the meetup happened. Your review is already saved.',
              )
            : translateText(
                  'Both people confirmed the meetup happened. You can leave a quick review now.',
              );
    }

    if (outcome.status === 'NO_SHOW') {
        return translateText(
            'At least one person reported a no-show for this session.',
        );
    }

    return translateText(
        'This session was marked canceled after the scheduled meetup time.',
    );
}
