// src/navigation/AuthNavigator.tsx
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/auth/ResetPasswordScreen';
import LegalScreen from '../screens/legal/LegalScreen';
import { useI18n } from '../i18n/LanguageProvider';

export type AuthStackParamList = {
    Login: undefined;
    Register: undefined;
    ForgotPassword: { email?: string } | undefined;
    ResetPassword: { email?: string; token?: string } | undefined;
    Legal: { document: 'privacy' | 'imprint' | 'terms' };
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

export default function AuthNavigator() {
    const { t } = useI18n();

    return (
        <Stack.Navigator>
            <Stack.Screen
                name="Login"
                component={LoginScreen}
                options={{ title: t('Sign in'), headerShown: false }}
            />
            <Stack.Screen
                name="Register"
                component={RegisterScreen}
                options={{ title: t('Create account'), headerShown: false }}
            />
            <Stack.Screen
                name="ForgotPassword"
                component={ForgotPasswordScreen}
                options={{ title: t('Reset password') }}
            />
            <Stack.Screen
                name="ResetPassword"
                component={ResetPasswordScreen}
                options={{ title: t('Enter reset code') }}
            />
            <Stack.Screen
                name="Legal"
                component={LegalScreen}
                options={({ route }) => ({
                    title:
                        route.params.document === 'privacy'
                            ? t('Privacy Policy')
                            : route.params.document === 'imprint'
                              ? t('Imprint')
                              : t('Terms'),
                })}
            />
        </Stack.Navigator>
    );
}
