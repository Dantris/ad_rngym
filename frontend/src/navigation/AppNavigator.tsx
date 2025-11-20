// src/navigation/AppNavigator.tsx
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../store/AuthProvider';
import AuthNavigator from './AuthNavigator';
import MainNavigator from './MainNavigator';

const ONBOARD_KEY = 'fp_onboarded';

export default function AppNavigator() {
    const { user, loading } = useAuth();
    const [onboarded, setOnboarded] = useState<boolean | null>(null);

    useEffect(() => {
        (async () => {
            try {
                const v = await AsyncStorage.getItem(ONBOARD_KEY);
                setOnboarded(v === '1');
            } catch {
                // if storage fails, just let them in
                setOnboarded(true);
            }
        })();
    }, []);

    if (loading || onboarded === null) {
        return (
            <View
                style={{
                    flex: 1,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <ActivityIndicator />
            </View>
        );
    }

    if (!user) {
        return (
            <AuthNavigator
                onboarded={onboarded}
                setOnboarded={setOnboarded}
            />
        );
    }

    return <MainNavigator />;
}
