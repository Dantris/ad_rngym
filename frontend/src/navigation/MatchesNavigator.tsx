import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAppTheme } from '../theme/appTheme';
import MatchesScreen from '../screens/matches/MatchesScreen';
import MatchDetailScreen from '../screens/matches/MatchDetailScreen';
import ChatScreen from '../screens/messages/ChatScreen';
import CreateActivityScreen from '../screens/activities/CreateActivityScreen';
import CandidateSwipeScreen from '../screens/matches/CandidateSwipeScreen';
import type {
    ActivitySummary,
    CandidateQueueMode,
} from '../api/activityApi';
import type { PendingReview } from '../api/reviewApi';
import ReviewSessionScreen from '../screens/reviews/ReviewSessionScreen';
import ReportUserScreen from '../screens/safety/ReportUserScreen';
import type { ReportUserRouteParams } from '../types/safety';
import MessagesListScreen from '../screens/messages/MessagesListScreen';
import PartnerProfileScreen from '../screens/discovery/PartnerProfileScreen';
import type { PublicPartnerProfileParams } from '../types/profile';
import HistoryScreen from '../screens/matches/HistoryScreen';
import ActivityPushResolverScreen from '../screens/matches/ActivityPushResolverScreen';

export type MatchRole = 'Created' | 'Joined';

export type MatchesStackParamList = {
    MatchesHome: undefined;
    MessagesHub: undefined;
    HistoryHub: undefined;
    PartnerProfile: PublicPartnerProfileParams;
    CreateActivity:
        | {
              activity?: ActivitySummary;
              flashMessage?: string;
          }
        | undefined;
    MatchDetail: {
        role: MatchRole;
        activity: ActivitySummary;
        flashMessage?: string;
        focusPlanEditor?: boolean;
        focusOutcomeEditor?: boolean;
    };
    CandidateSwipe: {
        activity: ActivitySummary;
        flashMessage?: string;
        initialMode?: CandidateQueueMode;
    };
    MatchChat: {
        activityId: string;
        title?: string;
    };
    ActivityPushResolver: {
        activityId: string;
        target?: 'activity' | 'candidates';
    };
    ReviewSession: {
        pendingReview: PendingReview;
    };
    ReportUser: ReportUserRouteParams;
};

const Stack = createNativeStackNavigator<MatchesStackParamList>();

export default function MatchesNavigator() {
    const theme = useAppTheme();
    return (
        <Stack.Navigator
            screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: theme.colors.background },
            }}
        >
            <Stack.Screen name="MatchesHome" component={MatchesScreen} />
            <Stack.Screen name="MessagesHub" component={MessagesListScreen} />
            <Stack.Screen name="HistoryHub" component={HistoryScreen} />
            <Stack.Screen name="PartnerProfile" component={PartnerProfileScreen} />
            <Stack.Screen name="CreateActivity" component={CreateActivityScreen} />
            <Stack.Screen name="MatchDetail" component={MatchDetailScreen} />
            <Stack.Screen name="CandidateSwipe" component={CandidateSwipeScreen} />
            <Stack.Screen name="MatchChat" component={ChatScreen} />
            <Stack.Screen
                name="ActivityPushResolver"
                component={ActivityPushResolverScreen}
            />
            <Stack.Screen name="ReviewSession" component={ReviewSessionScreen} />
            <Stack.Screen name="ReportUser" component={ReportUserScreen} />
        </Stack.Navigator>
    );
}
