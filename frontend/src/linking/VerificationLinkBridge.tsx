import React, { useEffect, useRef } from 'react';
import { Alert, Linking } from 'react-native';
import { verifyEmail } from '../api/auth';
import { useAuth } from '../store/AuthProvider';

function extractVerificationToken(url: string) {
    try {
        const parsed = new URL(url);
        const host = parsed.host;
        const pathname = parsed.pathname.replace(/^\/+/, '').replace(/\/+$/, '');
        const pathSegments = pathname ? pathname.split('/').filter(Boolean) : [];
        const lastPathSegment = pathSegments[pathSegments.length - 1] || '';

        if (host !== 'verify-email' && lastPathSegment !== 'verify-email') {
            return null;
        }

        return parsed.searchParams.get('token');
    } catch {
        return null;
    }
}

export default function VerificationLinkBridge() {
    const { refreshMe, user } = useAuth();
    const lastHandledTokenRef = useRef<string | null>(null);

    useEffect(() => {
        const handleUrl = async (url: string | null) => {
            if (!url) {
                return;
            }

            const token = extractVerificationToken(url);
            if (!token || lastHandledTokenRef.current === token) {
                return;
            }

            lastHandledTokenRef.current = token;

            try {
                await verifyEmail(token);
                if (user?.id) {
                    await refreshMe();
                }
                Alert.alert(
                    'Email verified',
                    'Your FitPartner account is now verified.',
                );
            } catch (error: any) {
                Alert.alert(
                    'Could not verify email',
                    error?.message || 'Please paste the code manually in the app.',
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
    }, [refreshMe, user?.id]);

    return null;
}
