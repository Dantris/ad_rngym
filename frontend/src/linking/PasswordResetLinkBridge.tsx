import React, { useEffect, useRef } from 'react';
import { Alert, Linking } from 'react-native';
import { queuePasswordResetNavigation } from '../navigation/navigationRef';
import { useAuth } from '../store/AuthProvider';

function extractResetToken(url: string) {
    try {
        const parsed = new URL(url);
        const host = parsed.host;
        const pathname = parsed.pathname.replace(/^\/+/, '').replace(/\/+$/, '');
        const pathSegments = pathname ? pathname.split('/').filter(Boolean) : [];
        const lastPathSegment = pathSegments[pathSegments.length - 1] || '';

        if (host !== 'reset-password' && lastPathSegment !== 'reset-password') {
            return null;
        }

        return parsed.searchParams.get('token');
    } catch {
        return null;
    }
}

export default function PasswordResetLinkBridge() {
    const { user, logout } = useAuth();
    const lastHandledTokenRef = useRef<string | null>(null);

    useEffect(() => {
        const handleUrl = async (url: string | null) => {
            if (!url) {
                return;
            }

            const token = extractResetToken(url);
            if (!token || lastHandledTokenRef.current === token) {
                return;
            }

            lastHandledTokenRef.current = token;

            try {
                if (user?.id) {
                    await logout();
                }

                queuePasswordResetNavigation(token);
            } catch (error: any) {
                Alert.alert(
                    'Could not open reset link',
                    error?.message ||
                        'Please copy the reset code from your email and paste it into the app.',
                );
            }
        };

        void Linking.getInitialURL().then(handleUrl);

        const subscription = Linking.addEventListener('url', ({ url }) => {
            void handleUrl(url);
        });

        return () => {
            subscription.remove();
        };
    }, [logout, user?.id]);

    return null;
}
