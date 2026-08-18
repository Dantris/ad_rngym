import React, { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../store/AuthProvider';
import {
    addPushResponseListener,
    addPushTokenRefreshListener,
    extractActivityIdFromNotificationData,
    registerForPushNotificationsAsync,
    syncLaunchNotificationResponse,
} from '../services/pushNotifications';

export default function PushNotificationsBridge() {
    const { user, token } = useAuth();
    const queryClient = useQueryClient();
    const registeredUserIdRef = useRef<string | null>(null);

    useEffect(() => {
        if (!user?.id || !token) {
            registeredUserIdRef.current = null;
            return;
        }

        if (registeredUserIdRef.current === user.id) {
            return;
        }

        registeredUserIdRef.current = user.id;

        void registerForPushNotificationsAsync().catch((error) => {
            console.warn('[PUSH] Registration failed', error);
        });
    }, [token, user?.id]);

    useEffect(() => {
        if (!user?.id || !token) {
            return;
        }

        const receivedSubscription =
            Notifications.addNotificationReceivedListener((notification) => {
                const activityId = extractActivityIdFromNotificationData(
                    notification.request.content.data,
                );

                queryClient.invalidateQueries({
                    queryKey: ['upcomingActivities'],
                });
                queryClient.invalidateQueries({
                    queryKey: ['matches'],
                });
                queryClient.invalidateQueries({
                    queryKey: ['candidateQueue'],
                });
                queryClient.invalidateQueries({
                    queryKey: ['messagesList'],
                });

                if (activityId) {
                    queryClient.invalidateQueries({
                        queryKey: ['messages', activityId],
                    });
                }
            });
        const responseSubscription = addPushResponseListener();
        const tokenSubscription = addPushTokenRefreshListener();

        void syncLaunchNotificationResponse();

        return () => {
            receivedSubscription.remove();
            responseSubscription.remove();
            tokenSubscription.remove();
        };
    }, [queryClient, token, user?.id]);

    return null;
}
