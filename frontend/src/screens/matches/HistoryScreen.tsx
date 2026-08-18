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
import { getPastActivities, type ActivitySummary } from '../../api/activityApi';
import type {
    MatchRole,
    MatchesStackParamList,
} from '../../navigation/MatchesNavigator';
import { getCurrentLocale, translateText, useI18n } from '../../i18n/LanguageProvider';
import {
    formatActivityScheduleLabel,
    formatConfirmedPlanSummary,
} from '../../utils/activityTime';
import { formatOutcomeSummary } from '../../utils/sessionOutcome';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import { buildPartnerProfileParamsFromActivity } from '../../utils/partnerProfile';
import { formatPublicName } from '../../utils/displayName';

type Nav = NativeStackNavigationProp<MatchesStackParamList, 'HistoryHub'>;

type ThreadItem = {
    role: MatchRole;
    activity: ActivitySummary;
};

type PersonHistoryGroup = {
    partnerId: string;
    partnerName: string;
    partnerProfilePicture?: string | null;
    allItems: ThreadItem[];
    latestItem: ThreadItem;
};

function getThreadTimestamp(activity: ActivitySummary) {
    return new Date(
        activity.lastMessage?.createdAt ||
            activity.sessionOutcome?.actualStartsAt ||
            activity.confirmedStartsAt ||
            activity.startsAt,
    ).getTime();
}

function formatThreadTime(activity: ActivitySummary) {
    const source =
        activity.lastMessage?.createdAt ||
        activity.sessionOutcome?.actualStartsAt ||
        activity.confirmedStartsAt ||
        activity.startsAt;

    return new Date(source).toLocaleDateString(getCurrentLocale(), {
        month: 'short',
        day: 'numeric',
    });
}

function formatThreadPreview(activity: ActivitySummary) {
    if (activity.lastMessage) {
        return activity.lastMessage.body;
    }

    if (activity.sessionOutcome?.isPast) {
        return formatOutcomeSummary(activity, activity.partner?.firstName);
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

    return translateText('Past session');
}

function formatThreadMeta(activity: ActivitySummary) {
    return formatActivityScheduleLabel(
        activity.sessionOutcome?.actualStartsAt ||
            activity.confirmedStartsAt ||
            activity.startsAt,
        !activity.confirmedStartsAt && !!activity.isFlexibleSchedule,
    );
}

export default function HistoryScreen() {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const navigation = useNavigation<Nav>();
    const insets = useSafeAreaInsets();
    const { t } = useI18n();
    const [query, setQuery] = useState('');
    const [expandedPartnerId, setExpandedPartnerId] = useState<string | null>(
        null,
    );

    const { data, isLoading, error, refetch } = useQuery({
        queryKey: ['pastActivities'],
        queryFn: getPastActivities,
    });

    const groups = useMemo(() => {
        const items: ThreadItem[] = [
            ...((data?.created || []).map((activity) => ({
                role: 'Created' as const,
                activity,
            }))),
            ...((data?.joined || []).map((activity) => ({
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
                    allItems: sorted,
                    latestItem,
                };
            })
            .sort(
                (a, b) =>
                    getThreadTimestamp(b.latestItem.activity) -
                    getThreadTimestamp(a.latestItem.activity),
            );
    }, [data?.created, data?.joined]);

    const searchTerm = query.trim().toLowerCase();
    const filteredGroups = useMemo(() => {
        if (!searchTerm) {
            return groups;
        }

        return groups.filter((group) => {
            const haystack = [
                group.partnerName,
                ...group.allItems.flatMap((item) => [
                    item.activity.title,
                    item.activity.lastMessage?.body,
                    item.activity.sessionOutcome?.status,
                    item.activity.meetingPoint,
                ]),
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return haystack.includes(searchTerm);
        });
    }, [groups, searchTerm]);

    const totalPastSessions = filteredGroups.reduce(
        (total, group) => total + group.allItems.length,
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

    const openLatestSession = (item: ThreadItem) => {
        navigation.navigate('MatchDetail', {
            role: item.role,
            activity: item.activity,
            focusOutcomeEditor: !!item.activity.sessionOutcome?.needsMyResponse,
        });
    };

    const togglePartner = (
        partnerId: string,
        event?: GestureResponderEvent,
    ) => {
        event?.stopPropagation?.();
        setExpandedPartnerId((current) =>
            current === partnerId ? null : partnerId,
        );
    };

    return (
        <SafeAreaView style={styles.safe}>
            <AmbientScreenBackground variant="matches" />
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                    paddingBottom: 32,
                    paddingTop: (insets.top || 8) + 8,
                }}
            >
                <View style={styles.hero}>
                    <View style={styles.headerRow}>
                        <Pressable
                            style={styles.backBtn}
                            onPress={() => navigation.goBack()}
                        >
                            <Feather
                                name="chevron-left"
                                size={18}
                                color={theme.colors.text}
                            />
                        </Pressable>
                        <View style={styles.headerTextWrap}>
                            <Text style={styles.title}>{t('History')}</Text>
                            <Text style={styles.subtitle}>
                                {t(
                                    'Past meetups and older session threads stay here.',
                                )}
                            </Text>
                        </View>
                        <FloatingAccentBubble
                            label={t('History')}
                            icon="clock"
                            style={styles.headerBubble}
                        />
                    </View>

                    <View style={styles.statsRow}>
                        <View style={styles.statPill}>
                            <Text style={styles.statValue}>
                                {totalPastSessions}
                            </Text>
                            <Text style={styles.statLabel}>
                                {t('Past sessions')}
                            </Text>
                        </View>
                        <View style={styles.statPill}>
                            <Text style={styles.statValue}>
                                {filteredGroups.length}
                            </Text>
                            <Text style={styles.statLabel}>{t('People')}</Text>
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
                            placeholder={t('Search past sessions or people')}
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
                                {t('Pulling together your past sessions.')}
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
                                {t('Could not load history')}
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
                                name="clock"
                                size={22}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.stateTitle}>{t('No history yet')}</Text>
                            <Text style={styles.stateBody}>
                                {t(
                                    'Completed, canceled, and older meetups will collect here.',
                                )}
                            </Text>
                        </View>
                    ) : (
                        <>
                            <Text style={styles.sectionTitle}>
                                {t('Your past sessions by person')}
                            </Text>
                            <Text style={styles.sectionSubtitle}>
                                {t(
                                    'Keep older meetups grouped by the person you trained with.',
                                )}
                            </Text>

                            {filteredGroups.map((group) => {
                                const latestActivity = group.latestItem.activity;
                                const isExpanded =
                                    expandedPartnerId === group.partnerId;

                                return (
                                    <View
                                        key={group.partnerId}
                                        style={styles.personCard}
                                    >
                                        <View style={styles.personHeader}>
                                            <Pressable
                                                style={styles.personIdentityBtn}
                                                onPress={(event) =>
                                                    openPartnerProfile(
                                                        group.latestItem,
                                                        event,
                                                    )
                                                }
                                            >
                                                <Avatar
                                                    uri={
                                                        group.partnerProfilePicture
                                                    }
                                                    name={group.partnerName}
                                                    size={58}
                                                />
                                                <View style={styles.personIdentityText}>
                                                    <Text style={styles.personName}>
                                                        {group.partnerName}
                                                    </Text>
                                                    <Text
                                                        style={styles.personMeta}
                                                        numberOfLines={2}
                                                    >
                                                        {latestActivity.title} •{' '}
                                                        {formatThreadMeta(
                                                            latestActivity,
                                                        )}
                                                    </Text>
                                                </View>
                                            </Pressable>

                                            <Text style={styles.personTime}>
                                                {formatThreadTime(
                                                    latestActivity,
                                                )}
                                            </Text>
                                        </View>

                                        <View style={styles.badgeRow}>
                                            <View style={styles.badge}>
                                                <Text style={styles.badgeText}>
                                                    {t(
                                                        group.allItems.length === 1
                                                            ? '{count} past session'
                                                            : '{count} past sessions',
                                                        {
                                                            count: group.allItems.length,
                                                        },
                                                    )}
                                                </Text>
                                            </View>
                                        </View>

                                        <Text
                                            style={styles.personPreview}
                                            numberOfLines={3}
                                        >
                                            {formatThreadPreview(latestActivity)}
                                        </Text>

                                        <View style={styles.personActionRow}>
                                            <Pressable
                                                style={styles.personPrimaryBtn}
                                                onPress={() =>
                                                    openLatestSession(
                                                        group.latestItem,
                                                    )
                                                }
                                            >
                                                <Text
                                                    style={
                                                        styles.personPrimaryBtnText
                                                    }
                                                >
                                                    {t('Latest session')}
                                                </Text>
                                            </Pressable>
                                            <Pressable
                                                style={styles.personGhostBtn}
                                                onPress={(event) =>
                                                    openPartnerProfile(
                                                        group.latestItem,
                                                        event,
                                                    )
                                                }
                                            >
                                                <Text
                                                    style={styles.personGhostBtnText}
                                                >
                                                    {t('Profile')}
                                                </Text>
                                            </Pressable>
                                            {group.allItems.length > 1 ? (
                                                <Pressable
                                                    style={styles.personGhostBtn}
                                                    onPress={(event) =>
                                                        togglePartner(
                                                            group.partnerId,
                                                            event,
                                                        )
                                                    }
                                                >
                                                    <Text
                                                        style={styles.personGhostBtnText}
                                                    >
                                                        {isExpanded
                                                            ? t('Hide sessions')
                                                            : t('All sessions')}
                                                    </Text>
                                                </Pressable>
                                            ) : null}
                                        </View>

                                        {isExpanded ? (
                                            <View style={styles.sessionList}>
                                                {group.allItems.map((item) => (
                                                    <Pressable
                                                        key={item.activity.id}
                                                        style={styles.sessionRow}
                                                        onPress={() =>
                                                            openLatestSession(
                                                                item,
                                                            )
                                                        }
                                                    >
                                                        <View
                                                            style={
                                                                styles.sessionRowBody
                                                            }
                                                        >
                                                            <View
                                                                style={
                                                                    styles.sessionRowHeader
                                                                }
                                                            >
                                                                <Text
                                                                    style={
                                                                        styles.sessionRowTitle
                                                                    }
                                                                    numberOfLines={1}
                                                                >
                                                                    {
                                                                        item
                                                                            .activity
                                                                            .title
                                                                    }
                                                                </Text>
                                                                <Text
                                                                    style={
                                                                        styles.sessionRowTime
                                                                    }
                                                                >
                                                                    {formatThreadTime(
                                                                        item.activity,
                                                                    )}
                                                                </Text>
                                                            </View>
                                                            <Text
                                                                style={
                                                                    styles.sessionRowMeta
                                                                }
                                                            >
                                                                {formatThreadMeta(
                                                                    item.activity,
                                                                )}
                                                            </Text>
                                                        </View>
                                                        <Feather
                                                            name="chevron-right"
                                                            size={18}
                                                            color={
                                                                theme.colors.textSoft
                                                            }
                                                        />
                                                    </Pressable>
                                                ))}
                                            </View>
                                        ) : null}
                                    </View>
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
            alignItems: 'flex-start',
            gap: 12,
            marginBottom: 18,
        },
        backBtn: {
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: theme.colors.surface,
            borderWidth: 1,
            borderColor: theme.colors.border,
            alignItems: 'center',
            justifyContent: 'center',
            ...softShadow,
        },
        headerTextWrap: {
            flex: 1,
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
        sectionTitle: {
            color: theme.colors.text,
            fontSize: 15,
            fontWeight: '900',
            marginBottom: 4,
        },
        sectionSubtitle: {
            color: theme.colors.textSoft,
            fontSize: 13,
            lineHeight: 19,
            marginBottom: 12,
        },
        personCard: {
            borderRadius: 24,
            backgroundColor: theme.colors.surface,
            borderWidth: 1,
            borderColor: theme.colors.border,
            padding: 14,
            marginBottom: 12,
            ...softShadow,
        },
        personHeader: {
            flexDirection: 'row',
            gap: 12,
            alignItems: 'center',
        },
        personIdentityBtn: {
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
        },
        personIdentityText: {
            flex: 1,
        },
        personName: {
            color: theme.colors.text,
            fontSize: 18,
            fontWeight: '900',
        },
        personMeta: {
            color: theme.colors.textSoft,
            fontSize: 12,
            marginTop: 4,
            lineHeight: 18,
        },
        personTime: {
            color: theme.colors.textSoft,
            fontSize: 12,
            fontWeight: '700',
            marginLeft: 8,
        },
        badgeRow: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
            marginTop: 12,
        },
        badge: {
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: theme.colors.primarySoft,
            borderWidth: 1,
            borderColor: theme.colors.borderStrong,
        },
        badgeText: {
            color: theme.colors.primary,
            fontSize: 11,
            fontWeight: '800',
        },
        personPreview: {
            color: theme.colors.textMuted,
            fontSize: 14,
            lineHeight: 21,
            marginTop: 12,
        },
        personActionRow: {
            flexDirection: 'row',
            gap: 8,
            marginTop: 14,
        },
        personPrimaryBtn: {
            flex: 1,
            minHeight: 42,
            borderRadius: 14,
            backgroundColor: theme.colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
        },
        personPrimaryBtnText: {
            color: theme.colors.white,
            fontSize: 12,
            fontWeight: '900',
        },
        personGhostBtn: {
            minHeight: 42,
            paddingHorizontal: 14,
            borderRadius: 14,
            backgroundColor: theme.colors.primarySoft,
            borderWidth: 1,
            borderColor: theme.colors.borderStrong,
            alignItems: 'center',
            justifyContent: 'center',
        },
        personGhostBtnText: {
            color: theme.colors.primary,
            fontSize: 12,
            fontWeight: '800',
        },
        sessionList: {
            marginTop: 14,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
            gap: 8,
        },
        sessionRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingHorizontal: 12,
            paddingVertical: 12,
            borderRadius: 16,
            backgroundColor: theme.colors.surfaceAlt,
            borderWidth: 1,
            borderColor: theme.colors.border,
        },
        sessionRowBody: {
            flex: 1,
        },
        sessionRowHeader: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
        },
        sessionRowTitle: {
            flex: 1,
            color: theme.colors.text,
            fontSize: 14,
            fontWeight: '800',
        },
        sessionRowTime: {
            color: theme.colors.textSoft,
            fontSize: 11,
            fontWeight: '700',
        },
        sessionRowMeta: {
            color: theme.colors.textSoft,
            fontSize: 12,
            marginTop: 4,
        },
    });
