import {
    createNavigationContainerRef,
    type NavigatorScreenParams,
} from '@react-navigation/native';
import type { DiscoverStackParamList } from './DiscoverNavigator';
import type { MatchesStackParamList } from './MatchesNavigator';

export type RootNavigationParamList = {
    Login: undefined;
    Register: undefined;
    ForgotPassword: { email?: string } | undefined;
    ResetPassword: { email?: string; token?: string } | undefined;
    Discover: NavigatorScreenParams<DiscoverStackParamList> | undefined;
    Matches: NavigatorScreenParams<MatchesStackParamList> | undefined;
    Profile: undefined;
};

export const navigationRef =
    createNavigationContainerRef<RootNavigationParamList>();

type PendingPushNavigation =
    | {
          target: 'chat';
          activityId: string;
      }
    | {
          target: 'activity' | 'candidates';
          activityId: string;
      }
    | {
          target: 'matches';
      };

let pendingPushNavigation: PendingPushNavigation | null = null;
let pendingPasswordResetParams:
    | {
          token: string;
      }
    | null = null;

export function openActivityChatFromPush(activityId: string) {
    if (!activityId) {
        return;
    }

    if (!navigationRef.isReady()) {
        pendingPushNavigation = {
            target: 'chat',
            activityId,
        };
        return;
    }

    navigationRef.navigate('Matches', {
        screen: 'MatchChat',
        params: { activityId },
    });
}

export function openMatchesFromPush() {
    if (!navigationRef.isReady()) {
        pendingPushNavigation = {
            target: 'matches',
        };
        return;
    }

    navigationRef.navigate('Matches', {
        screen: 'MatchesHome',
    });
}

export function openActivityFromPush(
    activityId: string,
    target: 'activity' | 'candidates' = 'activity',
) {
    if (!activityId) {
        return;
    }

    if (!navigationRef.isReady()) {
        pendingPushNavigation = {
            target,
            activityId,
        };
        return;
    }

    navigationRef.navigate('Matches', {
        screen: 'ActivityPushResolver',
        params: { activityId, target },
    });
}

export function flushPendingPushNavigation() {
    if (!pendingPushNavigation || !navigationRef.isReady()) {
        return;
    }

    const pending = pendingPushNavigation;
    pendingPushNavigation = null;

    if (pending.target === 'chat') {
        openActivityChatFromPush(pending.activityId);
        return;
    }

    if (pending.target === 'activity' || pending.target === 'candidates') {
        openActivityFromPush(pending.activityId, pending.target);
        return;
    }

    openMatchesFromPush();
}

function canNavigateToAuthRoutes() {
    const rootState = navigationRef.getRootState();
    return Boolean(rootState?.routeNames.includes('ResetPassword'));
}

export function queuePasswordResetNavigation(token: string) {
    if (!token) {
        return;
    }

    pendingPasswordResetParams = { token };
    flushPendingAuthNavigation();
}

export function flushPendingAuthNavigation() {
    if (
        !pendingPasswordResetParams ||
        !navigationRef.isReady() ||
        !canNavigateToAuthRoutes()
    ) {
        return;
    }

    const params = pendingPasswordResetParams;
    pendingPasswordResetParams = null;
    navigationRef.navigate('ResetPassword', params);
}
