// frontend/src/api/auth.ts
import { api, setAuthToken } from './client';

export interface LoginResponse {
    token: string;
    user: {
        id: string;
        email: string;
        firstName: string;
        lastName: string;
        isVerified: boolean;
    };
}

export async function login(email: string, password: string) {
    const { data } = await api.post<LoginResponse>('/auth/login', {
        email,
        password,
    });
    setAuthToken(data.token);
    return data;
}

export async function fetchMe() {
    const { data } = await api.get<{ user: LoginResponse['user'] }>('/auth/me');
    return data.user;
}
