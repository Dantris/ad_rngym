// frontend/src/navigation/MainNavigator.tsx
import * as React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Feather } from '@expo/vector-icons';
import { Platform } from 'react-native';

import DiscoverNavigator from './DiscoverNavigator';
import MatchesScreen from '../screens/matches/MatchesScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';

export type MainTabParamList = {
    Discover: undefined;
    Matches: undefined;
    Profile: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

export default function MainNavigator() {
    return (
        <Tab.Navigator
            screenOptions={({ route }) => ({
                headerShown: false,

                // 🔥 FULL-WIDTH, ATTACHED TAB BAR
                tabBarStyle: {
                    backgroundColor: 'rgba(0,0,0,0.9)',
                    borderTopWidth: 0,
                    // no position / margin / radius → stretches edge-to-edge
                    height: 64,
                    paddingBottom: Platform.select({ ios: 8, android: 6 }),
                    paddingTop: 4,
                },

                tabBarActiveTintColor: '#c084fc',
                tabBarInactiveTintColor: '#94a3b8',
                tabBarLabelStyle: {
                    fontWeight: '800',
                    fontSize: 11,
                },

                tabBarIcon: ({ color }) => {
                    if (route.name === 'Discover') {
                        return <Feather name="home" size={22} color={color} />;
                    }
                    if (route.name === 'Matches') {
                        return <Feather name="message-circle" size={22} color={color} />;
                    }
                    return <Feather name="user" size={22} color={color} />;
                },
            })}
        >
            <Tab.Screen name="Discover" component={DiscoverNavigator} />
            <Tab.Screen name="Matches" component={MatchesScreen} />
            <Tab.Screen name="Profile" component={ProfileScreen} />
        </Tab.Navigator>
    );
}
