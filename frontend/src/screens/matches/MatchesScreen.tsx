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
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
    getPastActivities,
    getUpcomingActivities,
    type ActivitySummary,
} from '../../api/activityApi';
import { translateText, useI18n } from '../../i18n/LanguageProvider';
import { getPendingReviews } from '../../api/reviewApi';
import type {
    MatchRole,
    MatchesStackParamList,
} from '../../navigation/MatchesNavigator';
import { useAuth } from '../../store/AuthProvider';
import {
    formatActivityScheduleLabel,
    formatConfirmedPlanSummary,
} from '../../utils/activityTime';
import { getCoordinationSignal } from '../../utils/activitySignals';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import {
    formatOutcomeStatusLabel,
    formatOutcomeSummary,
} from '../../utils/sessionOutcome';
import { formatTrustMeta, formatTrustRating } from '../../utils/trust';
import { buildPartnerProfileParamsFromActivity } from '../../utils/partnerProfile';
import { formatPublicName } from '../../utils/displayName';
import FloatingAccentBubble from '../../components/common/FloatingAccentBubble';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import Avatar from '../../components/common/Avatar';

const Seg = ({ label, active, onPress }: any) => {
    const theme = useAppTheme();
    const styles = useMemo(
        () =>
            StyleSheet.create({
                seg: {
                    flex: 1,
                    paddingVertical: 12,
                    borderRadius: 14,
                    alignItems: 'center',
                },
                segActive: {
                    backgroundColor: theme.colors.primary,
                    ...softShadow,
                },
                segText: {
                    color: theme.colors.textMuted,
                    fontWeight: '800',
                },
                segTextActive: {
                    color: theme.colors.white,
                },
            }),
        [theme],
    );

    return (
        <Pressable onPress={onPress} style={[styles.seg, active && styles.segActive]}>
            <Text style={[styles.segText, active && styles.segTextActive]}>
                {label}
            </Text>
        </Pressable>
    );
};

type Segment = 'All' | MatchRole | 'Past';

type MatchListItem = {
    role: MatchRole;
    activity: ActivitySummary;
    isPast?: boolean;
};

function formatType(value: string) {
    return value
        .toLowerCase()
        .split('_')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

function formatPartnerLabel(activity: ActivitySummary, role: MatchRole) {
    if (!activity.partner) {
        return role === 'Created'
            ? translateText('Open partner request')
            : translateText('Matched session');
    }

    const label = formatPublicName(activity.partner);
    return role === 'Created'
        ? translateText('Matched with {name}', { name: label })
        : translateText('With {name}', { name: label });
}

function formatMessagePreview(
    activity: ActivitySummary,
    role: MatchRole,
    currentUserId?: string,
) {
    if (activity.sessionOutcome?.isPast) {
        return formatOutcomeSummary(activity, activity.partner?.firstName);
    }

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

    if (activity.partner) {
        return translateText('Chat ready with {name}.', {
            name: activity.partner.firstName,
        });
    }

    if (role === 'Created' && (activity.interestCount || 0) > 0) {
        return translateText(
            activity.interestCount === 1
                ? '{count} person is interested. Open this post to review them.'
                : '{count} people are interested. Open this post to review them.',
            {
                count: activity.interestCount,
            },
        );
    }

    return role === 'Created'
        ? translateText(
              'Your partner request is live. Open it to review incoming interest or, if you want, explore a wider nearby pool.',
          )
        : translateText('Session details are ready for follow-up in chat.');
}

function formatPlanSummary(activity: ActivitySummary) {
    if (!activity.partner) {
        return null;
    }

    if (!activity.confirmedStartsAt) {
        return translateText('Needs confirmation from both people.');
    }

    return translateText('Confirmed {summary}', {
        summary: formatConfirmedPlanSummary(
            activity.confirmedStartsAt,
            activity.meetingPoint,
        ),
    });
}

function getDisplayStartsAt(activity: ActivitySummary) {
    return (
        activity.sessionOutcome?.actualStartsAt ||
        activity.confirmedStartsAt ||
        activity.startsAt
    );
}

function formatActivityTimeLabel(activity: ActivitySummary) {
    return formatActivityScheduleLabel(
        getDisplayStartsAt(activity),
        !activity.confirmedStartsAt && !!activity.isFlexibleSchedule,
    );
}

export default function MatchesScreen() {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const navigation =
        useNavigation<NativeStackNavigationProp<MatchesStackParamList>>();
    const { t } = useI18n();
    const { user } = useAuth();
    const [seg, setSeg] = useState<Segment>('All');
    const [query, setQuery] = useState('');
    const insets = useSafeAreaInsets();
    const {
        data,
        isLoading: isUpcomingLoading,
        error: upcomingError,
        refetch,
    } = useQuery({
        queryKey: ['upcomingActivities'],
        queryFn: getUpcomingActivities,
    });
    const {
        data: pastData,
        isLoading: isPastLoading,
        error: pastError,
        refetch: refetchPast,
    } = useQuery({
        queryKey: ['pastActivities'],
        queryFn: getPastActivities,
    });
    const { data: pendingReviews = [] } = useQuery({
        queryKey: ['pendingReviews'],
        queryFn: getPendingReviews,
    });

    const pendingOutcomeItems = useMemo(() => {
        const created: MatchListItem[] = (pastData?.created || []).map((activity) => ({
            role: 'Created' as const,
            activity,
            isPast: true,
        }));
        const joined: MatchListItem[] = (pastData?.joined || []).map((activity) => ({
            role: 'Joined' as const,
            activity,
            isPast: true,
        }));

        return [...created, ...joined].filter(
            (item) => item.activity.sessionOutcome?.needsMyResponse,
        );
    }, [pastData?.created, pastData?.joined]);

    const items = useMemo(() => {
        const created: MatchListItem[] = (data?.created || []).map((activity) => ({
            role: 'Created' as const,
            activity,
        }));
        const joined: MatchListItem[] = (data?.joined || []).map((activity) => ({
            role: 'Joined' as const,
            activity,
        }));
        const pastCreated: MatchListItem[] = (pastData?.created || []).map((activity) => ({
            role: 'Created' as const,
            activity,
            isPast: true,
        }));
        const pastJoined: MatchListItem[] = (pastData?.joined || []).map((activity) => ({
            role: 'Joined' as const,
            activity,
            isPast: true,
        }));

        const merged = [...created, ...joined];
        const pastMerged = [...pastCreated, ...pastJoined];
        const filteredBySeg =
            seg === 'All'
                ? merged
                : seg === 'Past'
                    ? pastMerged
                    : merged.filter((item) => item.role === seg);
        const searchTerm = query.trim().toLowerCase();

        if (!searchTerm) {
            return filteredBySeg;
        }

        return filteredBySeg.filter((item) => {
            const haystack = [
                item.activity.title,
                item.activity.type,
                item.activity.notes,
                item.role,
                item.activity.partner?.firstName,
                item.activity.partner?.lastName,
                item.activity.lastMessage?.body,
                item.activity.meetingPoint,
                item.activity.meetingNotes,
                item.activity.sessionOutcome?.status,
                item.activity.sessionOutcome?.myOutcome,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return haystack.includes(searchTerm);
        });
    }, [data?.created, data?.joined, pastData?.created, pastData?.joined, query, seg]);

    const isLoading = isUpcomingLoading || isPastLoading;
    const error = upcomingError || pastError;
    const upcomingCount = (data?.created?.length || 0) + (data?.joined?.length || 0);
    const needsPlanCount = [
        ...(data?.created || []),
        ...(data?.joined || []),
    ].filter((activity) => activity.partner && !activity.confirmedStartsAt).length;
    const unreadCount = [
        ...(data?.created || []),
        ...(data?.joined || []),
    ].reduce((total, activity) => total + (activity.unreadCount || 0), 0);
    const activeCheckInItems = useMemo(() => {
        const upcomingItems: MatchListItem[] = [
            ...((data?.created || []).map((activity) => ({
                role: 'Created' as const,
                activity,
            }))),
            ...((data?.joined || []).map((activity) => ({
                role: 'Joined' as const,
                activity,
            }))),
        ];

        return upcomingItems.filter(
            (item) =>
                !!item.activity.partner &&
                !!item.activity.sessionCheckIn?.isAvailable,
        );
    }, [data?.created, data?.joined]);
    const confirmedReadyItems = useMemo(() => {
        const upcomingItems: MatchListItem[] = [
            ...((data?.created || []).map((activity) => ({
                role: 'Created' as const,
                activity,
            }))),
            ...((data?.joined || []).map((activity) => ({
                role: 'Joined' as const,
                activity,
            }))),
        ];

        return upcomingItems.filter((item) => {
            const signal = getCoordinationSignal(item.activity);
            return (
                signal?.tone === 'success' &&
                !item.activity.sessionCheckIn?.isAvailable
            );
        });
    }, [data?.created, data?.joined]);

    const openPartnerProfile = (
        item: MatchListItem,
        event?: GestureResponderEvent,
    ) => {
        event?.stopPropagation?.();
        const params = buildPartnerProfileParamsFromActivity(item.activity);
        if (!params) {
            return;
        }

        navigation.navigate('PartnerProfile', params);
    };

    const emptyTitle =
        seg === 'Created'
            ? 'No partner posts created yet'
            : seg === 'Joined'
                ? 'No joined sessions yet'
                : seg === 'Past'
                    ? 'No past sessions yet'
                : 'No sessions yet';
    const emptyCopy =
        seg === 'Created'
            ? 'Post a partner request and it will show up here.'
            : seg === 'Joined'
                ? 'Accept a discovery card and it will appear here.'
                : seg === 'Past'
                    ? 'Completed or expired sessions will collect here once they move out of your active list.'
                : 'Your created posts and joined sessions will show up here.';

    return (
        <SafeAreaView
            style={{ flex: 1, backgroundColor: theme.colors.background }}
        >
            <AmbientScreenBackground variant="matches" />
            <ScrollView
                contentContainerStyle={{
                    padding: 16,
                    paddingTop: (insets.top || 8) + 6,
                }}
            >
                <View style={styles.headerBlock}>
                    <View style={styles.headerRow}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.kicker}>{t('Your training week')}</Text>
                            <Text style={styles.title}>{t('Sessions')}</Text>
                        </View>
                        <FloatingAccentBubble
                            label={t('Matches')}
                            icon="calendar"
                            style={styles.headerBubble}
                        />
                    </View>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.headerActions}
                    >
                        <Pressable
                            style={styles.messagesBtn}
                            onPress={() => navigation.navigate('HistoryHub')}
                        >
                            <Feather
                                name="clock"
                                size={16}
                                color={theme.colors.text}
                            />
                            <Text style={styles.messagesBtnText}>
                                {t('History')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={styles.createBtn}
                            onPress={() => navigation.navigate('CreateActivity')}
                        >
                            <Feather
                                name="plus"
                                size={16}
                                color={theme.colors.white}
                            />
                            <Text style={styles.createBtnText}>
                                {t('Post Request')}
                            </Text>
                        </Pressable>
                    </ScrollView>
                </View>

                <View style={styles.statsRow}>
                    <View style={styles.statTile}>
                        <Text style={styles.statValue}>{upcomingCount}</Text>
                        <Text style={styles.statLabel}>{t('Active')}</Text>
                    </View>
                    <View style={styles.statTile}>
                        <Text style={styles.statValue}>{needsPlanCount}</Text>
                        <Text style={styles.statLabel}>{t('Need plan')}</Text>
                    </View>
                    <View style={styles.statTile}>
                        <Text style={styles.statValue}>{unreadCount}</Text>
                        <Text style={styles.statLabel}>{t('Unread')}</Text>
                    </View>
                </View>

                {pendingOutcomeItems.length > 0 ? (
                    <Pressable
                        style={styles.outcomePromptCard}
                        onPress={() =>
                            navigation.navigate('MatchDetail', {
                                role: pendingOutcomeItems[0].role,
                                activity: pendingOutcomeItems[0].activity,
                                focusOutcomeEditor: true,
                            })
                        }
                    >
                        <View style={styles.outcomePromptIcon}>
                            <Feather
                                name="check-square"
                                size={16}
                                color={theme.colors.primary}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.outcomePromptTitle}>
                                {t('Confirm your last session outcome')}
                            </Text>
                            <Text style={styles.outcomePromptText}>
                                {pendingOutcomeItems.length === 1
                                    ? t(
                                          'Tell {name} whether that meetup happened, got canceled, or ended in a no-show.',
                                          {
                                              name:
                                                  pendingOutcomeItems[0]
                                                      .activity.partner
                                                      ?.firstName ||
                                                  t('your partner'),
                                          },
                                      )
                                    : t(
                                          'You have {count} past sessions waiting for an outcome confirmation.',
                                          {
                                              count: pendingOutcomeItems.length,
                                          },
                                      )}
                            </Text>
                        </View>
                        <Feather
                            name="chevron-right"
                            size={18}
                            color={theme.colors.textSoft}
                        />
                    </Pressable>
                ) : null}

                {pendingReviews.length > 0 ? (
                    <Pressable
                        style={styles.reviewPromptCard}
                        onPress={() =>
                            navigation.navigate('ReviewSession', {
                                pendingReview: pendingReviews[0],
                            })
                        }
                    >
                        <View style={styles.reviewPromptIcon}>
                            <Feather
                                name="star"
                                size={16}
                                color={theme.colors.warning}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.reviewPromptTitle}>
                                {t('Review your last meetup')}
                            </Text>
                            <Text style={styles.reviewPromptText}>
                                {pendingReviews.length === 1
                                    ? t(
                                          'You still owe {name} a quick rating.',
                                          {
                                              name: pendingReviews[0].partner
                                                  .firstName,
                                          },
                                      )
                                    : t(
                                          'You have {count} past sessions waiting for a rating.',
                                          { count: pendingReviews.length },
                                      )}
                            </Text>
                        </View>
                        <Feather
                            name="chevron-right"
                            size={18}
                            color={theme.colors.textSoft}
                        />
                    </Pressable>
                ) : null}

                {activeCheckInItems.length > 0 ? (
                    <Pressable
                        style={styles.checkInPromptCard}
                        onPress={() =>
                            navigation.navigate('MatchChat', {
                                activityId: activeCheckInItems[0].activity.id,
                                title: activeCheckInItems[0].activity.title,
                            })
                        }
                    >
                        <View style={styles.checkInPromptIcon}>
                            <Feather
                                name="navigation"
                                size={16}
                                color={theme.colors.primary}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.checkInPromptTitle}>
                                {t('Session happening soon')}
                            </Text>
                            <Text style={styles.checkInPromptText}>
                                {activeCheckInItems.length === 1
                                    ? t(
                                          'Open chat with {name} and use the quick day-of check-ins when you head out.',
                                          {
                                              name:
                                                  activeCheckInItems[0].activity
                                                      .partner?.firstName ||
                                                  t('your partner'),
                                          },
                                      )
                                    : t(
                                          'You have {count} confirmed sessions in their day-of window right now.',
                                          { count: activeCheckInItems.length },
                                      )}
                            </Text>
                        </View>
                        <Feather
                            name="chevron-right"
                            size={18}
                            color={theme.colors.textSoft}
                        />
                    </Pressable>
                ) : null}

                {confirmedReadyItems.length > 0 ? (
                    <Pressable
                        style={styles.confirmedPromptCard}
                        onPress={() =>
                            navigation.navigate('MatchChat', {
                                activityId: confirmedReadyItems[0].activity.id,
                                title: confirmedReadyItems[0].activity.title,
                            })
                        }
                    >
                        <View style={styles.confirmedPromptIcon}>
                            <Feather
                                name="check-circle"
                                size={16}
                                color="#15803D"
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.confirmedPromptTitle}>
                                {t('Confirmed and ready')}
                            </Text>
                            <Text style={styles.confirmedPromptText}>
                                {confirmedReadyItems.length === 1
                                    ? t(
                                          '{name} is set. Open chat and send one quick check-in before the meetup.',
                                          {
                                              name:
                                                  confirmedReadyItems[0]
                                                      .activity.partner
                                                      ?.firstName ||
                                                  t('Your partner'),
                                          },
                                      )
                                    : t(
                                          'You have {count} confirmed sessions that are ready for a quick final check-in.',
                                          {
                                              count: confirmedReadyItems.length,
                                          },
                                      )}
                            </Text>
                        </View>
                        <Feather
                            name="chevron-right"
                            size={18}
                            color={theme.colors.textSoft}
                        />
                    </Pressable>
                ) : null}

                <View style={styles.searchBox}>
                    <Feather
                        name="search"
                        size={18}
                        color={theme.colors.textSoft}
                    />
                    <TextInput
                        placeholder={t('Search sessions')}
                        placeholderTextColor={theme.colors.textSoft}
                        style={styles.searchInput}
                        value={query}
                        onChangeText={setQuery}
                    />
                </View>

                <View style={styles.segRow}>
                    {(['All', 'Created', 'Joined', 'Past'] as const).map((s) => (
                        <Seg
                            key={s}
                            label={t(s)}
                            active={seg === s}
                            onPress={() => setSeg(s)}
                        />
                    ))}
                </View>

                {isLoading ? (
                    <View style={styles.stateCard}>
                        <ActivityIndicator color={theme.colors.primary} />
                        <Text style={styles.stateTitle}>
                            {t('Loading your sessions')}
                        </Text>
                        <Text style={styles.stateText}>
                            {t('Pulling upcoming activities from the backend.')}
                        </Text>
                    </View>
                ) : error ? (
                    <View style={styles.stateCard}>
                        <Feather
                            name={
                                error.message.toLowerCase().includes('verified')
                                    ? 'mail'
                                    : 'alert-circle'
                            }
                            size={24}
                            color={theme.colors.primary}
                        />
                        <Text style={styles.stateTitle}>
                            {t('Could not load matches')}
                        </Text>
                        <Text style={styles.stateText}>{error.message}</Text>
                        <Pressable
                            style={styles.retryBtn}
                            onPress={() => {
                                refetch();
                                refetchPast();
                            }}
                        >
                            <Text style={styles.retryText}>{t('Try again')}</Text>
                        </Pressable>
                    </View>
                ) : items.length === 0 ? (
                    <View style={styles.stateCard}>
                        <Feather
                            name="inbox"
                            size={24}
                            color={theme.colors.primary}
                        />
                        <Text style={styles.stateTitle}>{emptyTitle}</Text>
                        <Text style={styles.stateText}>{emptyCopy}</Text>
                    </View>
                ) : (
                    items.map((item) => {
                        const signal = getCoordinationSignal(item.activity);

                        return (
                            <Pressable
                                key={`${item.role}-${item.activity.id}`}
                                style={styles.card}
                                onPress={() =>
                                    navigation.navigate('MatchDetail', {
                                        role: item.role,
                                        activity: item.activity,
                                        focusOutcomeEditor:
                                            !!item.activity.sessionOutcome
                                                ?.needsMyResponse,
                                    })
                                }
                            >
                            <View style={styles.avatarStack}>
                                <Avatar
                                    uri={item.activity.partner?.profilePicture}
                                    name={
                                        item.activity.partner
                                            ? formatPublicName(item.activity.partner)
                                            : item.activity.title
                                    }
                                    size={56}
                                />
                                <View
                                    style={[
                                        styles.roleIcon,
                                        item.role === 'Created'
                                            ? styles.roleIconCreated
                                            : styles.roleIconJoined,
                                    ]}
                                >
                                    <Feather
                                        name={
                                            item.role === 'Created'
                                                ? 'calendar'
                                                : 'heart'
                                        }
                                        size={13}
                                        color={theme.colors.primary}
                                    />
                                </View>
                            </View>
                            <View style={{ flex: 1 }}>
                                <View style={styles.cardHeader}>
                                    <Text style={styles.name}>
                                        {item.activity.title}
                                    </Text>
                                    <Text style={styles.time}>
                                        {formatActivityTimeLabel(
                                            item.activity,
                                        )}
                                    </Text>
                                </View>
                                <Text style={styles.meta}>
                                    {formatType(item.activity.type)} •{' '}
                                    {item.activity.durationMin} min
                                    {item.activity.intensity
                                        ? ` • ${item.activity.intensity}`
                                        : ''}
                                </Text>
                                <Pressable
                                    style={styles.partnerLinkWrap}
                                    onPress={(event) =>
                                        openPartnerProfile(item, event)
                                    }
                                >
                                    <Text style={styles.partnerLine}>
                                        {formatPartnerLabel(
                                            item.activity,
                                            item.role,
                                        )}
                                        {item.activity.partner?.fitnessLevel
                                            ? ` • ${item.activity.partner.fitnessLevel}`
                                            : ''}
                                    </Text>
                                    {item.activity.partner?.trust ? (
                                        <Text style={styles.partnerTrustLine}>
                                            {formatTrustRating(
                                                item.activity.partner.trust,
                                            )}{' '}
                                            •{' '}
                                            {formatTrustMeta(
                                                item.activity.partner.trust,
                                            )}
                                        </Text>
                                    ) : null}
                                </Pressable>
                                {formatPlanSummary(item.activity) ? (
                                    <Text style={styles.planLine}>
                                        {formatPlanSummary(item.activity)}
                                    </Text>
                                ) : null}
                                {signal ? (
                                    <Text
                                        style={[
                                            styles.signalLine,
                                            signal.tone === 'warning'
                                                ? styles.signalLineWarning
                                                : signal.tone === 'success'
                                                    ? styles.signalLineSuccess
                                                    : styles.signalLineInfo,
                                        ]}
                                    >
                                        {signal.message}
                                    </Text>
                                ) : null}
                                <View style={styles.badgeRow}>
                                    <View
                                        style={[
                                            styles.badge,
                                            item.role === 'Created'
                                                ? styles.badgeCreated
                                                : styles.badgeJoined,
                                        ]}
                                    >
                                        <Text style={styles.badgeText}>
                                            {item.role}
                                        </Text>
                                    </View>
                                    {!item.activity.acceptedByUserId &&
                                    item.role === 'Created' ? (
                                        <View
                                            style={[
                                                styles.badge,
                                                styles.badgePending,
                                            ]}
                                        >
                                            <Text style={styles.badgeText}>
                                                {(item.activity.interestCount || 0) > 0
                                                    ? `${item.activity.interestCount} interested`
                                                    : 'Waiting for interest'}
                                            </Text>
                                        </View>
                                    ) : null}
                                    {item.activity.partner ? (
                                        <View
                                            style={[
                                                styles.badge,
                                                item.isPast
                                                    ? item.activity.sessionOutcome?.status ===
                                                      'COMPLETED'
                                                        ? styles.badgePlanConfirmed
                                                        : item.activity.sessionOutcome?.status ===
                                                            'PENDING'
                                                            ? styles.badgePlanPending
                                                            : styles.badgeSignalWarning
                                                    : item.activity.confirmedStartsAt
                                                        ? styles.badgePlanConfirmed
                                                        : styles.badgePlanPending,
                                            ]}
                                        >
                                            <Text style={styles.badgeText}>
                                                {item.isPast
                                                    ? formatOutcomeStatusLabel(
                                                          item.activity.sessionOutcome,
                                                      )
                                                    : item.activity.confirmedStartsAt
                                                        ? 'Confirmed'
                                                        : 'Needs plan'}
                                            </Text>
                                        </View>
                                    ) : null}
                                    {item.isPast &&
                                    item.activity.sessionOutcome?.canReview ? (
                                        <View
                                            style={[
                                                styles.badge,
                                                styles.badgeReviewReady,
                                            ]}
                                        >
                                            <Text style={styles.badgeText}>
                                                Rate partner
                                            </Text>
                                        </View>
                                    ) : null}
                                    {(item.activity.unreadCount || 0) > 0 &&
                                    !signal ? (
                                        <View
                                            style={[
                                                styles.badge,
                                                styles.badgeUnread,
                                            ]}
                                        >
                                            <Text style={styles.badgeText}>
                                                {item.activity.unreadCount} new
                                            </Text>
                                        </View>
                                    ) : null}
                                    {signal ? (
                                        <View
                                            style={[
                                                styles.badge,
                                                signal.tone === 'warning'
                                                    ? styles.badgeSignalWarning
                                                    : signal.tone === 'success'
                                                        ? styles.badgeSignalSuccess
                                                        : styles.badgeSignalInfo,
                                            ]}
                                        >
                                            <Text style={styles.badgeText}>
                                                {signal.label}
                                            </Text>
                                        </View>
                                    ) : null}
                                </View>
                                <Text style={styles.last}>
                                    {formatMessagePreview(
                                        item.activity,
                                        item.role,
                                        user?.id,
                                    )}
                                </Text>
                            </View>
                            <Feather
                                name="chevron-right"
                                size={18}
                                color={theme.colors.textSoft}
                            />
                            </Pressable>
                        );
                    })
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    headerBlock: {
        marginBottom: 12,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
        gap: 12,
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingRight: 8,
    },
    headerBubble: {
        marginRight: 4,
        marginTop: 2,
    },
    title: { color: theme.colors.text, fontSize: 28, fontWeight: '900', flex: 1 },
    kicker: {
        color: theme.colors.primary,
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 0.6,
        textTransform: 'uppercase',
        marginBottom: 3,
    },
    statsRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 14,
    },
    statTile: {
        flex: 1,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 18,
        paddingHorizontal: 12,
        paddingVertical: 12,
        ...softShadow,
    },
    statValue: {
        color: theme.colors.text,
        fontSize: 22,
        fontWeight: '900',
    },
    statLabel: {
        color: theme.colors.textMuted,
        fontSize: 11,
        fontWeight: '800',
        marginTop: 2,
    },
    outcomePromptCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: theme.colors.primarySoft,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        borderRadius: 20,
        padding: 14,
        marginBottom: 12,
        ...softShadow,
    },
    outcomePromptIcon: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: theme.colors.white,
        alignItems: 'center',
        justifyContent: 'center',
    },
    outcomePromptTitle: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 14,
    },
    outcomePromptText: {
        color: theme.colors.textMuted,
        marginTop: 4,
        lineHeight: 18,
        fontSize: 12,
    },
    reviewPromptCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: theme.colors.warningSoft,
        borderWidth: 1,
        borderColor: '#F5D9A8',
        borderRadius: 20,
        padding: 14,
        marginBottom: 12,
        ...softShadow,
    },
    reviewPromptIcon: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: '#FFF2D6',
        alignItems: 'center',
        justifyContent: 'center',
    },
    reviewPromptTitle: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 14,
    },
    reviewPromptText: {
        color: theme.colors.textMuted,
        marginTop: 4,
        lineHeight: 18,
        fontSize: 12,
    },
    checkInPromptCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: theme.colors.surfaceBlue,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        borderRadius: 20,
        padding: 14,
        marginBottom: 12,
        ...softShadow,
    },
    checkInPromptIcon: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: theme.colors.white,
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkInPromptTitle: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 14,
    },
    checkInPromptText: {
        color: theme.colors.textMuted,
        marginTop: 4,
        lineHeight: 18,
        fontSize: 12,
    },
    confirmedPromptCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: theme.colors.successSoft,
        borderWidth: 1,
        borderColor: '#BFE9D7',
        borderRadius: 20,
        padding: 14,
        marginBottom: 12,
        ...softShadow,
    },
    confirmedPromptIcon: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: '#F0FDF4',
        alignItems: 'center',
        justifyContent: 'center',
    },
    confirmedPromptTitle: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 14,
    },
    confirmedPromptText: {
        color: theme.colors.textMuted,
        marginTop: 4,
        lineHeight: 18,
        fontSize: 12,
    },
    createBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
        ...softShadow,
    },
    messagesBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 999,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...softShadow,
    },
    messagesBtnText: { color: theme.colors.text, fontWeight: '900' },
    createBtnText: { color: theme.colors.white, fontWeight: '900' },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: theme.colors.surface,
        borderRadius: 18,
        paddingHorizontal: 12,
        height: 48,
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginBottom: 12,
        ...softShadow,
    },
    searchInput: { color: theme.colors.text, flex: 1 },
    segRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    seg: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
    },
    segActive: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.primary,
    },
    segText: { color: theme.colors.textMuted, fontWeight: '700', fontSize: 12 },
    segTextActive: { color: theme.colors.primary },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: theme.colors.surface,
        padding: 14,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginBottom: 10,
        ...softShadow,
    },
    avatarStack: {
        width: 64,
        height: 64,
        justifyContent: 'center',
    },
    roleIcon: {
        position: 'absolute',
        right: 0,
        bottom: 2,
        width: 25,
        height: 25,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: theme.colors.surface,
    },
    roleIconCreated: { backgroundColor: theme.colors.primarySoft },
    roleIconJoined: { backgroundColor: theme.colors.surfaceBlue },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
    },
    name: { color: theme.colors.text, fontWeight: '800', fontSize: 16, flex: 1 },
    time: { color: theme.colors.textSoft, fontSize: 12, maxWidth: 140, textAlign: 'right' },
    meta: { color: theme.colors.textMuted, marginTop: 4, fontSize: 12 },
    partnerLinkWrap: {
        marginTop: 6,
        alignSelf: 'flex-start',
    },
    partnerLine: { color: theme.colors.text, fontSize: 12, fontWeight: '800' },
    partnerTrustLine: {
        color: theme.colors.primary,
        marginTop: 4,
        fontSize: 12,
        fontWeight: '700',
    },
    planLine: { color: theme.colors.primary, marginTop: 4, fontSize: 12, fontWeight: '700' },
    signalLine: {
        marginTop: 6,
        fontSize: 12,
        lineHeight: 18,
        fontWeight: '700',
    },
    signalLineWarning: {
        color: theme.colors.warning,
    },
    signalLineInfo: {
        color: theme.colors.primary,
    },
    signalLineSuccess: {
        color: '#15803D',
    },
    badgeRow: { flexDirection: 'row', marginTop: 8, flexWrap: 'wrap' },
    badge: {
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderWidth: 1,
    },
    badgeCreated: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.borderStrong,
    },
    badgeJoined: {
        backgroundColor: theme.colors.surfaceBlue,
        borderColor: theme.colors.borderStrong,
    },
    badgePending: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.borderStrong,
        marginLeft: 8,
    },
    badgePlanPending: {
        backgroundColor: theme.colors.warningSoft,
        borderColor: '#F1D2A1',
        marginLeft: 8,
    },
    badgePlanConfirmed: {
        backgroundColor: theme.colors.successSoft,
        borderColor: '#BFE9D7',
        marginLeft: 8,
    },
    badgeUnread: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.borderStrong,
        marginLeft: 8,
    },
    badgeReviewReady: {
        backgroundColor: theme.colors.successSoft,
        borderColor: '#BFE9D7',
        marginLeft: 8,
    },
    badgeSignalWarning: {
        backgroundColor: theme.colors.warningSoft,
        borderColor: '#F1D2A1',
        marginLeft: 8,
    },
    badgeSignalInfo: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.borderStrong,
        marginLeft: 8,
    },
    badgeSignalSuccess: {
        backgroundColor: theme.colors.successSoft,
        borderColor: '#BFE9D7',
        marginLeft: 8,
    },
    badgeText: { color: theme.colors.textMuted, fontWeight: '800', fontSize: 11 },
    last: { color: theme.colors.textMuted, marginTop: 8, lineHeight: 18 },
    stateCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 18,
        gap: 8,
        marginTop: 4,
        ...softShadow,
    },
    stateTitle: { color: theme.colors.text, fontSize: 17, fontWeight: '900' },
    stateText: { color: theme.colors.textMuted, lineHeight: 19 },
    retryBtn: {
        alignSelf: 'flex-start',
        marginTop: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
    },
    retryText: { color: theme.colors.white, fontWeight: '800', fontSize: 12 },
});
