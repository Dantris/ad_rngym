export type SafetyStatus = {
    blockedByMe: boolean;
    blockedMe: boolean;
};

export type SafetyReportReason =
    | 'INAPPROPRIATE_FLIRTING_OR_SEXUAL_MESSAGE'
    | 'SPAM'
    | 'HARASSMENT'
    | 'FAKE_PROFILE'
    | 'NO_SHOW'
    | 'UNSAFE_BEHAVIOR'
    | 'OTHER';

export type ReportUserRouteParams = {
    targetUserId: string;
    targetName: string;
    activityId?: string;
    originLabel?: string;
};
