// frontend/src/navigation/DiscoverNavigator.tsx
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAppTheme } from '../theme/appTheme';
import type { ReportUserRouteParams } from '../types/safety';
import type { PublicPartnerProfileParams } from '../types/profile';

import HomeScreen from '../screens/home/HomeScreen';
import PartnerProfileScreen from '../screens/discovery/PartnerProfileScreen';
import ReportUserScreen from '../screens/safety/ReportUserScreen';

export type DiscoverStackParamList = {
    DiscoverHome: undefined;
    PartnerProfile: PublicPartnerProfileParams;
    ReportUser: ReportUserRouteParams;
};

const Stack = createNativeStackNavigator<DiscoverStackParamList>();

export default function DiscoverNavigator() {
    const theme = useAppTheme();
    return (
        <Stack.Navigator
            screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: theme.colors.background },
            }}
        >
            <Stack.Screen name="DiscoverHome" component={HomeScreen} />
            <Stack.Screen name="PartnerProfile" component={PartnerProfileScreen} />
            <Stack.Screen name="ReportUser" component={ReportUserScreen} />
        </Stack.Navigator>
    );
}
