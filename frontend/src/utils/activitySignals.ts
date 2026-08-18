import type { ActivitySummary } from '../api/activityApi';
import { translateText } from '../i18n/LanguageProvider';

type CoordinationSignalTone = 'warning' | 'info' | 'success';

export type CoordinationSignal = {
    label: string;
    message: string;
    tone: CoordinationSignalTone;
};

function getTimestamp(value?: string | null) {
    if (!value) {
        return Number.NaN;
    }

    return new Date(value).getTime();
}

export function hasPlanChangedSinceLastMessage(activity: ActivitySummary) {
    if (!activity.confirmedStartsAt) {
        return false;
    }

    const updatedAt = getTimestamp(activity.updatedAt);
    if (Number.isNaN(updatedAt)) {
        return false;
    }

    const baseline = activity.lastMessage
        ? getTimestamp(activity.lastMessage.createdAt)
        : getTimestamp(activity.createdAt);

    if (Number.isNaN(baseline)) {
        return false;
    }

    return updatedAt > baseline;
}

export function getCoordinationSignal(
    activity: ActivitySummary,
): CoordinationSignal | null {
    if (!activity.partner) {
        return null;
    }

    if (hasPlanChangedSinceLastMessage(activity)) {
        return {
            label: translateText('Plan changed'),
            message: translateText(
                'Meetup details changed after the latest chat message. Send a quick confirmation so both people stay aligned.',
            ),
            tone: 'warning',
        };
    }

    const partnerName = activity.partner.firstName;
    const sessionCheckIn = activity.sessionCheckIn;
    if (sessionCheckIn?.partnerStatus === 'RUNNING_LATE') {
        return {
            label: translateText('Running late'),
            message: translateText(
                '{partnerName} marked themselves as running late. Check chat for any time-sensitive changes.',
                { partnerName },
            ),
            tone: 'warning',
        };
    }

    if (
        sessionCheckIn?.myStatus === 'ARRIVED' &&
        sessionCheckIn.partnerStatus === 'ARRIVED'
    ) {
        return {
            label: translateText('Both arrived'),
            message: translateText(
                'Both people checked in as arrived. You should be all set for the session.',
            ),
            tone: 'success',
        };
    }

    if (sessionCheckIn?.partnerStatus === 'ARRIVED') {
        return {
            label: translateText('Partner arrived'),
            message: translateText(
                '{partnerName} already checked in as arrived.',
                { partnerName },
            ),
            tone: 'success',
        };
    }

    if (sessionCheckIn?.partnerStatus === 'ON_MY_WAY') {
        return {
            label: translateText('On the way'),
            message: translateText(
                '{partnerName} checked in and is on the way to the meetup.',
                { partnerName },
            ),
            tone: 'info',
        };
    }

    if (sessionCheckIn?.myStatus === 'RUNNING_LATE') {
        return {
            label: translateText('You are running late'),
            message: translateText(
                'You marked yourself as running late. Send a quick update in chat if the ETA changed.',
            ),
            tone: 'warning',
        };
    }

    if (sessionCheckIn?.myStatus === 'ARRIVED') {
        return {
            label: translateText('You arrived'),
            message: translateText(
                'You checked in as arrived. Let {partnerName} know if you are waiting at a specific spot.',
                { partnerName },
            ),
            tone: 'success',
        };
    }

    if (sessionCheckIn?.myStatus === 'ON_MY_WAY') {
        return {
            label: translateText('You are on the way'),
            message: translateText(
                'You checked in as on the way. Chat is the easiest place to share a quick ETA.',
            ),
            tone: 'info',
        };
    }

    if ((activity.unreadCount || 0) > 0) {
        return {
            label: translateText('{count} unread', {
                count: activity.unreadCount || 0,
            }),
            message: activity.confirmedStartsAt
                ? translateText(
                      'New messages are waiting on this confirmed session.',
                  )
                : translateText(
                      'New messages are waiting while the plan is still being finalized.',
                  ),
            tone: 'info',
        };
    }

    if (activity.confirmedStartsAt) {
        return {
            label: activity.lastMessage
                ? translateText('Ready to go')
                : translateText('Plan locked'),
            message: activity.lastMessage
                ? translateText(
                      'Your meetup is confirmed and the conversation looks aligned. This session is in a good place.',
                  )
                : translateText(
                      'Your meetup is confirmed. Send one quick message so both people know the plan feels real.',
                  ),
            tone: 'success',
        };
    }

    return null;
}
