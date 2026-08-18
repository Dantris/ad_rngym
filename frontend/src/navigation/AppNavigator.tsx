// src/navigation/AppNavigator.tsx
import React from 'react';
import { useAuth } from '../store/AuthProvider';
import OnboardingScreen from '../screens/auth/OnboardingScreen';
import AuthNavigator from './AuthNavigator';
import MainNavigator from './MainNavigator';
import { getAccountReadiness } from '../utils/account';
import { flushPendingAuthNavigation } from './navigationRef';
import LaunchSplashScreen from '../screens/system/LaunchSplashScreen';

export default function AppNavigator() {
    const { user, loading } = useAuth();
    const readiness = getAccountReadiness(user);
    const [minimumSplashDone, setMinimumSplashDone] = React.useState(false);

    React.useEffect(() => {
        if (!user) {
            flushPendingAuthNavigation();
        }
    }, [user]);

    React.useEffect(() => {
        const timeout = setTimeout(() => {
            setMinimumSplashDone(true);
        }, 2200);

        return () => clearTimeout(timeout);
    }, []);

    if (loading || !minimumSplashDone) {
        return <LaunchSplashScreen />;
    }

    if (!user) {
        return <AuthNavigator />;
    }

    if (!readiness.onboardingComplete) {
        return <OnboardingScreen onDone={async () => {}} />;
    }

    return <MainNavigator />;
}
