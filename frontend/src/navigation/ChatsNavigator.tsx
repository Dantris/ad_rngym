import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAppTheme } from '../theme/appTheme';
import type { MatchesStackParamList } from './MatchesNavigator';
import MessagesListScreen from '../screens/messages/MessagesListScreen';
import ChatScreen from '../screens/messages/ChatScreen';
import PartnerProfileScreen from '../screens/discovery/PartnerProfileScreen';
import MatchDetailScreen from '../screens/matches/MatchDetailScreen';
import ReportUserScreen from '../screens/safety/ReportUserScreen';

const Stack = createNativeStackNavigator<MatchesStackParamList>();

export default function ChatsNavigator() {
    const theme = useAppTheme();
    return (
        <Stack.Navigator
            initialRouteName="MessagesHub"
            screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: theme.colors.background },
            }}
        >
            <Stack.Screen name="MessagesHub" component={MessagesListScreen} />
            <Stack.Screen name="PartnerProfile" component={PartnerProfileScreen} />
            <Stack.Screen name="MatchDetail" component={MatchDetailScreen} />
            <Stack.Screen name="MatchChat" component={ChatScreen} />
            <Stack.Screen name="ReportUser" component={ReportUserScreen} />
        </Stack.Navigator>
    );
}
