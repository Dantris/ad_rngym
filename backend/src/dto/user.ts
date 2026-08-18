// src/dto/user.ts
import { FitnessLevel } from '@fitpartner/shared';

export type UserUpdateDto = {
    firstName?: string;
    lastName?: string;
    bio?: string | null;
    fitnessLevel?: FitnessLevel;
    interests?: string[];              // store to JSON column
    discoveryRadiusKm?: number;
    profilePicture?: string | null;    // allow null to clear
    profilePictures?: string[];
    // Location as a structured object (future-safe)
    location?: {
        latitude: number;
        longitude: number;
        address?: string | null;
        city?: string | null;
        country?: string | null;
    };
    isVerified?: boolean;              // keep for admin tooling/future moderation
};
