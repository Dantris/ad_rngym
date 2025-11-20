// frontend/src/api/client.ts
import axios from 'axios';

const API_BASE_URL =
    process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:3000';

export const api = axios.create({
    baseURL: `${API_BASE_URL}/api`,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Attach token from simple in-memory holder for now
let authToken: string | null = null;

export function setAuthToken(token: string | null) {
    authToken = token;
}

api.interceptors.request.use((config) => {
    if (authToken) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${authToken}`;
    }
    return config;
});
