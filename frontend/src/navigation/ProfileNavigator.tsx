import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAppTheme } from '../theme/appTheme';

import ProfileScreen from '../screens/profile/ProfileScreen';
import SettingsScreen from '../screens/profile/SettingsScreen';
import UserProfileScreen from '../screens/profile/UserProfileScreen';
import LegalScreen from '../screens/legal/LegalScreen';
import TrustScreen from '../screens/legal/TrustScreen';

export type ProfileStackParamList = {
    ProfileHome: undefined;
    ProfilePreview: undefined;
    Settings: undefined;
    Legal: { document: 'privacy' | 'imprint' | 'terms' };
    Trust: { document: 'support' | 'feedback' | 'rules' | 'safety' };
};

const Stack = createNativeStackNavigator<ProfileStackParamList>();

export default function ProfileNavigator() {
    const theme = useAppTheme();
    return (
        <Stack.Navigator
            screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: theme.colors.background },
            }}
        >
            <Stack.Screen name="ProfileHome" component={ProfileScreen} />
            <Stack.Screen name="ProfilePreview" component={UserProfileScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="Legal" component={LegalScreen} />
            <Stack.Screen name="Trust" component={TrustScreen} />
        </Stack.Navigator>
    );
}
