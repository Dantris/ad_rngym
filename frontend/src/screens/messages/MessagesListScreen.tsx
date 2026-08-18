import React, { useMemo, useState } from 'react';
import {
    SafeAreaView,
    ScrollView,
    View,
    Text,
    StyleSheet,
    TextInput,
    Pressable,
    ActivityIndicator,
    type GestureResponderEvent,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import Avatar from '../../components/common/Avatar';
import FloatingAccentBubble from '../../components/common/FloatingAccentBubble';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import {
    getUpcomingActivities,
    type ActivitySummary,
} from '../../api/activityApi';
import type {
    MatchRole,
    MatchesStackParamList,
} from '../../navigation/MatchesNavigator';
import { useAuth } from '../../store/AuthProvider';
import { getCurrentLocale, translateText, useI18n } from '../../i18n/LanguageProvider';
import {
    formatActivityScheduleLabel,
    formatConfirmedPlanSummary,
} from '../../utils/activityTime';
import { getCoordinationSignal } from '../../utils/activitySignals';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import { buildPartnerProfileParamsFromActivity } from '../../utils/partnerProfile';
import { formatPublicName } from '../../utils/displayName';

type Nav = NativeStackNavigationProp<MatchesStackParamList, 'MessagesHub'>;

type ThreadItem = {
    role: MatchRole;
    activity: ActivitySummary;
};

type ChatGroup = {
    partnerId: string;
    partnerName: string;
    partnerProfilePicture?: string | null;
    latestItem: ThreadItem;
    activeSessionCount: number;
    unreadCount: number;
};

function getThreadTimestamp(activity: ActivitySummary) {
    return new Date(
        activity.lastMessage?.createdAt ||
            activity.confirmedStartsAt ||
            activity.startsAt,
    ).getTime();
}

function formatThreadTime(activity: ActivitySummary) {
    const source =
        activity.lastMessage?.createdAt ||
        activity.confirmedStartsAt ||
        activity.startsAt;

    return new Date(source).toLocaleDateString(getCurrentLocale(), {
        month: 'short',
        day: 'numeric',
    });
}

function formatConversationPreview(
    activity: ActivitySummary,
    currentUserId?: string,
) {
    const signal = getCoordinationSignal(activity);
    if (signal) {
        return signal.message;
    }

    if (activity.lastMessage) {
        const prefix =
            activity.lastMessage.senderId === currentUserId
                ? translateText('You: ')
                : '';
        return `${prefix}${activity.lastMessage.body}`;
    }

    if (activity.confirmedStartsAt) {
        return translateText('Confirmed {summary}', {
            summary:
                formatConfirmedPlanSummary(
                    activity.confirmedStartsAt,
                    activity.meetingPoint,
                ) || '',
        });
    }

    return translateText('Say hi and keep this session moving.');
}

function formatConversationMeta(activity: ActivitySummary) {
    return formatActivityScheduleLabel(
        activity.confirmedStartsAt || activity.startsAt,
        !activity.confirmedStartsAt && !!activity.isFlexibleSchedule,
    );
}

export default function MessagesListScreen() {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const navigation = useNavigation<Nav>();
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const { t } = useI18n();
    const [query, setQuery] = useState('');

    const {
        data: upcomingData,
        isLoading,
        error,
        refetch,
    } = useQuery({
        queryKey: ['upcomingActivities'],
        queryFn: getUpcomingActivities,
    });

    const chatGroups = useMemo(() => {
        const items: ThreadItem[] = [
            ...((upcomingData?.created || []).map((activity) => ({
                role: 'Created' as const,
                activity,
            }))),
            ...((upcomingData?.joined || []).map((activity) => ({
                role: 'Joined' as const,
                activity,
            }))),
        ].filter((item) => !!item.activity.partner);

        const grouped = new Map<string, ThreadItem[]>();
        for (const item of items) {
            const partner = item.activity.partner;
            if (!partner) {
                continue;
            }
            const existing = grouped.get(partner.id);
            if (existing) {
                existing.push(item);
            } else {
                grouped.set(partner.id, [item]);
            }
        }

        return Array.from(grouped.entries())
            .map(([partnerId, partnerItems]) => {
                const sorted = [...partnerItems].sort(
                    (a, b) =>
                        getThreadTimestamp(b.activity) -
                        getThreadTimestamp(a.activity),
                );
                const latestItem = sorted[0];
                const partner = latestItem.activity.partner!;

                return {
                    partnerId,
                    partnerName: formatPublicName(partner),
                    partnerProfilePicture: partner.profilePicture,
                    latestItem,
                    activeSessionCount: sorted.length,
                    unreadCount: sorted.reduce(
                        (total, item) => total + (item.activity.unreadCount || 0),
                        0,
                    ),
                };
            })
            .sort((a, b) => {
                if (a.unreadCount !== b.unreadCount) {
                    return b.unreadCount - a.unreadCount;
                }

                return (
                    getThreadTimestamp(b.latestItem.activity) -
                    getThreadTimestamp(a.latestItem.activity)
                );
            });
    }, [upcomingData?.created, upcomingData?.joined]);

    const searchTerm = query.trim().toLowerCase();

    const filteredGroups = useMemo(() => {
        if (!searchTerm) {
            return chatGroups;
        }

        return chatGroups.filter((group) => {
            const latest = group.latestItem.activity;
            const haystack = [
                group.partnerName,
                latest.title,
                latest.lastMessage?.body,
                latest.meetingPoint,
                latest.meetingNotes,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return haystack.includes(searchTerm);
        });
    }, [chatGroups, searchTerm]);

    const unreadCount = filteredGroups.reduce(
        (total, group) => total + group.unreadCount,
        0,
    );

    const openPartnerProfile = (
        item: ThreadItem,
        event?: GestureResponderEvent,
    ) => {
        event?.stopPropagation?.();
        const params = buildPartnerProfileParamsFromActivity(item.activity);
        if (!params) {
            return;
        }

        navigation.navigate('PartnerProfile', params);
    };

    const openThread = (item: ThreadItem) => {
        navigation.navigate('MatchChat', {
            activityId: item.activity.id,
            title:
                item.activity.partner
                    ? formatPublicName(item.activity.partner)
                    : item.activity.title,
        });
    };

    return (
        <SafeAreaView style={styles.safe}>
            <AmbientScreenBackground variant="chats" />
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                    paddingBottom: 32,
                    paddingTop: (insets.top || 8) + 8,
                }}
            >
                <View style={styles.hero}>
                    <View style={styles.headerRow}>
                        <View style={styles.headerTextWrap}>
                            <Text style={styles.title}>{t('Messages')}</Text>
                            <Text style={styles.subtitle}>
                                {t('Your active conversations live here.')}
                            </Text>
                        </View>
                        <FloatingAccentBubble
                            label={t('Chats')}
                            icon="message-circle"
                            style={styles.headerBubble}
                        />
                    </View>

                    <View style={styles.statsRow}>
                        <View style={styles.statPill}>
                            <Text style={styles.statValue}>
                                {filteredGroups.length}
                            </Text>
                            <Text style={styles.statLabel}>{t('Open chats')}</Text>
                        </View>
                        <View style={styles.statPill}>
                            <Text style={styles.statValue}>{unreadCount}</Text>
                            <Text style={styles.statLabel}>{t('Unread')}</Text>
                        </View>
                    </View>

                    <View style={styles.searchBox}>
                        <Feather
                            name="search"
                            size={18}
                            color={theme.colors.textSoft}
                        />
                        <TextInput
                            style={styles.searchInput}
                            placeholder={t('Search active chats')}
                            placeholderTextColor={theme.colors.textSoft}
                            value={query}
                            onChangeText={setQuery}
                        />
                    </View>
                </View>

                <View style={styles.contentWrap}>
                    {isLoading ? (
                        <View style={styles.stateCard}>
                            <ActivityIndicator color={theme.colors.primary} />
                            <Text style={styles.stateTitle}>
                                {t('Loading conversations')}
                            </Text>
                            <Text style={styles.stateBody}>
                                {t('Pulling together your active chats.')}
                            </Text>
                        </View>
                    ) : error ? (
                        <View style={styles.stateCard}>
                            <Feather
                                name="alert-circle"
                                size={22}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.stateTitle}>
                                {t('Could not load conversations')}
                            </Text>
                            <Text style={styles.stateBody}>{error.message}</Text>
                            <Pressable
                                style={styles.retryBtn}
                                onPress={() => refetch()}
                            >
                                <Text style={styles.retryBtnText}>
                                    {t('Try again')}
                                </Text>
                            </Pressable>
                        </View>
                    ) : filteredGroups.length === 0 ? (
                        <View style={styles.stateCard}>
                            <Feather
                                name="message-circle"
                                size={22}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.stateTitle}>
                                {t('No open chats yet')}
                            </Text>
                            <Text style={styles.stateBody}>
                                {t(
                                    'When a match starts talking, it will show up here. Older meetups live under Matches history.',
                                )}
                            </Text>
                        </View>
                    ) : (
                        <>
                            <Text style={styles.sectionTitle}>
                                {t('Recent chats')}
                            </Text>

                            {filteredGroups.map((group) => {
                                const latest = group.latestItem.activity;
                                return (
                                    <Pressable
                                        key={group.partnerId}
                                        style={styles.chatRow}
                                        onPress={() => openThread(group.latestItem)}
                                    >
                                        <Pressable
                                            onPress={(event) =>
                                                openPartnerProfile(
                                                    group.latestItem,
                                                    event,
                                                )
                                            }
                                            style={styles.identityWrap}
                                        >
                                            <Avatar
                                                uri={group.partnerProfilePicture}
                                                name={group.partnerName}
                                                size={58}
                                            />
                                            <View style={styles.chatBody}>
                                                <View style={styles.chatTopRow}>
                                                    <Text
                                                        style={styles.chatName}
                                                        numberOfLines={1}
                                                    >
                                                        {group.partnerName}
                                                    </Text>
                                                    <Text style={styles.chatTime}>
                                                        {formatThreadTime(latest)}
                                                    </Text>
                                                </View>
                                                <Text
                                                    style={styles.chatSessionMeta}
                                                    numberOfLines={1}
                                                >
                                                    {latest.title} •{' '}
                                                    {formatConversationMeta(latest)}
                                                </Text>
                                                <Text
                                                    style={styles.chatPreview}
                                                    numberOfLines={2}
                                                >
                                                    {formatConversationPreview(
                                                        latest,
                                                        user?.id,
                                                    )}
                                                </Text>
                                                {group.activeSessionCount > 1 ? (
                                                    <View style={styles.chatBottomRow}>
                                                        <View
                                                            style={
                                                                styles.sessionCountBadge
                                                            }
                                                        >
                                                            <Text
                                                                style={
                                                                    styles.sessionCountBadgeText
                                                                }
                                                            >
                                                                {t(
                                                                    group.activeSessionCount ===
                                                                        1
                                                                        ? '{count} active session'
                                                                        : '{count} active sessions',
                                                                    {
                                                                        count: group.activeSessionCount,
                                                                    },
                                                                )}
                                                            </Text>
                                                        </View>
                                                    </View>
                                                ) : null}
                                            </View>
                                        </Pressable>

                                        <View style={styles.chatAside}>
                                            {group.unreadCount > 0 ? (
                                                <View style={styles.unreadBubble}>
                                                    <Text
                                                        style={
                                                            styles.unreadBubbleText
                                                        }
                                                    >
                                                        {group.unreadCount}
                                                    </Text>
                                                </View>
                                            ) : null}
                                            <Feather
                                                name="chevron-right"
                                                size={18}
                                                color={theme.colors.textSoft}
                                            />
                                        </View>
                                    </Pressable>
                                );
                            })}
                        </>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const createStyles = (theme: AppTheme) =>
    StyleSheet.create({
        safe: {
            flex: 1,
            backgroundColor: theme.colors.background,
        },
        hero: {
            paddingHorizontal: 16,
            paddingBottom: 10,
        },
        headerRow: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            marginBottom: 18,
        },
        headerTextWrap: {
            flex: 1,
            maxWidth: '70%',
        },
        headerBubble: {
            marginTop: 4,
        },
        title: {
            color: theme.colors.text,
            fontSize: 30,
            fontWeight: '900',
        },
        subtitle: {
            marginTop: 6,
            color: theme.colors.textMuted,
            fontSize: 15,
            lineHeight: 22,
        },
        statsRow: {
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 10,
            marginBottom: 16,
        },
        statPill: {
            minWidth: 122,
            paddingHorizontal: 18,
            paddingVertical: 12,
            borderRadius: 20,
            alignItems: 'center',
            backgroundColor:
                theme.mode === 'dark'
                    ? 'rgba(255,255,255,0.12)'
                    : 'rgba(255,255,255,0.78)',
            borderWidth: 1,
            borderColor:
                theme.mode === 'dark'
                    ? 'rgba(255,255,255,0.16)'
                    : 'rgba(255,255,255,0.72)',
        },
        statValue: {
            color: theme.colors.text,
            fontSize: 22,
            fontWeight: '900',
        },
        statLabel: {
            marginTop: 3,
            color: theme.colors.textMuted,
            fontSize: 12,
            fontWeight: '800',
        },
        searchBox: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: theme.colors.surface,
            borderRadius: 18,
            paddingHorizontal: 14,
            height: 52,
            borderWidth: 1,
            borderColor: theme.colors.border,
            ...softShadow,
        },
        searchInput: {
            flex: 1,
            color: theme.colors.text,
        },
        contentWrap: {
            paddingHorizontal: 16,
            paddingBottom: 32,
        },
        sectionTitle: {
            color: theme.colors.text,
            fontSize: 15,
            fontWeight: '900',
            marginBottom: 12,
        },
        stateCard: {
            backgroundColor: theme.colors.surface,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: theme.colors.border,
            padding: 18,
            gap: 10,
            ...softShadow,
        },
        stateTitle: {
            color: theme.colors.text,
            fontSize: 18,
            fontWeight: '900',
        },
        stateBody: {
            color: theme.colors.textMuted,
            fontSize: 14,
            lineHeight: 21,
        },
        retryBtn: {
            alignSelf: 'flex-start',
            marginTop: 2,
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 999,
            backgroundColor: theme.colors.primary,
        },
        retryBtnText: {
            color: theme.colors.white,
            fontSize: 12,
            fontWeight: '900',
        },
        chatRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingHorizontal: 14,
            paddingVertical: 14,
            marginBottom: 10,
            borderRadius: 24,
            backgroundColor: theme.colors.surface,
            borderWidth: 1,
            borderColor: theme.colors.border,
            ...softShadow,
        },
        identityWrap: {
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
        },
        chatBody: {
            flex: 1,
        },
        chatTopRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
        },
        chatName: {
            flex: 1,
            color: theme.colors.text,
            fontSize: 18,
            fontWeight: '900',
        },
        chatTime: {
            color: theme.colors.textSoft,
            fontSize: 12,
            fontWeight: '700',
        },
        chatSessionMeta: {
            marginTop: 3,
            color: theme.colors.textSoft,
            fontSize: 12,
            fontWeight: '700',
        },
        chatPreview: {
            marginTop: 8,
            color: theme.colors.textMuted,
            fontSize: 14,
            lineHeight: 20,
        },
        chatBottomRow: {
            marginTop: 10,
            flexDirection: 'row',
            alignItems: 'center',
        },
        sessionCountBadge: {
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: theme.colors.primarySoft,
            borderWidth: 1,
            borderColor: theme.colors.borderStrong,
        },
        sessionCountBadgeText: {
            color: theme.colors.primary,
            fontSize: 11,
            fontWeight: '800',
        },
        chatAside: {
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
        },
        unreadBubble: {
            minWidth: 26,
            height: 26,
            paddingHorizontal: 7,
            borderRadius: 13,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.colors.primary,
        },
        unreadBubbleText: {
            color: theme.colors.white,
            fontSize: 12,
            fontWeight: '900',
        },
    });
