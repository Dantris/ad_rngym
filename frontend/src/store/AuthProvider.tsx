// src/store/AuthProvider.tsx
import React, {
    createContext,
    useContext,
    useEffect,
    useState,
    ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

type User = {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    gender: string;
    fitnessLevel: string;
    interests: any[];
    location?: {
        latitude: number;
        longitude: number;
        city?: string | null;
        country?: string | null;
    };
    isVerified: boolean;
    profilePicture?: string | null;
    bio?: string | null;
};

type RegisterPayload = {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string; // "YYYY-MM-DD"
    gender: string; // BACKEND accepts string; you can constrain with a union
};

type AuthContextValue = {
    user: User | null;
    token: string | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (payload: RegisterPayload) => Promise<void>;
    logout: () => Promise<void>;
    refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_TOKEN_KEY = 'fp_token';
const STORAGE_USER_KEY = 'fp_user';

const API_URL =
    process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:3000';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    // Load session on mount
    useEffect(() => {
        const bootstrap = async () => {
            try {
                const [storedToken, storedUser] = await Promise.all([
                    AsyncStorage.getItem(STORAGE_TOKEN_KEY),
                    AsyncStorage.getItem(STORAGE_USER_KEY),
                ]);
                if (storedToken) setToken(storedToken);
                if (storedUser) setUser(JSON.parse(storedUser));
            } catch (e) {
                console.warn('Auth bootstrap failed', e);
            } finally {
                setLoading(false);
            }
        };
        bootstrap();
    }, []);

    const saveSession = async (nextToken: string, nextUser: User) => {
        setToken(nextToken);
        setUser(nextUser);
        await Promise.all([
            AsyncStorage.setItem(STORAGE_TOKEN_KEY, nextToken),
            AsyncStorage.setItem(STORAGE_USER_KEY, JSON.stringify(nextUser)),
        ]);
    };

    const clearSession = async () => {
        setToken(null);
        setUser(null);
        await Promise.all([
            AsyncStorage.removeItem(STORAGE_TOKEN_KEY),
            AsyncStorage.removeItem(STORAGE_USER_KEY),
        ]);
    };

    const login = async (email: string, password: string) => {
        const res = await fetch(`${API_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error || 'Login failed');
        }

        await saveSession(data.token, data.user);
    };

    const register = async (payload: RegisterPayload) => {
        const res = await fetch(`${API_URL}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error || 'Registration failed');
        }

        // We immediately store their session; backend sends token + user
        await saveSession(data.token, data.user);
    };

    const refreshMe = async () => {
        if (!token) return;
        try {
            const res = await fetch(`${API_URL}/api/auth/me`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (!res.ok) {
                if (res.status === 401) {
                    await clearSession();
                }
                return;
            }

            const data = await res.json();
            if (data.user) {
                setUser(data.user);
                await AsyncStorage.setItem(
                    STORAGE_USER_KEY,
                    JSON.stringify(data.user),
                );
            }
        } catch (e) {
            console.warn('refreshMe failed', e);
        }
    };

    const value: AuthContextValue = {
        user,
        token,
        loading,
        login,
        register,
        logout: clearSession,
        refreshMe,
    };

    return (
        <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    );
};

export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error('useAuth must be used within AuthProvider');
    }
    return ctx;
};
