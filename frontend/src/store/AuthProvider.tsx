// src/store/AuthProvider.tsx
import React, {
    createContext,
    useContext,
    useEffect,
    useState,
    ReactNode,
} from 'react';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    fetchMe,
    login as loginRequest,
    logoutAllSessions,
    logoutSession,
    refreshSession,
    register as registerRequest,
    type RegisterPayload,
    type User,
} from '../api/auth';
import { setAuthToken, setUnauthorizedHandler } from '../api/client';
import { unregisterStoredPushTokenFromBackend } from '../services/pushNotifications';
import {
    deleteSecureSessionValue,
    getSecureSessionValue,
    setSecureSessionValue,
} from '../services/secureSessionStorage';
import {
    addMonitoringBreadcrumb,
    captureAppException,
    clearMonitoringUser,
    setMonitoringUser,
} from '../monitoring/sentry';

type AuthContextValue = {
    user: User | null;
    token: string | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (payload: RegisterPayload) => Promise<{
        user: User;
        verificationEmailSent: boolean;
        verificationEmailError?: string;
    }>;
    updateCurrentUser: (user: User) => Promise<void>;
    logout: () => Promise<void>;
    logoutAll: () => Promise<void>;
    refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_TOKEN_KEY = 'fp_token';
const STORAGE_REFRESH_TOKEN_KEY = 'fp_refresh_token';
const STORAGE_USER_KEY = 'fp_user';
const STORAGE_SESSION_VERSION_KEY = 'fp_session_version';
const CURRENT_SESSION_VERSION = '3';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const saveSession = async (
        nextToken: string,
        nextRefreshToken: string,
        nextUser: User,
    ) => {
        setAuthToken(nextToken);
        setToken(nextToken);
        setUser(nextUser);
        addMonitoringBreadcrumb({
            category: 'auth',
            message: 'Saved authenticated session',
            data: {
                userId: nextUser.id,
            },
        });
        await Promise.all([
            AsyncStorage.setItem(
                STORAGE_SESSION_VERSION_KEY,
                CURRENT_SESSION_VERSION,
            ),
            AsyncStorage.setItem(STORAGE_TOKEN_KEY, nextToken),
            AsyncStorage.setItem(STORAGE_USER_KEY, JSON.stringify(nextUser)),
            setSecureSessionValue(STORAGE_REFRESH_TOKEN_KEY, nextRefreshToken),
        ]);
    };

    const clearLocalSession = async () => {
        setAuthToken(null);
        setToken(null);
        setUser(null);
        clearMonitoringUser();
        await Promise.all([
            AsyncStorage.removeItem(STORAGE_SESSION_VERSION_KEY),
            AsyncStorage.removeItem(STORAGE_TOKEN_KEY),
            AsyncStorage.removeItem(STORAGE_USER_KEY),
            AsyncStorage.removeItem(STORAGE_REFRESH_TOKEN_KEY),
            deleteSecureSessionValue(STORAGE_REFRESH_TOKEN_KEY),
        ]);
    };

    const clearSession = async () => {
        try {
            await unregisterStoredPushTokenFromBackend();
        } catch (e) {
            console.warn('Push token unregister failed', e);
            captureAppException(e, {
                area: 'push.unregister',
            });
        }

        const storedRefreshToken = await getStoredRefreshToken();

        if (storedRefreshToken) {
            try {
                await logoutSession(storedRefreshToken);
            } catch (e) {
                console.warn('Session revoke failed', e);
                captureAppException(e, {
                    area: 'auth.logout',
                });
            }
        }

        await clearLocalSession();
    };

    const clearAllSessions = async () => {
        try {
            await logoutAllSessions();
        } catch (e) {
            console.warn('All-session revoke failed', e);
            captureAppException(e, {
                area: 'auth.logout_all',
            });
        }

        await clearLocalSession();
    };

    const getStoredRefreshToken = async () => {
        const secureRefreshToken = await getSecureSessionValue(
            STORAGE_REFRESH_TOKEN_KEY,
        );
        if (secureRefreshToken) {
            return secureRefreshToken;
        }

        const legacyRefreshToken = await AsyncStorage.getItem(
            STORAGE_REFRESH_TOKEN_KEY,
        );
        if (legacyRefreshToken) {
            await setSecureSessionValue(
                STORAGE_REFRESH_TOKEN_KEY,
                legacyRefreshToken,
            );
            await AsyncStorage.removeItem(STORAGE_REFRESH_TOKEN_KEY);
        }

        return legacyRefreshToken;
    };

    const refreshSavedSession = async () => {
        const storedRefreshToken = await getStoredRefreshToken();

        if (!storedRefreshToken) {
            await clearLocalSession();
            return false;
        }

        try {
            const data = await refreshSession(storedRefreshToken);
            await saveSession(data.token, data.refreshToken, data.user);
            return true;
        } catch (e) {
            console.warn('Session refresh failed', e);
            captureAppException(e, {
                area: 'auth.refresh_session',
            });
            await clearLocalSession();
            return false;
        }
    };

    useEffect(() => {
        setUnauthorizedHandler(() => refreshSavedSession());

        return () => {
            setUnauthorizedHandler(null);
        };
    }, []);

    useEffect(() => {
        if (user) {
            setMonitoringUser(user);
            return;
        }

        clearMonitoringUser();
    }, [user]);

    // Load session on mount
    useEffect(() => {
        const bootstrap = async () => {
            try {
                const [
                    storedToken,
                    storedRefreshToken,
                    storedSessionVersion,
                ] = await Promise.all([
                    AsyncStorage.getItem(STORAGE_TOKEN_KEY),
                    getStoredRefreshToken(),
                    AsyncStorage.getItem(STORAGE_SESSION_VERSION_KEY),
                ]);

                if (
                    !storedToken ||
                    !storedRefreshToken ||
                    storedSessionVersion !== CURRENT_SESSION_VERSION
                ) {
                    await clearLocalSession();
                    return;
                }

                setAuthToken(storedToken);

                try {
                    const nextUser = await fetchMe();
                    setToken(storedToken);
                    setUser(nextUser);
                    await Promise.all([
                        AsyncStorage.setItem(
                            STORAGE_SESSION_VERSION_KEY,
                            CURRENT_SESSION_VERSION,
                        ),
                        AsyncStorage.setItem(
                            STORAGE_USER_KEY,
                            JSON.stringify(nextUser),
                        ),
                    ]);
                } catch (e) {
                    console.warn('Auth session validation failed', e);
                    captureAppException(e, {
                        area: 'auth.session_validation',
                    });
                    await refreshSavedSession();
                }
            } catch (e) {
                console.warn('Auth bootstrap failed', e);
                captureAppException(e, {
                    area: 'auth.bootstrap',
                });
                await clearLocalSession();
            } finally {
                setLoading(false);
            }
        };
        void bootstrap();
    }, []);

    const login = async (email: string, password: string) => {
        setAuthToken(null);
        const data = await loginRequest(email, password);
        await saveSession(data.token, data.refreshToken, data.user);
    };

    const register = async (payload: RegisterPayload) => {
        setAuthToken(null);
        const data = await registerRequest(payload);
        await saveSession(data.token, data.refreshToken, data.user);
        return {
            user: data.user,
            verificationEmailSent: data.verificationEmailSent === true,
            verificationEmailError: data.verificationEmailError,
        };
    };

    const updateCurrentUser = async (nextUser: User) => {
        setUser(nextUser);
        setMonitoringUser(nextUser);
        await AsyncStorage.setItem(STORAGE_USER_KEY, JSON.stringify(nextUser));
    };

    const refreshMe = async () => {
        if (!token) return;
        try {
            const nextUser = await fetchMe();
            setUser(nextUser);
            await AsyncStorage.setItem(
                STORAGE_USER_KEY,
                JSON.stringify(nextUser),
            );
        } catch (e) {
            if (axios.isAxiosError(e) && e.response?.status === 401) {
                await clearLocalSession();
                return;
            }
            console.warn('refreshMe failed', e);
            captureAppException(e, {
                area: 'auth.refresh_me',
            });
        }
    };

    const value: AuthContextValue = {
        user,
        token,
        loading,
        login,
        register,
        updateCurrentUser,
        logout: clearSession,
        logoutAll: clearAllSessions,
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
