import { api } from './client';

type TelemetryMetadata = Record<string, string | number | boolean | null>;

type TrackTelemetryInput = {
    eventType: string;
    activityId?: string;
    metadata?: TelemetryMetadata;
};

export async function trackTelemetryEvent(input: TrackTelemetryInput) {
    try {
        await api.post('/telemetry', input);
    } catch (error) {
        if (__DEV__) {
            console.warn('[telemetry] event dropped', input.eventType, error);
        }
    }
}
