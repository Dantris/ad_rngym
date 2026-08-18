import React, { useEffect, useMemo, useState } from 'react';
import {
    View,
    Text,
    FlatList,
    TextInput,
    Pressable,
    StyleSheet,
    ActivityIndicator,
    Alert,
    SafeAreaView,
} from 'react-native';
import {
    useNavigation,
    useRoute,
    type RouteProp,
} from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
    getMessages,
    markMessagesRead,
    sendMessage,
    type Message,
    type MessagesResponse,
} from '../../api/messageApi';
import {
    getPastActivities,
    getUpcomingActivities,
    updateActivityCheckIn,
    type ActivitySummary,
    type PastActivitiesResponse,
    type SessionCheckInStatus,
    type UpcomingActivitiesResponse,
} from '../../api/activityApi';
import {
    blockUser,
    getSafetyStatus,
    unblockUser,
} from '../../api/safetyApi';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import {
    formatActivityScheduleLabel,
    formatConfirmedPlanSummary,
} from '../../utils/activityTime';
import { getCoordinationSignal } from '../../utils/activitySignals';
import { getCurrentLocale, translateText, useI18n } from '../../i18n/LanguageProvider';
import { useAuth } from '../../store/AuthProvider';
import type { MatchesStackParamList } from '../../navigation/MatchesNavigator';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import { buildPartnerProfileParamsFromActivity } from '../../utils/partnerProfile';
import { formatPublicName } from '../../utils/displayName';

type ChatRouteProp = RouteProp<MatchesStackParamList, 'MatchChat'>;

function formatMessageTime(value: string) {
    return new Date(value).toLocaleTimeString(getCurrentLocale(), {
        hour: '2-digit',
        minute: '2-digit',
    });
}

function getPartnerLine(activity?: ActivitySummary | null) {
    if (!activity?.partner) {
        return translateText('Session conversation');
    }

    return translateText('Training with {name}', {
        name: formatPublicName(activity.partner),
    });
}

function getPlanStatus(activity?: ActivitySummary | null) {
    if (activity?.sessionOutcome?.isPast) {
        return translateText('Past session');
    }

    if (!activity?.acceptedByUserId) {
        return translateText('Waiting');
    }

    return activity.confirmedStartsAt
        ? translateText('Confirmed')
        : translateText('Needs plan');
}

function getPlanBody(activity?: ActivitySummary | null) {
    if (!activity) {
        return translateText('Session details are loading.');
    }

    if (activity.sessionOutcome?.isPast) {
        return translateText(
            'This conversation stays here as a record of the session and how it came together.',
        );
    }

    if (!activity.acceptedByUserId) {
        return translateText(
            'This session has not been matched yet, so chat details are limited for now.',
        );
    }

    if (!activity.confirmedStartsAt) {
        return translateText(
            'Final meetup details are not locked in yet. Head back to the session detail screen if you want to confirm the exact time and meeting point.',
        );
    }

    return (
        formatConfirmedPlanSummary(
            activity.confirmedStartsAt,
            activity.meetingPoint,
        ) || translateText('Session details confirmed.')
    );
}

function formatCheckInLabel(status?: SessionCheckInStatus | null) {
    if (status === 'RUNNING_LATE') {
        return translateText('Running late');
    }
    if (status === 'ARRIVED') {
        return translateText('Arrived');
    }
    if (status === 'ON_MY_WAY') {
        return translateText('On my way');
    }

    return translateText('Not checked in');
}

function formatCheckInTimestamp(value?: string | null) {
    if (!value) {
        return null;
    }

    return new Date(value).toLocaleTimeString(getCurrentLocale(), {
        hour: '2-digit',
        minute: '2-digit',
    });
}

export default function ChatScreen() {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const navigation =
        useNavigation<NativeStackNavigationProp<MatchesStackParamList>>();
    const route = useRoute<ChatRouteProp>();
    const { token, user } = useAuth();
    const { t } = useI18n();
    const insets = useSafeAreaInsets();
    const qc = useQueryClient();
    const [text, setText] = useState('');

    const activityId = route.params?.activityId;
    const routeTitle = route.params?.title;

    useEffect(() => {
        if (!activityId) {
            return;
        }

        void markMessagesRead(activityId)
            .then(() => {
                qc.invalidateQueries({ queryKey: ['upcomingActivities'] });
                qc.invalidateQueries({ queryKey: ['pastActivities'] });
            })
            .catch((error) => {
                console.warn('markMessagesRead failed', error);
            });
    }, [activityId, qc]);

    const messagesQuery = useQuery<MessagesResponse, Error>({
        queryKey: ['messages', activityId],
        enabled: !!token && !!activityId,
        queryFn: () => getMessages(activityId!),
    });

    const upcomingQuery = useQuery<UpcomingActivitiesResponse, Error>({
        queryKey: ['upcomingActivities'],
        enabled: !!token && !!activityId,
        queryFn: getUpcomingActivities,
    });
    const pastQuery = useQuery<PastActivitiesResponse, Error>({
        queryKey: ['pastActivities'],
        enabled: !!token && !!activityId,
        queryFn: getPastActivities,
    });

    const activity = useMemo(() => {
        if (!activityId) {
            return null;
        }

        const upcomingItems = upcomingQuery.data
            ? [...upcomingQuery.data.created, ...upcomingQuery.data.joined]
            : [];
        const pastItems = pastQuery.data
            ? [...pastQuery.data.created, ...pastQuery.data.joined]
            : [];

        return [...upcomingItems, ...pastItems].find(
            (item) => item.id === activityId,
        ) || null;
    }, [activityId, pastQuery.data, upcomingQuery.data]);
    const coordinationSignal = useMemo(
        () => (activity ? getCoordinationSignal(activity) : null),
        [activity],
    );
    const partnerId = activity?.partner?.id;
    const { data: safetyStatus } = useQuery({
        queryKey: ['safetyStatus', partnerId],
        enabled: !!partnerId,
        queryFn: () => getSafetyStatus(partnerId!),
    });
    const isSafetyBlocked =
        !!safetyStatus?.blockedByMe || !!safetyStatus?.blockedMe;

    const sendMutation = useMutation({
        mutationFn: (body: string) => sendMessage(activityId!, body),
        onSuccess: () => {
            setText('');
            qc.invalidateQueries({ queryKey: ['messages', activityId] });
            qc.invalidateQueries({ queryKey: ['upcomingActivities'] });
            qc.invalidateQueries({ queryKey: ['pastActivities'] });
        },
        onError: (err: Error) => {
            Alert.alert(
                t('Could not send'),
                err.message || t('Please try again in a moment.'),
            );
        },
    });
    const checkInMutation = useMutation({
        mutationFn: (status: SessionCheckInStatus) =>
            updateActivityCheckIn(activityId!, { status }),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['upcomingActivities'] });
            qc.invalidateQueries({ queryKey: ['messages', activityId] });
        },
        onError: (error: Error) => {
            Alert.alert(
                t('Could not update check-in'),
                error.message || t('Please try again in a moment.'),
            );
        },
    });
    const blockMutation = useMutation({
        mutationFn: () =>
            safetyStatus?.blockedByMe && partnerId
                ? unblockUser(partnerId)
                : blockUser(partnerId!),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['safetyStatus', partnerId] });
            qc.invalidateQueries({ queryKey: ['matchSuggestions'] });
            qc.invalidateQueries({ queryKey: ['upcomingActivities'] });
            qc.invalidateQueries({ queryKey: ['pastActivities'] });
            qc.invalidateQueries({ queryKey: ['messages', activityId] });
        },
        onError: (error: Error) => {
            Alert.alert(
                t('Could not update block'),
                error.message || t('Please try again in a moment.'),
            );
        },
    });

    if (!activityId) {
        return (
            <SafeAreaView style={styles.safe}>
                <View style={styles.center}>
                    <Text style={styles.muted}>
                        {t(
                            'No activity selected. Open a session from Matches and try again.',
                        )}
                    </Text>
                </View>
            </SafeAreaView>
        );
    }

    const screenTitle = activity?.title || routeTitle || t('Session Chat');
    const messages = messagesQuery.data?.messages || [];
    const quickReplySuggestions = useMemo(
        () => [
            t('Perfect, see you then.'),
            t("I'll be there a few minutes early."),
            t('All set on my side.'),
        ],
        [t],
    );
    const sessionCheckIn = activity?.sessionCheckIn;
    const openPartnerProfile = () => {
        if (!activity) {
            return;
        }

        const params = buildPartnerProfileParamsFromActivity(activity);
        if (!params) {
            return;
        }

        navigation.navigate('PartnerProfile', params);
    };

    const toggleBlockPartner = () => {
        if (!partnerId) {
            return;
        }

        Alert.alert(
            safetyStatus?.blockedByMe
                ? t('Unblock this user?')
                : t('Block this user?'),
            safetyStatus?.blockedByMe
                ? t(
                      'They can appear in discovery and message flows again after unblocking.',
                  )
                : t(
                      'This stops new chat and hides them from discovery and partner selection.',
                  ),
            [
                { text: t('Cancel'), style: 'cancel' },
                {
                    text: safetyStatus?.blockedByMe ? t('Unblock') : t('Block'),
                    style: safetyStatus?.blockedByMe ? 'default' : 'destructive',
                    onPress: () => blockMutation.mutate(),
                },
            ],
        );
    };

    const renderItem = ({ item }: { item: Message }) => {
        const mine = item.senderId === user?.id;

        return (
            <View
                style={[
                    styles.msgBubble,
                    mine ? styles.msgMine : styles.msgTheirs,
                ]}
            >
                <Text
                    style={[
                        styles.msgText,
                        mine ? styles.msgTextMine : styles.msgTextTheirs,
                    ]}
                >
                    {item.body}
                </Text>
                <Text
                    style={[
                        styles.msgMeta,
                        mine ? styles.msgMetaMine : styles.msgMetaTheirs,
                    ]}
                >
                    {formatMessageTime(item.createdAt)}
                </Text>
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.safe}>
            <AmbientScreenBackground variant="detail" />
            <View
                style={[
                    styles.container,
                    {
                        paddingTop: (insets.top || 8) + 6,
                        paddingBottom: Math.max(insets.bottom, 8),
                    },
                ]}
            >
                <View style={styles.topRow}>
                    <Pressable
                        style={styles.iconBtn}
                        onPress={() => navigation.goBack()}
                    >
                        <Feather
                            name="chevron-left"
                            size={20}
                            color={theme.colors.text}
                        />
                    </Pressable>
                    <View style={styles.titleWrap}>
                        <Text style={styles.topLabel}>{t('Session Chat')}</Text>
                        <Text style={styles.topTitle} numberOfLines={1}>
                            {screenTitle}
                        </Text>
                        <Pressable
                            style={activity?.partner ? styles.topMetaBtn : undefined}
                            onPress={openPartnerProfile}
                            disabled={!activity?.partner}
                        >
                            <Text style={styles.topMeta} numberOfLines={1}>
                                {getPartnerLine(activity)}
                            </Text>
                        </Pressable>
                    </View>
                    <View style={styles.iconSpacer} />
                </View>

                <View
                    style={[
                        styles.planCard,
                        activity?.confirmedStartsAt
                            ? styles.planCardConfirmed
                            : styles.planCardPending,
                    ]}
                >
                    <View style={styles.planHeaderRow}>
                        <View style={styles.planTitleRow}>
                            <View style={styles.planIconWrap}>
                                <Feather
                                    name="map-pin"
                                    size={16}
                                    color={theme.colors.primary}
                                />
                            </View>
                            <Text style={styles.planLabel}>
                                {t('Pinned Session Plan')}
                            </Text>
                        </View>
                        <View
                            style={[
                                styles.planBadge,
                                activity?.confirmedStartsAt
                                    ? styles.planBadgeConfirmed
                                    : styles.planBadgePending,
                            ]}
                        >
                            <Text style={styles.planBadgeText}>
                                {getPlanStatus(activity)}
                            </Text>
                        </View>
                    </View>

                    <Text style={styles.planMain}>{getPlanBody(activity)}</Text>
                    {activity ? (
                        <Text style={styles.planSub}>
                            {t('Original post:')}{' '}
                            {formatActivityScheduleLabel(
                                activity.startsAt,
                                activity.isFlexibleSchedule,
                            )}
                        </Text>
                    ) : null}
                    {activity?.meetingNotes ? (
                        <Text style={styles.planNotes}>{activity.meetingNotes}</Text>
                    ) : null}
                    {sessionCheckIn ? (
                        <View style={styles.checkInStatusWrap}>
                            <View style={styles.checkInStatusCard}>
                                <Text style={styles.checkInStatusTitle}>
                                    {t('You')}
                                </Text>
                                <Text style={styles.checkInStatusValue}>
                                    {formatCheckInLabel(sessionCheckIn.myStatus)}
                                </Text>
                                {formatCheckInTimestamp(sessionCheckIn.myUpdatedAt) ? (
                                    <Text style={styles.checkInStatusMeta}>
                                        {formatCheckInTimestamp(
                                            sessionCheckIn.myUpdatedAt,
                                        )}
                                    </Text>
                                ) : null}
                            </View>
                            <View style={styles.checkInStatusCard}>
                                <Text style={styles.checkInStatusTitle}>
                                    {activity?.partner?.firstName || t('Partner')}
                                </Text>
                                <Text style={styles.checkInStatusValue}>
                                    {formatCheckInLabel(
                                        sessionCheckIn.partnerStatus,
                                    )}
                                </Text>
                                {formatCheckInTimestamp(
                                    sessionCheckIn.partnerUpdatedAt,
                                ) ? (
                                    <Text style={styles.checkInStatusMeta}>
                                        {formatCheckInTimestamp(
                                            sessionCheckIn.partnerUpdatedAt,
                                        )}
                                    </Text>
                                ) : null}
                            </View>
                        </View>
                    ) : null}
                    {sessionCheckIn?.isAvailable && !isSafetyBlocked ? (
                        <View style={styles.checkInActionWrap}>
                            <Text style={styles.checkInActionTitle}>
                                {t('Quick day-of check-in')}
                            </Text>
                            <Text style={styles.checkInActionText}>
                                {t(
                                    'Let your partner know whether you are heading out, running late, or already there.',
                                )}
                            </Text>
                            <View style={styles.checkInChipRow}>
                                {(
                                    [
                                        ['ON_MY_WAY', 'On my way'],
                                        ['RUNNING_LATE', 'Running late'],
                                        ['ARRIVED', 'Arrived'],
                                    ] as const
                                ).map(([status, label]) => (
                                    <Pressable
                                        key={status}
                                        style={[
                                            styles.checkInChip,
                                            sessionCheckIn.myStatus === status &&
                                                styles.checkInChipActive,
                                        ]}
                                        disabled={checkInMutation.isPending}
                                        onPress={() =>
                                            checkInMutation.mutate(status)
                                        }
                                    >
                                        <Text
                                            style={[
                                                styles.checkInChipText,
                                                sessionCheckIn.myStatus === status &&
                                                    styles.checkInChipTextActive,
                                            ]}
                                        >
                                            {label}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>
                        </View>
                    ) : null}
                    {coordinationSignal ? (
                        <View
                            style={[
                                styles.signalCard,
                                coordinationSignal.tone === 'warning'
                                    ? styles.signalCardWarning
                                    : coordinationSignal.tone === 'success'
                                        ? styles.signalCardSuccess
                                        : styles.signalCardInfo,
                            ]}
                        >
                            <View style={styles.signalHeader}>
                                <Feather
                                    name={
                                        coordinationSignal.tone === 'warning'
                                            ? 'alert-triangle'
                                            : coordinationSignal.tone === 'success'
                                                ? 'check-circle'
                                                : 'message-circle'
                                    }
                                    size={14}
                                    color={
                                        coordinationSignal.tone === 'warning'
                                            ? theme.colors.warning
                                            : coordinationSignal.tone === 'success'
                                                ? '#15803D'
                                                : theme.colors.primary
                                    }
                                />
                                <Text style={styles.signalLabel}>
                                    {coordinationSignal.label}
                                </Text>
                            </View>
                            <Text style={styles.signalBody}>
                                {coordinationSignal.message}
                            </Text>
                            {coordinationSignal.tone === 'success' &&
                            !isSafetyBlocked ? (
                                <View style={styles.quickReplyRow}>
                                    {quickReplySuggestions.map((suggestion) => (
                                        <Pressable
                                            key={suggestion}
                                            style={styles.quickReplyChip}
                                            onPress={() => setText(suggestion)}
                                        >
                                            <Text style={styles.quickReplyChipText}>
                                                {suggestion}
                                            </Text>
                                        </Pressable>
                                    ))}
                                </View>
                            ) : null}
                        </View>
                    ) : null}
                    {activity?.partner ? (
                        <View style={styles.safetyActions}>
                            {isSafetyBlocked ? (
                                <View style={styles.safetyNotice}>
                                    <Feather
                                        name="shield-off"
                                        size={14}
                                        color={theme.colors.warning}
                                    />
                                    <Text style={styles.safetyNoticeText}>
                                        {safetyStatus?.blockedByMe
                                            ? t(
                                                  'You blocked this person. Chat is now disabled.',
                                              )
                                            : t(
                                                  'This person blocked you. Chat is unavailable.',
                                              )}
                                    </Text>
                                </View>
                            ) : null}
                            <View style={styles.safetyBtnRow}>
                                <Pressable
                                    style={styles.safetyBtn}
                                    disabled={blockMutation.isPending}
                                    onPress={toggleBlockPartner}
                                >
                                    <Text style={styles.safetyBtnText}>
                                        {safetyStatus?.blockedByMe
                                            ? t('Unblock')
                                            : t('Block')}
                                    </Text>
                                </Pressable>
                                <Pressable
                                    style={styles.safetyBtn}
                                    onPress={() =>
                                        navigation.navigate('ReportUser', {
                                            targetUserId: activity.partner!.id,
                                            targetName: formatPublicName(activity.partner),
                                            activityId: activity.id,
                                            originLabel: 'chat',
                                        })
                                    }
                                >
                                    <Text style={styles.safetyBtnText}>
                                        {t('Report')}
                                    </Text>
                                </Pressable>
                            </View>
                        </View>
                    ) : null}
                </View>

                <View style={styles.messagesWrap}>
                    {messagesQuery.isLoading ? (
                        <View style={styles.center}>
                            <ActivityIndicator color={theme.colors.primary} />
                            <Text style={styles.stateText}>
                                {t('Loading conversation')}
                            </Text>
                        </View>
                    ) : messagesQuery.isError ? (
                        <View style={styles.center}>
                            <Feather
                                name="alert-circle"
                                size={24}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.stateText}>
                                {messagesQuery.error.message ||
                                    t('Failed to load messages.')}
                            </Text>
                        </View>
                    ) : messages.length === 0 ? (
                        <View style={styles.center}>
                            <Feather
                                name="message-circle"
                                size={24}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.stateText}>
                                {t(
                                    'No messages yet. Start with a quick hello and sort out any last details here.',
                                )}
                            </Text>
                        </View>
                    ) : (
                        <FlatList
                            data={messages}
                            keyExtractor={(item) => item.id}
                            renderItem={renderItem}
                            contentContainerStyle={styles.listContent}
                            keyboardShouldPersistTaps="handled"
                        />
                    )}
                </View>

                <View style={styles.inputRow}>
                    <TextInput
                        style={styles.input}
                        value={text}
                        onChangeText={setText}
                        editable={!isSafetyBlocked}
                        placeholder={
                            isSafetyBlocked
                                ? t(
                                      'Chat disabled because one of you blocked the other',
                                  )
                                : t('Type a message...')
                        }
                        placeholderTextColor={theme.colors.textSoft}
                    />
                    <Pressable
                    style={[
                        styles.sendBtn,
                            (!text.trim() ||
                                sendMutation.isPending ||
                                isSafetyBlocked) &&
                                styles.sendBtnDisabled,
                        ]}
                        disabled={
                            !text.trim() ||
                            sendMutation.isPending ||
                            isSafetyBlocked
                        }
                        onPress={() => sendMutation.mutate(text.trim())}
                    >
                        {sendMutation.isPending ? (
                            <ActivityIndicator color={theme.colors.white} />
                        ) : (
                            <Text style={styles.sendText}>{t('Send')}</Text>
                        )}
                    </Pressable>
                </View>
            </View>
        </SafeAreaView>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    safe: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    container: {
        flex: 1,
        paddingHorizontal: 16,
    },
    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
        gap: 12,
    },
    iconBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...softShadow,
    },
    iconSpacer: {
        width: 36,
        height: 36,
    },
    titleWrap: {
        flex: 1,
        alignItems: 'center',
    },
    topMetaBtn: {
        alignSelf: 'center',
    },
    topLabel: {
        color: theme.colors.textSoft,
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 0.7,
        textTransform: 'uppercase',
        marginBottom: 4,
    },
    topTitle: {
        color: theme.colors.text,
        fontSize: 18,
        fontWeight: '900',
    },
    topMeta: {
        color: theme.colors.textMuted,
        fontSize: 12,
        marginTop: 4,
    },
    planCard: {
        borderRadius: 20,
        borderWidth: 1,
        padding: 16,
        marginBottom: 12,
        backgroundColor: theme.colors.surface,
        ...softShadow,
    },
    planCardPending: {
        borderColor: '#F1D2A1',
    },
    planCardConfirmed: {
        borderColor: '#BFE9D7',
    },
    planHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 10,
    },
    planTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        flex: 1,
    },
    planIconWrap: {
        width: 30,
        height: 30,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.primarySoft,
    },
    planLabel: {
        color: theme.colors.text,
        fontSize: 14,
        fontWeight: '900',
    },
    planBadge: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
    },
    planBadgePending: {
        backgroundColor: theme.colors.warningSoft,
        borderColor: '#F1D2A1',
    },
    planBadgeConfirmed: {
        backgroundColor: theme.colors.successSoft,
        borderColor: '#BFE9D7',
    },
    planBadgeText: {
        color: theme.colors.textMuted,
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    planMain: {
        color: theme.colors.text,
        fontSize: 16,
        fontWeight: '800',
        lineHeight: 22,
        marginBottom: 8,
    },
    planSub: {
        color: theme.colors.textSoft,
        lineHeight: 20,
    },
    planNotes: {
        color: theme.colors.textMuted,
        lineHeight: 20,
        marginTop: 10,
    },
    checkInStatusWrap: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 12,
    },
    checkInStatusCard: {
        flex: 1,
        borderRadius: 16,
        padding: 12,
        backgroundColor: theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    checkInStatusTitle: {
        color: theme.colors.textSoft,
        fontSize: 11,
        fontWeight: '800',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: 6,
    },
    checkInStatusValue: {
        color: theme.colors.text,
        fontWeight: '900',
    },
    checkInStatusMeta: {
        color: theme.colors.textMuted,
        fontSize: 12,
        marginTop: 4,
    },
    checkInActionWrap: {
        marginTop: 12,
        padding: 12,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        backgroundColor: theme.colors.primarySoft,
    },
    checkInActionTitle: {
        color: theme.colors.text,
        fontWeight: '900',
        marginBottom: 4,
    },
    checkInActionText: {
        color: theme.colors.textMuted,
        lineHeight: 18,
        fontSize: 12,
    },
    checkInChipRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 12,
    },
    checkInChip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        backgroundColor: theme.colors.white,
    },
    checkInChipActive: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    checkInChipText: {
        color: theme.colors.primary,
        fontWeight: '800',
        fontSize: 12,
    },
    checkInChipTextActive: {
        color: theme.colors.white,
    },
    signalCard: {
        marginTop: 12,
        borderRadius: 16,
        borderWidth: 1,
        padding: 12,
    },
    signalCardWarning: {
        backgroundColor: theme.colors.warningSoft,
        borderColor: '#F1D2A1',
    },
    signalCardInfo: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.borderStrong,
    },
    signalCardSuccess: {
        backgroundColor: theme.colors.successSoft,
        borderColor: '#BFE9D7',
    },
    signalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 8,
    },
    signalLabel: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 12,
        letterSpacing: 0.5,
    },
    signalBody: {
        color: theme.colors.textMuted,
        lineHeight: 20,
    },
    quickReplyRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 12,
    },
    quickReplyChip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#BFE9D7',
        backgroundColor: '#F0FDF4',
    },
    quickReplyChipText: {
        color: '#166534',
        fontWeight: '800',
        fontSize: 12,
    },
    safetyActions: {
        marginTop: 12,
        gap: 10,
    },
    safetyNotice: {
        padding: 12,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#F1D2A1',
        backgroundColor: theme.colors.warningSoft,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    safetyNoticeText: {
        color: theme.colors.textMuted,
        lineHeight: 18,
        fontSize: 12,
        fontWeight: '700',
        flex: 1,
    },
    safetyBtnRow: {
        flexDirection: 'row',
        gap: 10,
    },
    safetyBtn: {
        flex: 1,
        minHeight: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    safetyBtnText: {
        color: theme.colors.text,
        fontWeight: '800',
    },
    messagesWrap: {
        flex: 1,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        overflow: 'hidden',
        ...softShadow,
    },
    listContent: {
        padding: 12,
        paddingBottom: 16,
    },
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        gap: 10,
    },
    muted: {
        color: theme.colors.textMuted,
        textAlign: 'center',
        lineHeight: 20,
    },
    stateText: {
        color: theme.colors.textMuted,
        textAlign: 'center',
        lineHeight: 20,
        maxWidth: 280,
    },
    msgBubble: {
        maxWidth: '82%',
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 16,
        marginBottom: 8,
        borderWidth: 1,
    },
    msgMine: {
        alignSelf: 'flex-end',
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
        borderBottomRightRadius: 6,
    },
    msgTheirs: {
        alignSelf: 'flex-start',
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.borderStrong,
        borderBottomLeftRadius: 6,
    },
    msgText: {
        lineHeight: 20,
    },
    msgTextMine: {
        color: theme.colors.white,
    },
    msgTextTheirs: {
        color: theme.colors.text,
    },
    msgMeta: {
        fontSize: 10,
        marginTop: 6,
        textAlign: 'right',
    },
    msgMetaMine: {
        color: 'rgba(255,255,255,0.8)',
    },
    msgMetaTheirs: {
        color: theme.colors.textSoft,
    },
    inputRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 12,
        alignItems: 'center',
    },
    input: {
        flex: 1,
        backgroundColor: theme.colors.surface,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingHorizontal: 14,
        paddingVertical: 12,
        color: theme.colors.text,
    },
    sendBtn: {
        minWidth: 74,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.primary,
        ...softShadow,
    },
    sendBtnDisabled: {
        opacity: 0.6,
    },
    sendText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
});
