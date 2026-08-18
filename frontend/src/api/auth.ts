// frontend/src/api/auth.ts
import { api, getApiErrorMessage, setAuthToken } from './client';

export type User = {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    gender: string;
    fitnessLevel: string;
    interests: string[];
    discoveryRadiusKm: number;
    location?: {
        latitude: number;
        longitude: number;
        address?: string | null;
        city?: string | null;
        country?: string | null;
    };
    isVerified: boolean;
    profilePicture?: string | null;
    profilePictures?: string[];
    bio?: string | null;
    createdAt?: string;
    updatedAt?: string;
};

export type RegisterPayload = {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    gender: string;
};

export type AuthResponse = {
    token: string;
    refreshToken: string;
    user: User;
    verificationEmailSent?: boolean;
    verificationEmailError?: string;
};

export async function requestPasswordReset(email: string): Promise<void> {
    try {
        await api.post('/auth/forgot-password', { email });
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Could not send password reset email'),
        );
    }
}

export async function resetPassword(
    token: string,
    password: string,
): Promise<void> {
    try {
        await api.post('/auth/reset-password', {
            token,
            password,
        });
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Password reset failed'));
    }
}

export async function changePassword(
    currentPassword: string,
    newPassword: string,
): Promise<void> {
    try {
        await api.post('/auth/change-password', {
            currentPassword,
            newPassword,
        });
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Could not change password'));
    }
}

export async function verifyEmail(token: string): Promise<{ ok: boolean; userId: string }> {
    try {
        const { data } = await api.post<{ ok: boolean; userId: string }>(
            '/auth/verify',
            { token },
        );
        return data;
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Email verification failed'));
    }
}

export async function resendVerificationEmail(): Promise<void> {
    try {
        await api.post('/auth/verify/resend');
    } catch (error) {
        throw new Error(
            getApiErrorMessage(error, 'Could not resend verification email'),
        );
    }
}

export async function login(
    email: string,
    password: string,
): Promise<AuthResponse> {
    try {
        const { data } = await api.post<AuthResponse>('/auth/login', {
            email,
            password,
        });
        setAuthToken(data.token);
        return data;
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Login failed'));
    }
}

export async function refreshSession(
    refreshToken: string,
): Promise<AuthResponse> {
    try {
        const { data } = await api.post<AuthResponse>('/auth/refresh', {
            refreshToken,
        });
        setAuthToken(data.token);
        return data;
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Session refresh failed'));
    }
}

export async function logoutSession(refreshToken: string): Promise<void> {
    try {
        await api.post('/auth/logout', { refreshToken });
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Logout failed'));
    }
}

export async function logoutAllSessions(): Promise<void> {
    try {
        await api.post('/auth/logout-all');
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Logout failed'));
    }
}

export async function register(
    payload: RegisterPayload,
): Promise<AuthResponse> {
    try {
        const { data } = await api.post<AuthResponse>('/auth/register', payload);
        setAuthToken(data.token);
        return data;
    } catch (error) {
        throw new Error(getApiErrorMessage(error, 'Registration failed'));
    }
}

export async function fetchMe(): Promise<User> {
    const { data } = await api.get<{ user: User }>('/auth/me');
    return data.user;
}
