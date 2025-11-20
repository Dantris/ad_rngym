// frontend/src/navigation/DiscoverNavigator.tsx
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import HomeScreen from '../screens/home/HomeScreen';
import TrainerProfileScreen from '../screens/discovery/TrainerProfileScreen';

export type DiscoverStackParamList = {
    DiscoverHome: undefined;
    TrainerProfile: {
        id: number;
        name: string;
        age?: number;
        activity: string;
        location: string;
        followers: number;
        posts: number;
        following: number;
        image?: string;
    };
};

const Stack = createNativeStackNavigator<DiscoverStackParamList>();

export default function DiscoverNavigator() {
    return (
        <Stack.Navigator
            screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: '#000' },
            }}
        >
            <Stack.Screen name="DiscoverHome" component={HomeScreen} />
            {/* 👇 THIS is the bit that must be exactly like this */}
            <Stack.Screen name="TrainerProfile" component={TrainerProfileScreen} />
        </Stack.Navigator>
    );
}
