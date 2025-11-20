// src/navigation/AuthNavigator.tsx
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import OnboardingScreen from '../screens/auth/OnboardingScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type AuthStackParamList = {
    Onboarding: undefined;
    Login: undefined;
    Register: undefined;
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

type Props = {
    onboarded: boolean;
    setOnboarded: (v: boolean) => void;
};

export default function AuthNavigator({ onboarded, setOnboarded }: Props) {
    return (
        <Stack.Navigator>
            {!onboarded && (
                <Stack.Screen
                    name="Onboarding"
                    options={{ headerShown: false }}
                >
                    {(navProps) => (
                        <OnboardingScreen
                            {...navProps}
                            onDone={async () => {
                                setOnboarded(true);
                                await AsyncStorage.setItem('fp_onboarded', '1');
                                navProps.navigation.replace('Login');
                            }}
                        />
                    )}
                </Stack.Screen>
            )}

            <Stack.Screen
                name="Login"
                component={LoginScreen}
                options={{ title: 'Sign in' }}
            />
            <Stack.Screen
                name="Register"
                component={RegisterScreen}
                options={{ title: 'Create account' }}
            />
        </Stack.Navigator>
    );
}
