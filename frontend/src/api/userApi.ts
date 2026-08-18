import { api, getApiErrorMessage } from './client';
import type { User } from './auth';

export type UpdateMePayload = {
    firstName?: string;
    lastName?: string;
    bio?: string;
    fitnessLevel?: string;
    interests?: string[];
    discoveryRadiusKm?: number;
    location?: {
        latitude: number;
        longitude: number;
        address?: string;
        city?: string;
        country?: string;
    };
    profilePicture?: string | null;
    profilePictures?: string[];
};

export async function updateMe(payload: UpdateMePayload): Promise<User> {
    try {
        const { data } = await api.patch<{ user: User }>('/users/me', payload);
        return data.user;
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Failed to update profile'));
    }
}

export async function uploadMyProfilePicture(imageData: string): Promise<User> {
    try {
        const { data } = await api.post<{ user: User }>(
            '/users/me/profile-picture',
            { imageData },
        );
        return data.user;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to upload profile picture'),
        );
    }
}

export async function removeMyProfilePicture(): Promise<User> {
    try {
        const { data } = await api.delete<{ user: User }>(
            '/users/me/profile-picture',
        );
        return data.user;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to remove profile picture'),
        );
    }
}

export async function uploadMyProfilePhotoSlot(
    slot: number,
    imageData: string,
): Promise<User> {
    try {
        const { data } = await api.post<{ user: User }>(
            '/users/me/profile-photos',
            { slot, imageData },
        );
        return data.user;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to upload profile photo'),
        );
    }
}

export async function removeMyProfilePhotoSlot(slot: number): Promise<User> {
    try {
        const { data } = await api.delete<{ user: User }>(
            `/users/me/profile-photos/${slot}`,
        );
        return data.user;
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Failed to remove profile photo'),
        );
    }
}

export async function deleteMyAccount(password: string): Promise<void> {
    try {
        await api.delete('/users/me', {
            data: { password },
        });
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Failed to delete account'));
    }
}
