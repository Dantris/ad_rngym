import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';

export const TELEMETRY_EVENTS = {
    onboardingCompleted: 'onboarding_completed',
    profilePhotoUploaded: 'profile_photo_uploaded',
    profilePhotoUploadFailed: 'profile_photo_upload_failed',
    activityCreated: 'activity_created',
    activityInterestSent: 'activity_interest_sent',
    candidateSelected: 'candidate_selected',
    sessionPlanConfirmed: 'session_plan_confirmed',
    sessionCheckInUpdated: 'session_check_in_updated',
    messageSent: 'message_sent',
    reviewSubmitted: 'review_submitted',
    reportSubmitted: 'report_submitted',
    serverError: 'server_error',
    requestPayloadTooLarge: 'request_payload_too_large',
} as const;

type TrackTelemetryInput = {
    eventType: string;
    userId?: string | null;
    activityId?: string | null;
    metadata?: Prisma.InputJsonValue;
};

export async function trackTelemetryEvent(input: TrackTelemetryInput) {
    return prisma.telemetryEvent.create({
        data: {
            eventType: input.eventType,
            ...(input.userId ? { userId: input.userId } : {}),
            ...(input.activityId ? { activityId: input.activityId } : {}),
            ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
        },
    });
}

export async function safeTrackTelemetryEvent(input: TrackTelemetryInput) {
    try {
        await trackTelemetryEvent(input);
    } catch (error) {
        console.warn('[TELEMETRY] failed to record event', {
            eventType: input.eventType,
            error,
        });
    }
}
