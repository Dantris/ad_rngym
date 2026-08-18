import { getCurrentLocale, translateText } from '../i18n/LanguageProvider';

function toDate(value: string | Date) {
    return value instanceof Date ? value : new Date(value);
}

function isSameDay(left: Date, right: Date) {
    return (
        left.getFullYear() === right.getFullYear() &&
        left.getMonth() === right.getMonth() &&
        left.getDate() === right.getDate()
    );
}

function buildTomorrow(now: Date) {
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    return tomorrow;
}

function formatTime(value: Date) {
    return value.toLocaleTimeString(getCurrentLocale(), {
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function formatActivityDay(value: string | Date) {
    const date = toDate(value);
    const now = new Date();

    if (isSameDay(date, now)) {
        return translateText('Today');
    }

    if (isSameDay(date, buildTomorrow(now))) {
        return translateText('Tomorrow');
    }

    const sameYear = date.getFullYear() === now.getFullYear();

    return date.toLocaleDateString(getCurrentLocale(), {
        month: 'short',
        day: 'numeric',
        ...(sameYear ? {} : { year: 'numeric' }),
    });
}

export function formatActivityDateTime(value: string | Date) {
    const date = toDate(value);
    return translateText('{day} at {time}', {
        day: formatActivityDay(date),
        time: formatTime(date),
    });
}

export function formatActivityScheduleLabel(
    startsAt: string | Date,
    isFlexibleSchedule?: boolean,
) {
    if (isFlexibleSchedule) {
        return translateText('Flexible timing • {day}', {
            day: formatActivityDay(startsAt),
        });
    }

    return formatActivityDateTime(startsAt);
}

export function formatConfirmedPlanSummary(
    confirmedStartsAt?: string | Date | null,
    meetingPoint?: string | null,
) {
    if (!confirmedStartsAt) {
        return null;
    }

    const time = formatActivityDateTime(confirmedStartsAt);
    const place = meetingPoint?.trim();
    return place
        ? translateText('{time} @ {place}', { time, place })
        : time;
}

export function formatPickerDate(value: Date) {
    return value.toLocaleDateString(getCurrentLocale(), {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

export function formatPickerTime(value: Date) {
    return formatTime(value);
}
