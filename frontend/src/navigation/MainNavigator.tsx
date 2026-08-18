// frontend/src/navigation/MainNavigator.tsx
import * as React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Feather } from '@expo/vector-icons';
import { Platform } from 'react-native';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { useAppTheme } from '../theme/appTheme';
import { useI18n } from '../i18n/LanguageProvider';

import DiscoverNavigator from './DiscoverNavigator';
import type { DiscoverStackParamList } from './DiscoverNavigator';
import MatchesNavigator from './MatchesNavigator';
import type { MatchesStackParamList } from './MatchesNavigator';
import ChatsNavigator from './ChatsNavigator';
import ProfileNavigator from './ProfileNavigator';
import type { ProfileStackParamList } from './ProfileNavigator';

export type MainTabParamList = {
    Discover: NavigatorScreenParams<DiscoverStackParamList> | undefined;
    Matches: NavigatorScreenParams<MatchesStackParamList> | undefined;
    Chats: NavigatorScreenParams<MatchesStackParamList> | undefined;
    Profile: NavigatorScreenParams<ProfileStackParamList> | undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

export default function MainNavigator() {
    const { t } = useI18n();
    const theme = useAppTheme();

    return (
        <Tab.Navigator
            screenOptions={({ route }) => ({
                headerShown: false,

                // 🔥 FULL-WIDTH, ATTACHED TAB BAR
                tabBarStyle: {
                    backgroundColor: theme.colors.surface,
                    borderTopWidth: 1,
                    borderTopColor: theme.colors.border,
                    height: 68,
                    paddingBottom: Platform.select({ ios: 8, android: 6 }),
                    paddingTop: 6,
                    shadowColor: '#12213C',
                    shadowOpacity: theme.mode === 'dark' ? 0.16 : 0.08,
                    shadowRadius: 18,
                    shadowOffset: { width: 0, height: -6 },
                    elevation: 8,
                },

                tabBarActiveTintColor: theme.colors.primary,
                tabBarInactiveTintColor: theme.colors.textSoft,
                tabBarLabel:
                    route.name === 'Discover'
                        ? t('Discover')
                        : route.name === 'Matches'
                          ? t('Matches')
                          : route.name === 'Chats'
                            ? t('Chats')
                          : t('Profile'),
                tabBarLabelStyle: {
                    fontWeight: '800',
                    fontSize: 11,
                },

                tabBarIcon: ({ color }) => {
                    if (route.name === 'Discover') {
                        return <Feather name="home" size={22} color={color} />;
                    }
                    if (route.name === 'Matches') {
                        return <Feather name="calendar" size={22} color={color} />;
                    }
                    if (route.name === 'Chats') {
                        return <Feather name="message-circle" size={22} color={color} />;
                    }
                    return <Feather name="user" size={22} color={color} />;
                },
            })}
        >
            <Tab.Screen name="Discover" component={DiscoverNavigator} />
            <Tab.Screen name="Matches" component={MatchesNavigator} />
            <Tab.Screen name="Chats" component={ChatsNavigator} />
            <Tab.Screen name="Profile" component={ProfileNavigator} />
        </Tab.Navigator>
    );
}
