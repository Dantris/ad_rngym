import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    SafeAreaView,
    View,
    Text,
    StyleSheet,
    Pressable,
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    PanResponder,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import FlashBanner from '../../components/common/FlashBanner';
import Avatar from '../../components/common/Avatar';
import { translateText, useI18n } from '../../i18n/LanguageProvider';
import {
    declineActivityCandidate,
    getActivityCandidates,
    selectActivityCandidate,
    type ActivityCandidatesResult,
    type ActivityCandidate,
    type CandidateQueueMode,
} from '../../api/activityApi';
import { blockUser } from '../../api/safetyApi';
import type { MatchesStackParamList } from '../../navigation/MatchesNavigator';
import { formatActivityScheduleLabel } from '../../utils/activityTime';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import { formatTrustMeta, formatTrustRating } from '../../utils/trust';
import { formatPublicName } from '../../utils/displayName';

type Props = NativeStackScreenProps<MatchesStackParamList, 'CandidateSwipe'>;

const SWIPE_TRIGGER = 120;
const SCREEN_WIDTH = Dimensions.get('window').width;

function formatActivityType(type: string) {
    return type
        .toLowerCase()
        .split('_')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

function getCandidateSubtitle(candidate: ActivityCandidate) {
    return `${candidate.age} yrs • ${candidate.fitnessLevel}`;
}

function formatLiveRequestCount(count: number) {
    return count === 1
        ? translateText('1 live request')
        : translateText('{count} live requests', { count });
}

function getCandidateSourceLabel(candidate: ActivityCandidate) {
    return candidate.source === 'incoming_interest'
        ? translateText('Interested in this session')
        : translateText('Broader nearby match');
}

function formatCandidateTrustBadge(candidate: ActivityCandidate) {
    if (candidate.trust.averageRating) {
        return `${candidate.trust.averageRating.toFixed(1)} ★`;
    }

    if (candidate.trust.completedSessions > 0) {
        return translateText('{count} sessions', {
            count: candidate.trust.completedSessions,
        });
    }

    return translateText('New');
}

export default function CandidateSwipeScreen({ navigation, route }: Props) {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { activity, flashMessage, initialMode } = route.params;
    const insets = useSafeAreaInsets();
    const queryClient = useQueryClient();
    const { t } = useI18n();
    const swipe = useRef(new Animated.ValueXY()).current;
    const [dismissedIds, setDismissedIds] = useState<string[]>([]);
    const [bannerMessage, setBannerMessage] = useState(flashMessage || '');
    const [queueMode, setQueueMode] = useState<CandidateQueueMode>(
        initialMode || 'interested',
    );

    const {
        data,
        isLoading,
        error,
        refetch,
    } = useQuery<ActivityCandidatesResult, Error>({
        queryKey: ['activityCandidates', activity.id, queueMode],
        queryFn: () => getActivityCandidates(activity.id, queueMode),
    });

    const allCandidates = data?.candidates || [];
    const queue = data?.queue;

    useEffect(() => {
        setDismissedIds([]);
        setBannerMessage((current) => current);
    }, [queueMode]);

    const candidates = useMemo(
        () =>
            allCandidates.filter(
                (candidate) => !dismissedIds.includes(candidate.id),
            ),
        [allCandidates, dismissedIds],
    );

    const currentCandidate = candidates[0];
    const nextCandidate = candidates[1];
    const interestedCount = queue?.interestedCount ?? 0;
    const broaderCount = queue?.broaderCount ?? 0;
    const isInterestedQueue = queueMode === 'interested';
    const canSwitchToBroader = broaderCount > 0;

    const selectMutation = useMutation({
        mutationFn: (candidate: ActivityCandidate) =>
            selectActivityCandidate(activity.id, {
                userId: candidate.id,
                ...(candidate.activeRequest?.id
                    ? { candidateActivityId: candidate.activeRequest.id }
                    : {}),
            }),
        onSuccess: (updated, candidate) => {
            queryClient.invalidateQueries({ queryKey: ['upcomingActivities'] });
            queryClient.invalidateQueries({ queryKey: ['matchSuggestions'] });
            queryClient.invalidateQueries({
                queryKey: ['activityCandidates', activity.id],
            });
            navigation.replace('MatchDetail', {
                role: 'Created',
                activity: updated,
                focusPlanEditor: true,
                flashMessage:
                    candidate.source === 'incoming_interest'
                        ? t(
                              'Partner selected from your interested queue. Lock in the meetup details right away.',
                          )
                        : t(
                              'Partner selected from the broader nearby pool. Lock in the meetup details right away.',
                          ),
            });
        },
        onError: (mutationError: Error) => {
            Alert.alert(
                t('Could not select partner'),
                mutationError.message || t('Please try again in a moment.'),
            );
        },
    });

    const declineMutation = useMutation({
        mutationFn: (candidate: ActivityCandidate) =>
            declineActivityCandidate(activity.id, candidate.id),
        onSuccess: (_result, candidate) => {
            queryClient.invalidateQueries({
                queryKey: ['activityCandidates', activity.id],
            });
            queryClient.invalidateQueries({ queryKey: ['upcomingActivities'] });
            setDismissedIds((current) =>
                current.includes(candidate.id)
                    ? current
                    : [...current, candidate.id],
            );
        },
        onError: (mutationError: Error) => {
            Alert.alert(
                t('Could not decline interest'),
                mutationError.message || t('Please try again in a moment.'),
            );
        },
    });

    const blockMutation = useMutation({
        mutationFn: (candidate: ActivityCandidate) => blockUser(candidate.id),
        onSuccess: (_status, candidate) => {
            queryClient.invalidateQueries({
                queryKey: ['activityCandidates', activity.id],
            });
            queryClient.invalidateQueries({ queryKey: ['upcomingActivities'] });
            queryClient.invalidateQueries({ queryKey: ['matchSuggestions'] });
            setDismissedIds((current) =>
                current.includes(candidate.id)
                    ? current
                    : [...current, candidate.id],
            );
            Alert.alert(
                t('User Blocked'),
                t('You will not see each other in discovery or new session flows.'),
            );
        },
        onError: (mutationError: Error) => {
            Alert.alert(
                t('Could not update block'),
                mutationError.message || t('Please try again in a moment.'),
            );
        },
    });

    useEffect(() => {
        if (!selectMutation.isPending) {
            swipe.setValue({ x: 0, y: 0 });
        }
    }, [currentCandidate?.id, selectMutation.isPending, swipe]);

    const rotate = swipe.x.interpolate({
        inputRange: [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
        outputRange: ['-12deg', '0deg', '12deg'],
    });
    const pickOpacity = swipe.x.interpolate({
        inputRange: [0, 50, SWIPE_TRIGGER],
        outputRange: [0, 0.35, 1],
        extrapolate: 'clamp',
    });
    const passOpacity = swipe.x.interpolate({
        inputRange: [-SWIPE_TRIGGER, -50, 0],
        outputRange: [1, 0.35, 0],
        extrapolate: 'clamp',
    });

    const animateBackToCenter = () => {
        Animated.spring(swipe, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: true,
            bounciness: 8,
        }).start();
    };

    const animateDecline = (candidateId: string) => {
        const candidate = candidates.find((item) => item.id === candidateId);
        if (!candidate) {
            return;
        }

        Animated.timing(swipe, {
            toValue: { x: -SCREEN_WIDTH, y: 0 },
            duration: 180,
            useNativeDriver: true,
        }).start(() => {
            swipe.setValue({ x: 0, y: 0 });
            if (candidate.source === 'incoming_interest') {
                declineMutation.mutate(candidate);
                return;
            }
            setDismissedIds((current) => [...current, candidateId]);
        });
    };

    const animatePick = (candidateId: string) => {
        const candidate = candidates.find((item) => item.id === candidateId);
        if (!candidate) {
            return;
        }

        Animated.timing(swipe, {
            toValue: { x: SCREEN_WIDTH, y: 0 },
            duration: 180,
            useNativeDriver: true,
        }).start(() => {
            selectMutation.mutate(candidate);
        });
    };

    const triggerSwipe = (direction: 'left' | 'right') => {
        if (!currentCandidate || selectMutation.isPending || blockMutation.isPending) {
            return;
        }

        if (direction === 'left') {
            animateDecline(currentCandidate.id);
            return;
        }

        animatePick(currentCandidate.id);
    };

    const panResponder = useMemo(
        () =>
            PanResponder.create({
                onMoveShouldSetPanResponder: (_, gesture) =>
                    !!currentCandidate &&
                    !selectMutation.isPending &&
                    !declineMutation.isPending &&
                    !blockMutation.isPending &&
                    Math.abs(gesture.dx) > 8 &&
                    Math.abs(gesture.dx) > Math.abs(gesture.dy),
                onPanResponderMove: (_, gesture) => {
                    swipe.setValue({ x: gesture.dx, y: gesture.dy * 0.15 });
                },
                onPanResponderRelease: (_, gesture) => {
                    if (gesture.dx > SWIPE_TRIGGER) {
                        triggerSwipe('right');
                        return;
                    }

                    if (gesture.dx < -SWIPE_TRIGGER) {
                        triggerSwipe('left');
                        return;
                    }

                    animateBackToCenter();
                },
                onPanResponderTerminate: () => {
                    animateBackToCenter();
                },
            }),
        [
            blockMutation.isPending,
            currentCandidate,
            declineMutation.isPending,
            selectMutation.isPending,
            swipe,
        ],
    );

    const confirmBlockCandidate = (candidate: ActivityCandidate) => {
        Alert.alert(
            t('Block this user?'),
            t('You will not see each other in discovery or new session flows.'),
            [
                { text: t('Cancel'), style: 'cancel' },
                {
                    text: t('Block'),
                    style: 'destructive',
                    onPress: () => blockMutation.mutate(candidate),
                },
            ],
        );
    };

    return (
        <SafeAreaView style={styles.safe}>
            <View
                style={{
                    padding: 16,
                    paddingTop: (insets.top || 8) + 6,
                    flex: 1,
                }}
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
                    <Text style={styles.topLabel}>{t('Choose Your Partner')}</Text>
                    <View style={styles.iconSpacer} />
                </View>

                <View style={styles.modeRow}>
                    <Pressable
                        style={[
                            styles.modeChip,
                            isInterestedQueue && styles.modeChipActive,
                        ]}
                        onPress={() => setQueueMode('interested')}
                    >
                        <Text
                            style={[
                                styles.modeChipText,
                                isInterestedQueue && styles.modeChipTextActive,
                            ]}
                        >
                            {t('Interested ({count})', {
                                count: interestedCount,
                            })}
                        </Text>
                    </Pressable>
                    <Pressable
                        style={[
                            styles.modeChip,
                            !isInterestedQueue && styles.modeChipActive,
                            !canSwitchToBroader && styles.modeChipDisabled,
                        ]}
                        onPress={() => {
                            if (canSwitchToBroader) {
                                setQueueMode('broader');
                            }
                        }}
                    >
                        <Text
                            style={[
                                styles.modeChipText,
                                !isInterestedQueue && styles.modeChipTextActive,
                            ]}
                        >
                            {t('Explore ({count})', {
                                count: broaderCount,
                            })}
                        </Text>
                    </Pressable>
                </View>

                {bannerMessage ? (
                    <FlashBanner
                        title={t('Queue Ready')}
                        message={bannerMessage}
                        tone="success"
                        onDismiss={() => setBannerMessage('')}
                    />
                ) : null}

                <LinearGradient
                    colors={theme.gradients.hero}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.hero}
                >
                    <Text style={styles.heroPill}>
                        {isInterestedQueue
                            ? t('INTERESTED QUEUE')
                            : t('BROADER POOL')}
                    </Text>
                    <Text style={styles.heroTitle}>
                        {isInterestedQueue
                            ? t('You choose who feels right')
                            : t('Widen the pool if you want more options')}
                    </Text>
                    <Text style={styles.heroMeta}>
                        {formatActivityScheduleLabel(
                            activity.startsAt,
                            activity.isFlexibleSchedule,
                        )}{' '}
                        • {activity.durationMin} min
                    </Text>
                    <Text style={styles.heroBody}>
                        {isInterestedQueue
                            ? t(
                                  'These people already raised their hand for this session. Swipe through the queue and pick the best fit for tomorrow, not whoever arrived first.',
                              )
                            : t(
                                  'This is your optional wider pool: nearby people who are also actively looking, even if they have not liked this exact post yet.',
                              )}
                    </Text>
                </LinearGradient>

                <View style={styles.deckArea}>
                    {isLoading ? (
                        <View style={styles.stateCard}>
                            <ActivityIndicator color={theme.colors.primary} />
                            <Text style={styles.stateTitle}>
                                {isInterestedQueue
                                    ? t('Loading interested people')
                                    : t('Loading broader nearby matches')}
                            </Text>
                            <Text style={styles.stateText}>
                                {isInterestedQueue
                                    ? t(
                                          'Pulling together the people who already liked this session.',
                                      )
                                    : t(
                                          'Looking for nearby reciprocal requests you could still choose from.',
                                      )}
                            </Text>
                        </View>
                    ) : error ? (
                        <View style={styles.stateCard}>
                            <Feather
                                name="alert-circle"
                                size={26}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.stateTitle}>
                                {t('Could not load candidates')}
                            </Text>
                            <Text style={styles.stateText}>{error.message}</Text>
                            <Pressable
                                style={styles.secondaryBtn}
                                onPress={() => refetch()}
                            >
                                <Text style={styles.secondaryBtnText}>
                                    {t('Try Again')}
                                </Text>
                            </Pressable>
                        </View>
                    ) : currentCandidate ? (
                        <View style={styles.deckStack}>
                            {nextCandidate ? (
                                <View style={[styles.card, styles.cardBehind]}>
                                    <View style={styles.previewIdentityRow}>
                                        <Avatar
                                            uri={nextCandidate.profilePicture}
                                            name={formatPublicName(nextCandidate)}
                                            size={48}
                                        />
                                        <View style={styles.previewCopy}>
                                            <Text
                                                style={styles.previewEyebrow}
                                            >
                                                {t('Next up')}
                                            </Text>
                                            <Text style={styles.previewName}>
                                                {formatPublicName(nextCandidate)}
                                            </Text>
                                            <Text
                                                style={styles.previewSession}
                                            >
                                                {nextCandidate.activeRequest
                                                    ?.title ||
                                                    nextCandidate.matchReason}
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                            ) : null}

                            <Animated.View
                                style={[
                                    styles.card,
                                    {
                                        transform: [
                                            { translateX: swipe.x },
                                            { translateY: swipe.y },
                                            { rotate },
                                        ],
                                    },
                                ]}
                                {...panResponder.panHandlers}
                            >
                                <LinearGradient
                                    colors={['#111827', '#0f172a', '#172554']}
                                    style={StyleSheet.absoluteFill}
                                />

                                <Animated.View
                                    style={[
                                        styles.swipeBadge,
                                        styles.passBadge,
                                        { opacity: passOpacity },
                                    ]}
                                >
                                    <Text style={styles.swipeBadgeText}>
                                        {t('DECLINE')}
                                    </Text>
                                </Animated.View>

                                <Animated.View
                                    style={[
                                        styles.swipeBadge,
                                        styles.pickBadge,
                                        { opacity: pickOpacity },
                                    ]}
                                >
                                    <Text style={styles.swipeBadgeText}>
                                    {t('ACCEPT')}
                                    </Text>
                                </Animated.View>

                                <View style={styles.cardHeader}>
                                    <View
                                        style={styles.identityHeaderRow}
                                    >
                                        <Avatar
                                            uri={
                                                currentCandidate.profilePicture
                                            }
                                            name={formatPublicName(currentCandidate)}
                                            size={70}
                                        />
                                        <View style={styles.identityCopy}>
                                            <Text style={styles.name}>
                                                {formatPublicName(currentCandidate)}
                                            </Text>
                                            <Text style={styles.subtitle}>
                                                {getCandidateSubtitle(
                                                    currentCandidate,
                                                )}
                                            </Text>
                                            <View
                                                style={
                                                    styles.trustBadge
                                                }
                                            >
                                                <Text
                                                    style={
                                                        styles.trustBadgeText
                                                    }
                                                >
                                                    {formatCandidateTrustBadge(
                                                        currentCandidate,
                                                    )}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>
                                    <View style={styles.distancePill}>
                                        <Feather
                                            name="map-pin"
                                            size={12}
                                            color={theme.colors.primary}
                                        />
                                        <Text style={styles.distanceText}>
                                            {currentCandidate.distanceKm.toFixed(
                                                1,
                                            )}{' '}
                                            km
                                        </Text>
                                    </View>
                                </View>

                                <Text style={styles.locationText}>
                                    {currentCandidate.locationLabel}
                                </Text>

                                <View style={styles.signalRow}>
                                    <View style={styles.sourcePill}>
                                        <Text style={styles.sourcePillText}>
                                            {getCandidateSourceLabel(
                                                currentCandidate,
                                            )}
                                        </Text>
                                    </View>
                                    <View style={styles.signalPill}>
                                        <Feather
                                            name="star"
                                            size={12}
                                            color={theme.colors.accent}
                                        />
                                        <Text style={styles.signalText}>
                                            {formatTrustRating(
                                                currentCandidate.trust,
                                            )}
                                        </Text>
                                    </View>
                                    <View style={styles.signalPill}>
                                        <Feather
                                            name="repeat"
                                            size={12}
                                            color={theme.colors.accent}
                                        />
                                        <Text style={styles.signalText}>
                                            {
                                                currentCandidate.trust
                                                    .completedSessions
                                            }{' '}
                                            meetups
                                        </Text>
                                    </View>
                                </View>

                                <View style={styles.reasonBox}>
                                    <Text style={styles.reasonLabel}>
                                        {t('Why this training fit stands out')}
                                    </Text>
                                    <Text style={styles.reasonText}>
                                        {currentCandidate.matchReason}
                                    </Text>
                                </View>

                                <Text style={styles.sectionTitle}>
                                    {currentCandidate.activeRequest
                                        ? t('Live training request')
                                        : t('Interest signal')}
                                </Text>
                                {currentCandidate.activeRequest ? (
                                    <View style={styles.requestCard}>
                                        <View style={styles.requestTopRow}>
                                            <Text style={styles.requestEyebrow}>
                                                {currentCandidate.source ===
                                                'incoming_interest'
                                                    ? t('Interested in this session and actively posting')
                                                    : t('Real active post')}
                                            </Text>
                                            <View style={styles.requestCountPill}>
                                                <Text
                                                    style={
                                                        styles.requestCountText
                                                    }
                                                >
                                                    {formatLiveRequestCount(
                                                        currentCandidate.activeRequestCount,
                                                    )}
                                                </Text>
                                            </View>
                                        </View>
                                        <Text style={styles.requestTitle}>
                                            {currentCandidate.activeRequest.title}
                                        </Text>
                                        <Text style={styles.requestMeta}>
                                            {formatActivityType(
                                                currentCandidate.activeRequest.type,
                                            )}{' '}
                                            •{' '}
                                            {formatActivityScheduleLabel(
                                                currentCandidate.activeRequest.startsAt,
                                                currentCandidate.activeRequest.isFlexibleSchedule,
                                            )}{' '}
                                            •{' '}
                                            {
                                                currentCandidate.activeRequest
                                                    .durationMin
                                            }{' '}
                                            min
                                        </Text>
                                        {currentCandidate.activeRequest.notes ? (
                                            <Text style={styles.requestNotes}>
                                                {
                                                    currentCandidate.activeRequest
                                                        .notes
                                                }
                                            </Text>
                                        ) : null}
                                    </View>
                                ) : (
                                    <View style={styles.requestEmpty}>
                                        <Text style={styles.requestEmptyTitle}>
                                            {currentCandidate.source ===
                                            'incoming_interest'
                                                ? t('Already interested in this post')
                                                : t('No live post right now')}
                                        </Text>
                                        <Text style={styles.requestEmptyText}>
                                            {currentCandidate.source ===
                                            'incoming_interest'
                                                ? t('They already raised their hand for your request, even though they do not have another active post live right now.')
                                                : t('This person is nearby and has compatible training context, but they do not have another active partner request live at the moment.')}
                                        </Text>
                                    </View>
                                )}

                                {currentCandidate.interestMessage ? (
                                    <>
                                        <Text style={styles.sectionTitle}>
                                            {t('Interest message')}
                                        </Text>
                                        <Text style={styles.bioText}>
                                            {currentCandidate.interestMessage}
                                        </Text>
                                    </>
                                ) : null}

                                <Text style={styles.sectionTitle}>{t('Training style')}</Text>
                                <Text style={styles.bioText}>
                                    {currentCandidate.bio ||
                                        t('Focused on consistency, good energy, and showing up for the session.')}
                                </Text>

                                <Text style={styles.sectionTitle}>{t('Preferred training')}</Text>
                                <View style={styles.chipWrap}>
                                    {(currentCandidate.interests.length
                                        ? currentCandidate.interests
                                        : [activity.type]
                                    )
                                        .slice(0, 4)
                                        .map((interest) => (
                                            <View
                                                key={interest}
                                                style={styles.chip}
                                            >
                                                <Text style={styles.chipText}>
                                                    {formatActivityType(
                                                        interest,
                                                    )}
                                                </Text>
                                            </View>
                                        ))}
                                </View>

                                <Text style={styles.hint}>
                                    {t('Drag the card to decide, or use the buttons below if you prefer tapping.')}
                                </Text>

                                <View style={styles.safetyRow}>
                                    <Pressable
                                        style={styles.safetyBtn}
                                        disabled={blockMutation.isPending}
                                        onPress={() =>
                                            navigation.navigate('ReportUser', {
                                                targetUserId:
                                                    currentCandidate.id,
                                                targetName: formatPublicName(currentCandidate),
                                                activityId: activity.id,
                                                originLabel:
                                                    'candidate review',
                                            })
                                        }
                                    >
                                        <Feather
                                            name="flag"
                                            size={14}
                                            color={theme.colors.textMuted}
                                        />
                                        <Text style={styles.safetyBtnText}>
                                            {t('Report')}
                                        </Text>
                                    </Pressable>
                                    <Pressable
                                        style={styles.safetyBtn}
                                        disabled={blockMutation.isPending}
                                        onPress={() =>
                                            confirmBlockCandidate(
                                                currentCandidate,
                                            )
                                        }
                                    >
                                        <Feather
                                            name="slash"
                                            size={14}
                                            color={theme.colors.textMuted}
                                        />
                                        <Text style={styles.safetyBtnText}>
                                            {blockMutation.isPending
                                                ? t('Blocking...')
                                                : t('Block')}
                                        </Text>
                                    </Pressable>
                                </View>
                            </Animated.View>
                        </View>
                    ) : (
                        <View style={styles.stateCard}>
                            <Feather
                                name="users"
                                size={26}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.stateTitle}>
                                {isInterestedQueue
                                    ? t('No interested people yet')
                                    : t('No broader matches right now')}
                            </Text>
                            <Text style={styles.stateText}>
                                {isInterestedQueue
                                    ? canSwitchToBroader
                                        ? t('Your post is live, but nobody else has shown interest yet. You can wait for interest to come in or explore a wider nearby pool.')
                                        : t('Your post is live, but nobody has shown interest yet. Give it a bit of time and come back when more people show interest.')
                                    : t('There are no broader nearby matches right now. Your main interested queue will still update as people show interest in the session.')}
                            </Text>
                            {isInterestedQueue && canSwitchToBroader ? (
                                <Pressable
                                    style={styles.secondaryBtn}
                                    onPress={() => setQueueMode('broader')}
                                >
                                    <Text style={styles.secondaryBtnText}>
                                        {t('Explore Wider Pool')}
                                    </Text>
                                </Pressable>
                            ) : (
                                <Pressable
                                    style={styles.secondaryBtn}
                                    onPress={() => navigation.goBack()}
                                >
                                    <Text style={styles.secondaryBtnText}>
                                        {t('Back To Post')}
                                    </Text>
                                </Pressable>
                            )}
                        </View>
                    )}
                </View>

                <View style={styles.actionRow}>
                    <Pressable
                        style={[
                            styles.actionBtn,
                            styles.skipBtn,
                            (!currentCandidate || selectMutation.isPending) &&
                                styles.actionBtnDisabled,
                        ]}
                        onPress={() => triggerSwipe('left')}
                        disabled={
                            !currentCandidate ||
                            selectMutation.isPending ||
                            declineMutation.isPending ||
                            blockMutation.isPending
                        }
                    >
                        <Feather
                            name="x"
                            size={22}
                            color={theme.colors.textMuted}
                        />
                    </Pressable>

                    <Pressable
                        style={[
                            styles.actionBtn,
                            styles.pickBtn,
                            (!currentCandidate || selectMutation.isPending) &&
                                styles.actionBtnDisabled,
                        ]}
                        onPress={() => triggerSwipe('right')}
                        disabled={
                            !currentCandidate ||
                            selectMutation.isPending ||
                            declineMutation.isPending ||
                            blockMutation.isPending
                        }
                    >
                        {selectMutation.isPending ? (
                            <ActivityIndicator color={theme.colors.white} />
                        ) : (
                            <Feather
                            name="check"
                                size={24}
                                color={theme.colors.white}
                            />
                        )}
                    </Pressable>
                </View>
            </View>
        </SafeAreaView>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.colors.background },
    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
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
    topLabel: { color: theme.colors.text, fontSize: 16, fontWeight: '800' },
    iconSpacer: { width: 36, height: 36 },
    modeRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 12,
    },
    modeChip: {
        flex: 1,
        minHeight: 46,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 14,
        ...softShadow,
    },
    modeChipActive: {
        backgroundColor: '#0F172A',
        borderColor: '#1D4ED8',
    },
    modeChipDisabled: {
        opacity: 0.45,
    },
    modeChipText: {
        color: theme.colors.textMuted,
        fontSize: 13,
        fontWeight: '800',
    },
    modeChipTextActive: {
        color: '#DBEAFE',
    },
    hero: {
        borderRadius: 24,
        padding: 18,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...softShadow,
    },
    heroPill: {
        alignSelf: 'flex-start',
        color: theme.colors.primary,
        fontWeight: '900',
        fontSize: 12,
        letterSpacing: 0.7,
        backgroundColor: theme.colors.primarySoft,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        marginBottom: 12,
    },
    heroTitle: { color: theme.colors.text, fontSize: 27, fontWeight: '900' },
    heroMeta: { color: theme.colors.textMuted, marginTop: 8 },
    heroBody: { color: theme.colors.textMuted, marginTop: 10, lineHeight: 20 },
    deckArea: { flex: 1 },
    deckStack: { flex: 1, justifyContent: 'center' },
    cardBehind: {
        position: 'absolute',
        left: 18,
        right: 18,
        top: 16,
        bottom: -16,
        backgroundColor: '#162238',
        opacity: 0.62,
        justifyContent: 'flex-end',
        padding: 20,
    },
    previewIdentityRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    previewCopy: {
        flex: 1,
    },
    previewEyebrow: {
        color: '#9FB3D1',
        fontSize: 11,
        fontWeight: '800',
        textTransform: 'uppercase',
        letterSpacing: 0.7,
    },
    previewName: {
        color: theme.colors.white,
        fontSize: 18,
        fontWeight: '900',
        marginTop: 4,
    },
    previewSession: {
        color: '#C6D4E8',
        marginTop: 4,
        lineHeight: 18,
    },
    card: {
        flex: 1,
        borderRadius: 28,
        borderWidth: 1,
        borderColor: '#243652',
        overflow: 'hidden',
        padding: 20,
        backgroundColor: '#0E182A',
        ...softShadow,
    },
    swipeBadge: {
        position: 'absolute',
        top: 22,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 2,
        zIndex: 4,
    },
    passBadge: {
        left: 18,
        borderColor: '#F2A7B2',
        backgroundColor: theme.colors.dangerSoft,
    },
    pickBadge: {
        right: 18,
        borderColor: theme.colors.borderStrong,
        backgroundColor: theme.colors.primarySoft,
    },
    swipeBadgeText: {
        color: theme.colors.text,
        fontWeight: '900',
        letterSpacing: 1,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        marginBottom: 10,
        marginTop: 18,
        gap: 12,
    },
    identityHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        flex: 1,
        paddingRight: 8,
    },
    identityCopy: {
        flex: 1,
    },
    name: { color: theme.colors.white, fontSize: 28, fontWeight: '900' },
    subtitle: { color: '#B7C8DD', marginTop: 6, fontWeight: '700' },
    trustBadge: {
        alignSelf: 'flex-start',
        marginTop: 6,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(123,174,255,0.16)',
        borderWidth: 1,
        borderColor: 'rgba(123,174,255,0.28)',
    },
    trustBadgeText: {
        color: '#DCEBFF',
        fontSize: 12,
        fontWeight: '900',
    },
    distancePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: 'rgba(123,174,255,0.12)',
        borderWidth: 1,
        borderColor: 'rgba(123,174,255,0.24)',
    },
    distanceText: { color: '#DCEBFF', fontWeight: '800' },
    locationText: {
        color: '#A8BDD8',
        fontSize: 14,
        marginBottom: 10,
    },
    signalRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 16,
    },
    sourcePill: {
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(191,219,254,0.12)',
        borderWidth: 1,
        borderColor: 'rgba(191,219,254,0.2)',
    },
    sourcePillText: {
        color: '#DBEAFE',
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    signalPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(19,31,51,0.78)',
        borderWidth: 1,
        borderColor: 'rgba(123,174,255,0.18)',
    },
    signalText: {
        color: '#C6D4E8',
        fontSize: 12,
        fontWeight: '800',
    },
    reasonBox: {
        backgroundColor: 'rgba(19,31,51,0.84)',
        borderRadius: 18,
        borderWidth: 1,
        borderColor: 'rgba(123,174,255,0.2)',
        padding: 14,
        marginBottom: 18,
    },
    reasonLabel: {
        color: '#8FB8FF',
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 0.7,
        marginBottom: 8,
    },
    reasonText: { color: '#EEF4FF', lineHeight: 20 },
    requestCard: {
        borderRadius: 20,
        backgroundColor: 'rgba(19,31,51,0.88)',
        borderWidth: 1,
        borderColor: 'rgba(123,174,255,0.16)',
        padding: 14,
        marginBottom: 18,
    },
    requestTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 10,
    },
    requestEyebrow: {
        color: '#BFDBFE',
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 0.7,
    },
    requestCountPill: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: 'rgba(59,130,246,0.18)',
        borderWidth: 1,
        borderColor: 'rgba(191,219,254,0.22)',
    },
    requestCountText: {
        color: '#DBEAFE',
        fontSize: 12,
        fontWeight: '800',
    },
    requestTitle: {
        color: theme.colors.white,
        fontSize: 19,
        fontWeight: '900',
    },
    requestMeta: {
        color: '#BFDBFE',
        marginTop: 8,
        lineHeight: 20,
    },
    requestNotes: {
        color: '#E2E8F0',
        lineHeight: 20,
        marginTop: 10,
    },
    requestEmpty: {
        borderRadius: 20,
        backgroundColor: 'rgba(19,31,51,0.72)',
        borderWidth: 1,
        borderColor: 'rgba(123,174,255,0.14)',
        padding: 14,
        marginBottom: 18,
    },
    requestEmptyTitle: {
        color: '#E2E8F0',
        fontWeight: '900',
        marginBottom: 6,
    },
    requestEmptyText: {
        color: '#94A3B8',
        lineHeight: 20,
    },
    sectionTitle: {
        color: '#EEF4FF',
        fontSize: 15,
        fontWeight: '900',
        marginBottom: 8,
    },
    bioText: {
        color: '#C6D4E8',
        lineHeight: 21,
        marginBottom: 18,
    },
    chipWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    chip: {
        paddingHorizontal: 11,
        paddingVertical: 9,
        borderRadius: 999,
        backgroundColor: 'rgba(19,31,51,0.78)',
        borderWidth: 1,
        borderColor: 'rgba(123,174,255,0.16)',
    },
    chipText: { color: '#D8E5F7', fontWeight: '700' },
    hint: {
        color: '#9FB3D1',
        lineHeight: 19,
        marginTop: 'auto',
    },
    safetyRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 14,
    },
    safetyBtn: {
        flex: 1,
        minHeight: 40,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(148,163,184,0.26)',
        backgroundColor: 'rgba(15,23,42,0.54)',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 7,
    },
    safetyBtnText: {
        color: '#CBD5E1',
        fontWeight: '800',
        fontSize: 12,
    },
    stateCard: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        paddingHorizontal: 24,
        ...softShadow,
    },
    stateTitle: {
        color: theme.colors.text,
        fontSize: 20,
        fontWeight: '900',
        marginTop: 14,
        marginBottom: 8,
        textAlign: 'center',
    },
    stateText: {
        color: theme.colors.textMuted,
        lineHeight: 20,
        textAlign: 'center',
        maxWidth: 300,
    },
    secondaryBtn: {
        marginTop: 18,
        paddingHorizontal: 18,
        paddingVertical: 12,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
    },
    secondaryBtnText: { color: theme.colors.white, fontWeight: '900' },
    actionRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 18,
        marginTop: 18,
        marginBottom: 6,
    },
    actionBtn: {
        width: 68,
        height: 68,
        borderRadius: 34,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    skipBtn: {
        backgroundColor: theme.colors.surface,
        borderColor: theme.colors.border,
    },
    pickBtn: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    actionBtnDisabled: { opacity: 0.5 },
});
