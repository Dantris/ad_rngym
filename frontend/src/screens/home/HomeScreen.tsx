import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Pressable,
    ScrollView,
    Animated,
    TextInput,
    Platform,
    ActivityIndicator,
    Alert,
    Dimensions,
    PanResponder,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import FlashBanner from '../../components/common/FlashBanner';
import Avatar from '../../components/common/Avatar';
import FloatingAccentBubble from '../../components/common/FloatingAccentBubble';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';

// 🧭 navigation imports
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { expressActivityInterest } from '../../api/activityApi';
import {
    getMatchSuggestions,
    type MatchDiscoveryContext,
    type MatchSuggestion,
    type MatchSuggestionsResponse,
} from '../../api/matchApi';
import { getCurrentLocale, translateText, useI18n } from '../../i18n/LanguageProvider';
import type { DiscoverStackParamList } from '../../navigation/DiscoverNavigator';
import { useAuth } from '../../store/AuthProvider';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import { formatTrustMeta, formatTrustRating } from '../../utils/trust';
import { formatPublicName } from '../../utils/displayName';

type Nav = NativeStackNavigationProp<DiscoverStackParamList>;
const SWIPE_TRIGGER = 120;
const SCREEN_WIDTH = Dimensions.get('window').width;
type BrowseMode = 'list' | 'deck';
type DiscoverySortMode = 'closest' | 'soonest' | 'top_rated';

const DISCOVERY_FILTERS = [
    { label: 'All', value: undefined },
    { label: 'Running', value: 'RUNNING' },
    { label: 'Gym', value: 'GYM' },
    { label: 'Cycling', value: 'CYCLING' },
    { label: 'HIIT', value: 'OTHER' },
    { label: 'Yoga', value: 'YOGA' },
] as const;

const DISCOVERY_SORT_OPTIONS: Array<{
    label: string;
    value: DiscoverySortMode;
}> = [
    { label: 'Closest', value: 'closest' },
    { label: 'Soonest', value: 'soonest' },
    { label: 'Top rated', value: 'top_rated' },
];

const CARD_GRADIENTS: Record<string, [string, string, string]> = {
    RUNNING: ['#FCFEFF', '#EFF5FF', '#E0EBFF'],
    GYM: ['#FAFDFF', '#EDF4FF', '#DCE8FF'],
    CYCLING: ['#FFFFFF', '#F0F7FF', '#DCEBFF'],
    YOGA: ['#FCFEFF', '#EEF6FF', '#DFECFF'],
    HIKING: ['#FBFDFF', '#F1F6FF', '#DEE8FF'],
    SWIMMING: ['#FFFFFF', '#EEF5FF', '#DBE7FF'],
    WALKING: ['#FCFEFF', '#EFF5FF', '#E3EEFF'],
    OTHER: ['#FFFFFF', '#F2F7FF', '#E4EEFF'],
};

const FilterChip = ({ label, active = false }: { label: string; active?: boolean }) => {
    const theme = useAppTheme();
    const chipStyles = useMemo(
        () =>
            StyleSheet.create({
                chip: {
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 999,
                    backgroundColor: theme.colors.surface,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                },
                chipText: {
                    color: theme.colors.textMuted,
                    fontSize: 12,
                    fontWeight: '700',
                },
            }),
        [theme],
    );

    return (
        <View
            style={[
                chipStyles.chip,
                active && {
                    backgroundColor: theme.colors.primarySoft,
                    borderColor: theme.colors.primary,
                },
            ]}
        >
            <Text
                style={[
                    chipStyles.chipText,
                    active && { color: theme.colors.primary },
                ]}
            >
                {label}
            </Text>
        </View>
    );
};

function formatStartsAt(value: string) {
    return new Date(value).toLocaleString(getCurrentLocale(), {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function formatScheduleLabel(startsAt: string, isFlexibleSchedule?: boolean) {
    if (isFlexibleSchedule) {
        return translateText('Flexible timing • {day}', {
            day: new Date(startsAt).toLocaleDateString(getCurrentLocale(), {
                month: 'short',
                day: 'numeric',
            }),
        });
    }

    return formatStartsAt(startsAt);
}

function formatActivityType(type: string) {
    return type
        .toLowerCase()
        .split('_')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

function getSuggestionGradient(type: string) {
    return CARD_GRADIENTS[type] || CARD_GRADIENTS.OTHER;
}

function formatTrustBadge(trust: MatchSuggestion['creator']['trust']) {
    if (trust.averageRating) {
        return `${trust.averageRating.toFixed(1)} ★`;
    }

    if (trust.completedSessions > 0) {
        return `${trust.completedSessions} sessions`;
    }

    return 'New';
}

function sortSuggestions(
    suggestions: MatchSuggestion[],
    sortMode: DiscoverySortMode,
) {
    const next = [...suggestions];

    next.sort((a, b) => {
        if (sortMode === 'soonest') {
            const timeDelta =
                new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
            if (timeDelta !== 0) {
                return timeDelta;
            }
        }

        if (sortMode === 'top_rated') {
            const aRating = a.creator.trust.averageRating ?? 0;
            const bRating = b.creator.trust.averageRating ?? 0;
            if (aRating !== bRating) {
                return bRating - aRating;
            }

            if (a.creator.trust.reviewCount !== b.creator.trust.reviewCount) {
                return b.creator.trust.reviewCount - a.creator.trust.reviewCount;
            }

            if (
                a.creator.trust.completedSessions !==
                b.creator.trust.completedSessions
            ) {
                return (
                    b.creator.trust.completedSessions -
                    a.creator.trust.completedSessions
                );
            }
        }

        if (a.distanceKm !== b.distanceKm) {
            return a.distanceKm - b.distanceKm;
        }

        return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    });

    return next;
}

type StateCardModel = {
    icon: React.ComponentProps<typeof Feather>['name'];
    title: string;
    text: string;
    actionLabel: string;
};

function getLocalizedDiscoveryHeadline(
    context: MatchDiscoveryContext | undefined,
    selectedType: string | undefined,
    t: (key: string, params?: Record<string, string | number | null | undefined>) => string,
) {
    if (!context) {
        return null;
    }

    switch (context.state) {
        case 'needs_verification':
            return t('Verify your email to unlock discovery');
        case 'needs_location':
            return t('Add your location to unlock discovery');
        case 'empty':
            if (selectedType) {
                return t('No {type} sessions nearby yet', {
                    type: t(formatActivityType(selectedType)),
                });
            }
            return t('No open sessions nearby yet');
        case 'ready':
            return context.usedRadiusKm > context.requestedRadiusKm
                ? t('Showing a wider discovery area')
                : t('Nearby sessions ready');
        default:
            return t(context.headline);
    }
}

function getLocalizedDiscoveryMessage(
    context: MatchDiscoveryContext | undefined,
    selectedType: string | undefined,
    t: (key: string, params?: Record<string, string | number | null | undefined>) => string,
) {
    if (!context) {
        return null;
    }

    switch (context.state) {
        case 'needs_verification':
            return t(
                'Once your email is verified, we will start showing nearby training partners here.',
            );
        case 'needs_location':
            return t(
                'We use your area to show open sessions nearby, not sessions across the country.',
            );
        case 'empty':
            if (selectedType) {
                return t(
                    'We checked up to {distance} km. Clear the filter or try again a bit later.',
                    { distance: context.usedRadiusKm },
                );
            }
            return t(
                'We checked up to {distance} km. Try again later when more people are looking for a partner.',
                { distance: context.usedRadiusKm },
            );
        case 'ready':
            return context.usedRadiusKm > context.requestedRadiusKm
                ? t(
                      'Nothing was open within {requestedDistance} km, so we widened the search to {usedDistance} km.',
                      {
                          requestedDistance: context.requestedRadiusKm,
                          usedDistance: context.usedRadiusKm,
                      },
                  )
                : t(
                      'Open sessions are sorted by distance so the closest options show up first.',
                  );
        default:
            return t(context.message);
    }
}

export default function HomeScreen() {
    const navigation = useNavigation<Nav>();
    const queryClient = useQueryClient();
    const { user } = useAuth();
    const { t } = useI18n();
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const [selectedType, setSelectedType] = useState<string | undefined>(
        undefined,
    );
    const [searchQuery, setSearchQuery] = useState('');
    const [dismissedActivityIds, setDismissedActivityIds] = useState<string[]>(
        [],
    );
    const [browseMode, setBrowseMode] = useState<BrowseMode>('list');
    const [sortMode, setSortMode] = useState<DiscoverySortMode>('closest');
    const [showFlexibleOnly, setShowFlexibleOnly] = useState(false);
    const [pendingInterestActivityId, setPendingInterestActivityId] =
        useState<string | null>(null);
    const [banner, setBanner] = useState<{
        title: string;
        message: string;
    } | null>(null);

    const swipe = useRef(new Animated.ValueXY()).current;
    const tabBarHeight = useBottomTabBarHeight();
    const insets = useSafeAreaInsets();

    const {
        data,
        isLoading,
        isFetching,
        error,
        refetch,
    } = useQuery<MatchSuggestionsResponse, Error>({
        queryKey: [
            'matchSuggestions',
            selectedType,
            user?.discoveryRadiusKm ?? 25,
            (user?.interests || []).join(','),
        ],
        queryFn: () =>
            getMatchSuggestions({
                type: selectedType,
                limit: 40,
            }),
    });

    const suggestions = data?.suggestions || [];
    const discoveryContext = data?.context;

    useEffect(() => {
        setDismissedActivityIds([]);
    }, [selectedType]);

    const normalizedSearchQuery = searchQuery.trim().toLowerCase();

    const matchingSuggestions = useMemo(() => {
        return suggestions.filter((suggestion) => {
            if (!normalizedSearchQuery) {
                return true;
            }

            const haystack = [
                suggestion.title,
                suggestion.type,
                suggestion.notes,
                suggestion.locationLabel,
                suggestion.creator.firstName,
                suggestion.creator.lastName,
                suggestion.creator.bio,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return haystack.includes(normalizedSearchQuery);
        });
    }, [normalizedSearchQuery, suggestions]);

    const refinedSuggestions = useMemo(
        () =>
            matchingSuggestions.filter(
                (suggestion) =>
                    !showFlexibleOnly || suggestion.isFlexibleSchedule,
            ),
        [matchingSuggestions, showFlexibleOnly],
    );

    const filteredSuggestions = useMemo(
        () =>
            sortSuggestions(
                refinedSuggestions.filter(
                    (suggestion) =>
                        !dismissedActivityIds.includes(suggestion.activityId),
                ),
                sortMode,
            ),
        [dismissedActivityIds, refinedSuggestions, sortMode],
    );

    const hasSearchQuery = normalizedSearchQuery.length > 0;
    const searchFilteredOut =
        hasSearchQuery &&
        matchingSuggestions.length === 0 &&
        suggestions.length > 0;
    const refinementFilteredOut =
        showFlexibleOnly &&
        refinedSuggestions.length === 0 &&
        matchingSuggestions.length > 0;
    const clearedCurrentStack =
        browseMode === 'deck' &&
        !hasSearchQuery &&
        filteredSuggestions.length === 0 &&
        refinedSuggestions.length > 0;

    const suggestion = filteredSuggestions[0];
    const nextSuggestion = filteredSuggestions[1];
    const suggestionGradient = suggestion
        ? getSuggestionGradient(suggestion.type)
        : CARD_GRADIENTS.OTHER;
    const heroName = suggestion
        ? formatPublicName(suggestion.creator)
        : 'No more matches';
    const localizedDiscoveryHeadline = getLocalizedDiscoveryHeadline(
        discoveryContext,
        selectedType,
        t,
    );
    const localizedDiscoveryMessage = getLocalizedDiscoveryMessage(
        discoveryContext,
        selectedType,
        t,
    );
    const preferredActivityTypes = user?.interests || [];
    const discoveryRadiusKm = user?.discoveryRadiusKm ?? 25;
    const preferenceSummary =
        preferredActivityTypes.length > 0
            ? t('Showing {types} within {distance} km.', {
                  types: preferredActivityTypes
                      .map((value) => t(formatActivityType(value)))
                      .join(', '),
                  distance: discoveryRadiusKm,
              })
            : t('Showing all nearby sessions within {distance} km.', {
                  distance: discoveryRadiusKm,
              });

    const interestMutation = useMutation({
        mutationFn: (activityId: string) => expressActivityInterest(activityId),
        onMutate: (activityId) => {
            setPendingInterestActivityId(activityId);
        },
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['matchSuggestions'] });
            setBanner({
                title: result.alreadyInterested
                    ? 'Already interested'
                    : 'Interest sent',
                message: result.alreadyInterested
                    ? 'You already raised your hand for that request. If they pick you, it will show up in Matches.'
                    : 'They can now see your interest in their review queue. If they accept you, the session will move into your sessions.',
            });
        },
        onError: (mutationError: Error, activityId) => {
            setDismissedActivityIds((current) =>
                current.filter((id) => id !== activityId),
            );
            Alert.alert(
                'Could not send interest',
                mutationError.message || 'Please try again in a moment.',
            );
        },
        onSettled: () => {
            setPendingInterestActivityId(null);
        },
    });

    useEffect(() => {
        swipe.setValue({ x: 0, y: 0 });
    }, [suggestion?.activityId, swipe]);

    const animateBackToCenter = () => {
        Animated.spring(swipe, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: true,
            bounciness: 8,
        }).start();
    };

    const completeDecision = (direction: 'pass' | 'like') => {
        if (!suggestion) {
            return;
        }

        const activityId = suggestion.activityId;
        setDismissedActivityIds((current) => [...current, activityId]);
        swipe.setValue({ x: 0, y: 0 });

        if (direction === 'like') {
            sendInterest(activityId);
            return;
        }
    };

    const animateDecision = (direction: 'pass' | 'like') => {
        Animated.timing(swipe, {
            toValue: {
                x: direction === 'like' ? SCREEN_WIDTH : -SCREEN_WIDTH,
                y: direction === 'like' ? -24 : 16,
            },
            duration: 180,
            useNativeDriver: true,
        }).start(() => {
            completeDecision(direction);
        });
    };

    const sendInterest = (
        activityId: string,
        options?: {
            dismiss?: boolean;
        },
    ) => {
        if (interestMutation.isPending) {
            return;
        }

        if (options?.dismiss) {
            setDismissedActivityIds((current) =>
                current.includes(activityId)
                    ? current
                    : [...current, activityId],
            );
        }

        interestMutation.mutate(activityId);
    };

    const handleSwipe = (liked: boolean) => {
        if (!suggestion || interestMutation.isPending) {
            return;
        }

        animateDecision(liked ? 'like' : 'pass');
    };

    const rotate = swipe.x.interpolate({
        inputRange: [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
        outputRange: ['-11deg', '0deg', '11deg'],
    });
    const cardScale = swipe.x.interpolate({
        inputRange: [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
        outputRange: [0.97, 1, 0.97],
    });
    const pickOpacity = swipe.x.interpolate({
        inputRange: [0, 50, SWIPE_TRIGGER],
        outputRange: [0, 0.3, 1],
        extrapolate: 'clamp',
    });
    const passOpacity = swipe.x.interpolate({
        inputRange: [-SWIPE_TRIGGER, -50, 0],
        outputRange: [1, 0.3, 0],
        extrapolate: 'clamp',
    });
    const previewScale = swipe.x.interpolate({
        inputRange: [-SWIPE_TRIGGER, 0, SWIPE_TRIGGER],
        outputRange: [0.95, 0.92, 0.95],
        extrapolate: 'clamp',
    });
    const previewTranslateY = swipe.x.interpolate({
        inputRange: [-SWIPE_TRIGGER, 0, SWIPE_TRIGGER],
        outputRange: [12, 20, 12],
        extrapolate: 'clamp',
    });

    const panResponder = useMemo(
        () =>
            PanResponder.create({
                onMoveShouldSetPanResponder: (_, gesture) =>
                    !!suggestion &&
                    !interestMutation.isPending &&
                    Math.abs(gesture.dx) > 8 &&
                    Math.abs(gesture.dx) > Math.abs(gesture.dy),
                onPanResponderMove: (_, gesture) => {
                    swipe.setValue({ x: gesture.dx, y: gesture.dy * 0.14 });
                },
                onPanResponderRelease: (_, gesture) => {
                    if (gesture.dx > SWIPE_TRIGGER) {
                        animateDecision('like');
                        return;
                    }

                    if (gesture.dx < -SWIPE_TRIGGER) {
                        animateDecision('pass');
                        return;
                    }

                    animateBackToCenter();
                },
                onPanResponderTerminate: () => {
                    animateBackToCenter();
                },
            }),
        [interestMutation.isPending, suggestion, swipe],
    );

    const openProfile = (targetSuggestion?: MatchSuggestion) => {
        const selectedSuggestion = targetSuggestion ?? suggestion;
        if (!selectedSuggestion) {
            return;
        }

        navigation.navigate('PartnerProfile', {
            id: selectedSuggestion.creator.id,
            activityId: selectedSuggestion.activityId,
            name: formatPublicName(selectedSuggestion.creator),
            age: selectedSuggestion.creator.age,
            activity: formatActivityType(selectedSuggestion.type),
            location: selectedSuggestion.locationLabel,
            level: selectedSuggestion.creator.fitnessLevel,
            distanceKm: selectedSuggestion.distanceKm,
            title: selectedSuggestion.title,
            notes: selectedSuggestion.notes,
            bio: selectedSuggestion.creator.bio,
            startsAt: selectedSuggestion.startsAt,
            isFlexibleSchedule: selectedSuggestion.isFlexibleSchedule,
            durationMin: selectedSuggestion.durationMin,
            maxParticipants: selectedSuggestion.maxParticipants,
            intensity: selectedSuggestion.intensity,
            image: selectedSuggestion.creator.profilePicture,
            photos: selectedSuggestion.creator.profilePictures,
            trust: selectedSuggestion.creator.trust,
        });
    };

    const openProfileTab = () => {
        navigation.getParent()?.navigate('Profile' as never);
    };

    const openCreateRequest = () => {
        (navigation.getParent() as any)?.navigate('Matches', {
            screen: 'CreateActivity',
        });
    };

    const resetDiscoveryView = () => {
        setDismissedActivityIds([]);
        setSelectedType(undefined);
        setSearchQuery('');
        setSortMode('closest');
        setShowFlexibleOnly(false);
    };

    const handleStateAction = () => {
        if (searchFilteredOut) {
            setSearchQuery('');
            return;
        }

        if (refinementFilteredOut) {
            setShowFlexibleOnly(false);
            return;
        }

        if (clearedCurrentStack) {
            setDismissedActivityIds([]);
            void refetch();
            return;
        }

        switch (discoveryContext?.action) {
            case 'open_profile':
                openProfileTab();
                return;
            case 'clear_filters':
                resetDiscoveryView();
                return;
            default:
                if (discoveryContext?.state === 'needs_verification') {
                    openProfileTab();
                    return;
                }
                setDismissedActivityIds([]);
                void refetch();
        }
    };

    const stateCard = useMemo<StateCardModel>(() => {
        if (error) {
            return {
                icon: 'wifi-off',
                title: t('Discovery needs a connection'),
                text:
                    error.message ||
                    t(
                        'We could not load nearby sessions right now. Please try again.',
                    ),
                actionLabel: isFetching ? t('Refreshing...') : t('Try again'),
            };
        }

        if (searchFilteredOut) {
            return {
                icon: 'search',
                title: t('Nothing matched that search'),
                text: t(
                    'Try a different name, activity, or goal, or clear the search to see nearby sessions again.',
                ),
                actionLabel: t('Clear search'),
            };
        }

        if (refinementFilteredOut) {
            return {
                icon: 'clock',
                title: t('No flexible requests right now'),
                text: t(
                    'You are only showing flexible-time sessions at the moment. Switch that off to see every nearby listing again.',
                ),
                actionLabel: t('Show all timings'),
            };
        }

        if (clearedCurrentStack) {
            return {
                icon: 'moon',
                title: t('You cleared the current stack'),
                text: t(
                    'Refresh for another pass through nearby sessions, or change your filters for a different mix.',
                ),
                actionLabel: isFetching
                    ? t('Refreshing...')
                    : t('Refresh suggestions'),
            };
        }

        if (discoveryContext) {
            switch (discoveryContext.state) {
                case 'needs_location':
                    return {
                        icon: 'map-pin',
                        title:
                            localizedDiscoveryHeadline ??
                            discoveryContext.headline,
                        text:
                            localizedDiscoveryMessage ??
                            discoveryContext.message,
                        actionLabel: t('Open profile'),
                    };
                case 'needs_verification':
                    return {
                        icon: 'mail',
                        title:
                            localizedDiscoveryHeadline ??
                            discoveryContext.headline,
                        text:
                            localizedDiscoveryMessage ??
                            discoveryContext.message,
                        actionLabel: t('Open profile'),
                    };
                case 'empty':
                    return {
                        icon: selectedType ? 'sliders' : 'compass',
                        title:
                            localizedDiscoveryHeadline ??
                            discoveryContext.headline,
                        text:
                            localizedDiscoveryMessage ??
                            discoveryContext.message,
                        actionLabel:
                            discoveryContext.action === 'clear_filters'
                                ? t('Clear filters')
                                : isFetching
                                    ? t('Refreshing...')
                                    : t('Refresh suggestions'),
                    };
                default:
                    return {
                        icon: 'compass',
                        title: t('No more matches right now'),
                        text: t(
                            'Refresh to check again, or try a different activity filter to widen the mix.',
                        ),
                        actionLabel: isFetching
                            ? t('Refreshing...')
                            : t('Refresh suggestions'),
                    };
            }
        }

        return {
            icon: 'compass',
            title: t('Discovery is warming up'),
            text: t('Pulling together nearby sessions for you now.'),
            actionLabel: t('Refresh suggestions'),
        };
    }, [
        clearedCurrentStack,
        discoveryContext,
        error,
        isFetching,
        refinementFilteredOut,
        searchFilteredOut,
        selectedType,
        t,
        localizedDiscoveryHeadline,
        localizedDiscoveryMessage,
    ]);

    return (
        <SafeAreaView style={styles.safe}>
            <AmbientScreenBackground variant="discover" />
            {/* subtle background glow */}
            <LinearGradient
                colors={['rgba(47,107,255,0.12)', 'transparent']}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
            />

            {/* header */}
            <View style={[styles.header, { paddingTop: insets.top || 8 }]}>
                <View style={styles.headerRow}>
                    <View>
                        <Text style={styles.greet}>
                            {t('Hi, {name}', {
                                name: user?.firstName || t('there'),
                            })}
                        </Text>
                        <Text style={styles.sub}>
                            {t(
                                'Browse live training sessions and match with people nearby.',
                            )}
                        </Text>
                    </View>
                    <View style={styles.avatarWrap}>
                        <LinearGradient
                            colors={theme.gradients.badge}
                            style={styles.avatarRing}
                        />
                        <View style={styles.avatar} />
                    </View>
                </View>
                <View style={styles.headerActions}>
                    <FloatingAccentBubble
                        label={t('Discover')}
                        icon="compass"
                    />
                    <Pressable style={styles.settingsBtn}>
                        <Feather
                            name="settings"
                            size={18}
                            color={theme.colors.textMuted}
                        />
                    </Pressable>
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
            contentContainerStyle={{
                paddingHorizontal: 16,
                paddingBottom: tabBarHeight + insets.bottom + 72,
                paddingTop: 8,
            }}
        >
                {/* search + filters */}
                <View style={styles.searchBox}>
                    <Feather
                        name="search"
                        size={18}
                        color={theme.colors.textSoft}
                    />
                    <TextInput
                        placeholder={t('Search activities, people, goals')}
                        placeholderTextColor={theme.colors.textSoft}
                        style={styles.searchInput}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    <Pressable style={styles.filterBtn}>
                        <Feather name="sliders" size={16} color="#fff" />
                    </Pressable>
                </View>

                <View style={styles.profilePreferenceCard}>
                    <Text style={styles.profilePreferenceLabel}>
                        {t('Based on your profile')}
                    </Text>
                    <Text style={styles.profilePreferenceBody}>
                        {preferenceSummary}
                    </Text>
                </View>

                {banner ? (
                    <FlashBanner
                        title={banner.title}
                        message={banner.message}
                        tone="success"
                        onDismiss={() => setBanner(null)}
                    />
                ) : null}

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8, paddingVertical: 8 }}
                >
                    {DISCOVERY_FILTERS.map((filter) => (
                        <Pressable
                            key={filter.label}
                            onPress={() => setSelectedType(filter.value)}
                        >
                            <FilterChip
                                label={t(filter.label)}
                                active={selectedType === filter.value}
                            />
                        </Pressable>
                    ))}
                </ScrollView>

                <View style={styles.deckHeader}>
                    <View>
                        <Text style={styles.deckLabel}>
                            {t('Active partner requests')}
                        </Text>
                        <Text style={styles.deckTitle}>
                            {filteredSuggestions.length > 0
                                ? t('{count} listings to compare', {
                                      count: filteredSuggestions.length,
                                  })
                                : t('Discovery queue')}
                        </Text>
                    </View>
                    <View style={styles.browseModeRow}>
                        {(['list', 'deck'] as const).map((mode) => (
                            <Pressable
                                key={mode}
                                style={[
                                    styles.browseModePill,
                                    browseMode === mode &&
                                        styles.browseModePillActive,
                                ]}
                                onPress={() => setBrowseMode(mode)}
                            >
                                <Text
                                    style={[
                                        styles.browseModeText,
                                        browseMode === mode &&
                                            styles.browseModeTextActive,
                                    ]}
                                >
                                    {mode === 'list' ? t('All') : t('Swipe')}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                </View>

                {browseMode === 'list' ? (
                    <View style={styles.discoveryTools}>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.discoveryToolsRow}
                        >
                            {DISCOVERY_SORT_OPTIONS.map((option) => (
                                <Pressable
                                    key={option.value}
                                    style={[
                                        styles.discoveryToolPill,
                                        sortMode === option.value &&
                                            styles.discoveryToolPillActive,
                                    ]}
                                    onPress={() => setSortMode(option.value)}
                                >
                                    <Text
                                        style={[
                                            styles.discoveryToolText,
                                            sortMode === option.value &&
                                                styles.discoveryToolTextActive,
                                        ]}
                                    >
                                        {t(option.label)}
                                    </Text>
                                </Pressable>
                            ))}
                            <Pressable
                                style={[
                                    styles.discoveryToolPill,
                                    showFlexibleOnly &&
                                        styles.discoveryToolPillActive,
                                ]}
                                onPress={() =>
                                    setShowFlexibleOnly((current) => !current)
                                }
                            >
                                <Feather
                                    name="clock"
                                    size={14}
                                    color={
                                        showFlexibleOnly
                                            ? theme.colors.primary
                                            : theme.colors.textSoft
                                    }
                                />
                                <Text
                                    style={[
                                        styles.discoveryToolText,
                                        showFlexibleOnly &&
                                            styles.discoveryToolTextActive,
                                    ]}
                                >
                                    {t('Flexible only')}
                                </Text>
                            </Pressable>
                        </ScrollView>
                    </View>
                ) : null}

                <View
                    style={
                        browseMode === 'list'
                            ? styles.listArea
                            : styles.deckArea
                    }
                >
                    {isLoading ? (
                        <View style={styles.stateCardLarge}>
                            <ActivityIndicator color={theme.colors.primary} />
                            <Text style={styles.stateTitle}>
                                {t('Loading nearby sessions')}
                            </Text>
                            <Text style={styles.stateText}>
                                {t('Pulling in open activities around you.')}
                            </Text>
                        </View>
                    ) : browseMode === 'list' && filteredSuggestions.length > 0 ? (
                        <>
                            <View style={styles.listSummary}>
                                <Text style={styles.listSummaryTitle}>
                                    {t('Browse everything before you decide')}
                                </Text>
                                <Text style={styles.listSummaryBody}>
                                    {t('Sorted by')} {' '}
                                    {
                                        DISCOVERY_SORT_OPTIONS.find(
                                            (option) =>
                                                option.value === sortMode,
                                        )?.label.toLowerCase()
                                    }
                                    {showFlexibleOnly
                                        ? t(
                                              ' with only flexible-time requests showing.',
                                          )
                                        : t(
                                              '. Compare time, activity type, distance, and vibe without burning through the swipe stack.',
                                          )}
                                </Text>
                            </View>

                            {filteredSuggestions.map((item) => {
                                const isPending =
                                    pendingInterestActivityId ===
                                    item.activityId;
                                const gradient = getSuggestionGradient(
                                    item.type,
                                );

                                return (
                                    <Pressable
                                        key={item.activityId}
                                        style={styles.listCardShell}
                                        onPress={() => openProfile(item)}
                                    >
                                        <LinearGradient
                                            colors={gradient}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 1 }}
                                            style={styles.listCard}
                                        >
                                            <View style={styles.listCardTop}>
                                                <Text
                                                    style={
                                                        styles.listActivityType
                                                    }
                                                >
                                                    {formatActivityType(
                                                        item.type,
                                                    )}
                                                </Text>
                                                <View
                                                    style={
                                                        styles.listDistancePill
                                                    }
                                                >
                                                    <Feather
                                                        name="map-pin"
                                                        size={12}
                                                        color={
                                                            theme.colors.primary
                                                        }
                                                    />
                                                    <Text
                                                        style={
                                                            styles.listDistanceText
                                                        }
                                                    >
                                                        {item.distanceKm} km
                                                    </Text>
                                                </View>
                                            </View>

                                            <View
                                                style={styles.listIdentityRow}
                                            >
                                                <Avatar
                                                    uri={
                                                        item.creator
                                                            .profilePicture
                                                    }
                                                    name={formatPublicName(item.creator)}
                                                    size={60}
                                                />
                                                <View
                                                    style={
                                                        styles.listIdentityCopy
                                                    }
                                                >
                                                    <Text
                                                        style={
                                                            styles.listIdentityName
                                                        }
                                                    >
                                                        {formatPublicName(item.creator)}
                                                    </Text>
                                                    <Text
                                                        style={
                                                            styles.listIdentityMeta
                                                        }
                                                    >
                                                        {item.creator.age} •{' '}
                                                        {
                                                            item.creator
                                                                .fitnessLevel
                                                        }
                                                    </Text>
                                                </View>
                                                <View
                                                    style={
                                                        styles.listTrustBadge
                                                    }
                                                >
                                                    <Text
                                                        style={
                                                            styles.listTrustBadgeText
                                                        }
                                                    >
                                                        {formatTrustBadge(
                                                            item.creator
                                                                .trust,
                                                        )}
                                                    </Text>
                                                </View>
                                            </View>

                                            <Text style={styles.listTitle}>
                                                {item.title}
                                            </Text>
                                            <Text style={styles.listTrustLine}>
                                                {formatTrustRating(
                                                    item.creator.trust,
                                                )}{' '}
                                                •{' '}
                                                {formatTrustMeta(
                                                    item.creator.trust,
                                                )}
                                            </Text>
                                            <Text style={styles.listMeta}>
                                                    {formatScheduleLabel(
                                                        item.startsAt,
                                                        item.isFlexibleSchedule,
                                                    )}{' '}
                                                    • {item.durationMin} min
                                                {item.maxParticipants &&
                                                item.maxParticipants > 1
                                                    ? ` • ${item.maxParticipants} spots`
                                                    : ''}
                                                {item.intensity
                                                    ? ` • ${item.intensity}`
                                                    : ''}
                                            </Text>
                                            <Text
                                                style={styles.listLocation}
                                            >
                                                {item.locationLabel}
                                            </Text>
                                            <View
                                                style={styles.listSignalRow}
                                            >
                                                <View
                                                    style={
                                                        styles.listSignalPill
                                                    }
                                                >
                                                    <Feather
                                                        name="clock"
                                                        size={12}
                                                        color={
                                                            theme.colors.primary
                                                        }
                                                    />
                                                    <Text
                                                        style={
                                                            styles.listSignalText
                                                        }
                                                    >
                                                        {item.isFlexibleSchedule
                                                            ? 'Flexible time'
                                                            : 'Fixed session'}
                                                    </Text>
                                                </View>
                                                <View
                                                    style={
                                                        styles.listSignalPill
                                                    }
                                                >
                                                    <Feather
                                                        name="repeat"
                                                        size={12}
                                                        color={
                                                            theme.colors.primary
                                                        }
                                                    />
                                                    <Text
                                                        style={
                                                            styles.listSignalText
                                                        }
                                                    >
                                                        {
                                                            item.creator.trust
                                                                .completedSessions
                                                        }{' '}
                                                        meetups
                                                    </Text>
                                                </View>
                                            </View>
                                            <Text style={styles.listBody}>
                                                {item.notes ||
                                                    item.creator.bio ||
                                                    'Open partner request nearby.'}
                                            </Text>

                                            <View
                                                style={styles.listActionRow}
                                            >
                                                <Pressable
                                                    style={
                                                        styles.listSecondaryBtn
                                                    }
                                                    onPress={() =>
                                                        openProfile(item)
                                                    }
                                                >
                                                    <Text
                                                        style={
                                                            styles.listSecondaryBtnText
                                                        }
                                                    >
                                                        View
                                                    </Text>
                                                </Pressable>
                                                <Pressable
                                                    style={[
                                                        styles.listPrimaryBtn,
                                                        isPending &&
                                                            styles.btnDisabled,
                                                    ]}
                                                    disabled={isPending}
                                                    onPress={() =>
                                                        sendInterest(
                                                            item.activityId,
                                                            {
                                                                dismiss: true,
                                                            },
                                                        )
                                                    }
                                                >
                                                    <LinearGradient
                                                        colors={
                                                            theme.gradients.primary
                                                        }
                                                        style={
                                                            StyleSheet.absoluteFill
                                                        }
                                                        start={{
                                                            x: 0,
                                                            y: 0,
                                                        }}
                                                        end={{
                                                            x: 1,
                                                            y: 1,
                                                        }}
                                                    />
                                                    {isPending ? (
                                                        <ActivityIndicator
                                                            color={
                                                                theme.colors.white
                                                            }
                                                        />
                                                    ) : (
                                                        <>
                                                            <Feather
                                                                name="send"
                                                                size={16}
                                                                color={
                                                                    theme.colors.white
                                                                }
                                                            />
                                                            <Text
                                                                style={
                                                                    styles.listPrimaryBtnText
                                                                }
                                                            >
                                                                I&apos;m interested
                                                            </Text>
                                                        </>
                                                    )}
                                                </Pressable>
                                            </View>
                                        </LinearGradient>
                                    </Pressable>
                                );
                            })}
                        </>
                    ) : suggestion ? (
                        <>
                            {nextSuggestion ? (
                                <Animated.View
                                    pointerEvents="none"
                                    style={[
                                        styles.previewCard,
                                        {
                                            transform: [
                                                { scale: previewScale },
                                                { translateY: previewTranslateY },
                                            ],
                                        },
                                    ]}
                                >
                                    <LinearGradient
                                        colors={getSuggestionGradient(nextSuggestion.type)}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 1 }}
                                        style={styles.previewCardFill}
                                    >
                                        <Text style={styles.previewEyebrow}>Up next</Text>
                                        <Text style={styles.previewName}>
                                            {formatPublicName(nextSuggestion.creator)}
                                        </Text>
                                        <Text style={styles.previewSession}>
                                            {nextSuggestion.title}
                                        </Text>
                                    </LinearGradient>
                                </Animated.View>
                            ) : null}

                            <Animated.View
                                style={[
                                    styles.cardContainer,
                                    {
                                        transform: [
                                            { translateX: swipe.x },
                                            { translateY: swipe.y },
                                            { rotate },
                                            { scale: cardScale },
                                        ],
                                    },
                                ]}
                                {...panResponder.panHandlers}
                            >
                                <Animated.View
                                    pointerEvents="none"
                                    style={[
                                        styles.swipeBadge,
                                        styles.passBadge,
                                        { opacity: passOpacity },
                                    ]}
                                >
                                    <Text style={styles.swipeBadgeText}>PASS</Text>
                                </Animated.View>
                                <Animated.View
                                    pointerEvents="none"
                                    style={[
                                        styles.swipeBadge,
                                        styles.pickBadge,
                                        { opacity: pickOpacity },
                                    ]}
                                >
                                    <Text style={styles.swipeBadgeText}>INTEREST</Text>
                                </Animated.View>

                                <Pressable
                                    style={{ flex: 1 }}
                                    onPress={() => openProfile()}
                                >
                                    <LinearGradient
                                        colors={suggestionGradient}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 1 }}
                                        style={styles.card}
                                    >
                                        <View style={styles.cardTop}>
                                            <View style={styles.deckIdentityRow}>
                                                <Avatar
                                                    uri={
                                                        suggestion.creator
                                                            .profilePicture
                                                    }
                                                    name={heroName}
                                                    size={68}
                                                />
                                                <View
                                                    style={styles.identityBlock}
                                                >
                                                    <Text style={styles.name}>
                                                        {heroName}
                                                    </Text>
                                                    <Text
                                                        style={styles.ageLine}
                                                    >
                                                        {
                                                            suggestion.creator
                                                                .age
                                                        }{' '}
                                                        •{' '}
                                                        {
                                                            suggestion.creator
                                                                .fitnessLevel
                                                        }
                                                    </Text>
                                                    <View
                                                        style={
                                                            styles.deckTrustBadge
                                                        }
                                                    >
                                                        <Text
                                                            style={
                                                                styles.deckTrustBadgeText
                                                            }
                                                        >
                                                            {formatTrustBadge(
                                                                suggestion
                                                                    .creator
                                                                    .trust,
                                                            )}
                                                        </Text>
                                                    </View>
                                                </View>
                                            </View>
                                            <View style={styles.distancePill}>
                                                <Feather
                                                    name="map-pin"
                                                    size={13}
                                                    color={theme.colors.primary}
                                                />
                                                <Text style={styles.distancePillText}>
                                                    {suggestion.distanceKm} km
                                                </Text>
                                            </View>
                                        </View>

                                        <View style={styles.cardMiddle}>
                                            <Text style={styles.activityEyebrow}>
                                                {formatActivityType(suggestion.type)}
                                            </Text>
                                            <Text style={styles.sessionTitle}>
                                                {suggestion.title}
                                            </Text>
                                            <Text style={styles.sessionMeta}>
                                                {formatScheduleLabel(
                                                    suggestion.startsAt,
                                                    suggestion.isFlexibleSchedule,
                                                )}{' '}
                                                • {suggestion.durationMin} min
                                                {suggestion.maxParticipants &&
                                                suggestion.maxParticipants > 1
                                                    ? ` • ${suggestion.maxParticipants} spots`
                                                    : ''}
                                                {suggestion.intensity
                                                    ? ` • ${suggestion.intensity}`
                                                    : ''}
                                            </Text>
                                            <Text style={styles.locationLine}>
                                                {suggestion.locationLabel}
                                            </Text>
                                            <View
                                                style={styles.deckSignalRow}
                                            >
                                                <View
                                                    style={
                                                        styles.deckSignalPill
                                                    }
                                                >
                                                    <Feather
                                                        name="star"
                                                        size={12}
                                                        color={
                                                            theme.colors.primary
                                                        }
                                                    />
                                                    <Text
                                                        style={
                                                            styles.deckSignalText
                                                        }
                                                    >
                                                        {formatTrustMeta(
                                                            suggestion.creator
                                                                .trust,
                                                        )}
                                                    </Text>
                                                </View>
                                                <View
                                                    style={
                                                        styles.deckSignalPill
                                                    }
                                                >
                                                    <Feather
                                                        name="map"
                                                        size={12}
                                                        color={
                                                            theme.colors.primary
                                                        }
                                                    />
                                                    <Text
                                                        style={
                                                            styles.deckSignalText
                                                        }
                                                    >
                                                        {suggestion.distanceKm}{' '}
                                                        km away
                                                    </Text>
                                                </View>
                                            </View>
                                        </View>

                                        <View style={styles.summaryCard}>
                                            {discoveryContext?.searchExpanded ? (
                                                <View style={styles.rangeNotice}>
                                                    <Feather
                                                        name="compass"
                                                        size={13}
                                                        color={theme.colors.primary}
                                                    />
                                                    <Text style={styles.rangeNoticeText}>
                                                        {localizedDiscoveryMessage ??
                                                            discoveryContext.message}
                                                    </Text>
                                                </View>
                                            ) : null}
                                            <Text style={styles.summaryLabel}>
                                                Why this could work
                                            </Text>
                                            <Text style={styles.summaryBody}>
                                                {suggestion.notes ||
                                                    suggestion.creator.bio ||
                                                    'Open session looking for a training partner with matching availability nearby.'}
                                            </Text>
                                        </View>

                                        <View style={styles.cardFooter}>
                                            <Text style={styles.footerHint}>
                                                Swipe right to send interest for this session, or open the full details first.
                                            </Text>
                                            <View style={styles.detailPill}>
                                                <Text style={styles.detailPillText}>
                                                    View details
                                                </Text>
                                                <Feather
                                                    name="arrow-right"
                                                    size={14}
                                                    color={theme.colors.primary}
                                                />
                                            </View>
                                        </View>
                                    </LinearGradient>
                                </Pressable>
                            </Animated.View>

                            <View style={styles.quickActions}>
                                <Pressable
                                    style={[
                                        styles.btnNo,
                                        (!suggestion || interestMutation.isPending) &&
                                            styles.btnDisabled,
                                    ]}
                                    onPress={() => handleSwipe(false)}
                                    disabled={!suggestion || interestMutation.isPending}
                                >
                                    <Feather
                                        name="x"
                                        size={24}
                                        color={theme.colors.textMuted}
                                    />
                                </Pressable>
                                <Pressable
                                    style={[
                                        styles.btnDetails,
                                        (!suggestion || interestMutation.isPending) &&
                                            styles.btnDisabled,
                                    ]}
                                    onPress={() => openProfile()}
                                    disabled={!suggestion || interestMutation.isPending}
                                >
                                    <Feather
                                        name="user"
                                        size={20}
                                        color={theme.colors.primary}
                                    />
                                </Pressable>
                                <Pressable
                                    style={[
                                        styles.btnYes,
                                        (!suggestion || interestMutation.isPending) &&
                                            styles.btnDisabled,
                                    ]}
                                    onPress={() => handleSwipe(true)}
                                    disabled={!suggestion || interestMutation.isPending}
                                >
                                    <LinearGradient
                                        colors={theme.gradients.primary}
                                        style={StyleSheet.absoluteFill}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 1 }}
                                    />
                                    {interestMutation.isPending ? (
                                        <ActivityIndicator color="#fff" />
                                    ) : (
                                        <Feather
                                            name="send"
                                            size={28}
                                            color="#fff"
                                        />
                                    )}
                                </Pressable>
                            </View>
                        </>
                    ) : (
                        <View style={styles.stateCardLarge}>
                            <Feather
                                name={stateCard.icon}
                                size={24}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.stateTitle}>
                                {stateCard.title}
                            </Text>
                            <Text style={styles.stateText}>
                                {stateCard.text}
                            </Text>
                            <Pressable
                                style={styles.retryBtn}
                                onPress={handleStateAction}
                            >
                                <Text style={styles.retryText}>
                                    {stateCard.actionLabel}
                                </Text>
                            </Pressable>
                            {discoveryContext?.state === 'empty' &&
                            !selectedType &&
                            !hasSearchQuery ? (
                                <Pressable
                                    style={styles.secondaryStateBtn}
                                    onPress={openCreateRequest}
                                >
                                    <Text
                                        style={styles.secondaryStateBtnText}
                                    >
                                        {t('Post your own request')}
                                    </Text>
                                </Pressable>
                            ) : null}
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.colors.background },

    header: { paddingHorizontal: 16, paddingBottom: 12 },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    greet: { color: theme.colors.text, fontSize: 28, fontWeight: '900' },
    sub: { color: theme.colors.textMuted, marginTop: 6, maxWidth: 260, lineHeight: 20 },
    avatarWrap: { width: 44, height: 44 },
    avatarRing: { ...StyleSheet.absoluteFillObject, borderRadius: 22 },
    avatar: {
        flex: 1,
        borderRadius: 22,
        backgroundColor: theme.colors.surface,
        borderWidth: 2,
        borderColor: theme.colors.border,
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 12,
    },
    premiumPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: theme.colors.primarySoft,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
    },
    premiumText: { color: theme.colors.primary, fontWeight: '800', fontSize: 12 },
    settingsBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },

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
        ...softShadow,
    },
    searchInput: {
        color: theme.colors.text,
        flex: 1,
        paddingVertical: Platform.select({ ios: 8, android: 6 }),
    },
    filterBtn: {
        width: 32,
        height: 32,
        borderRadius: 10,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    profilePreferenceCard: {
        marginTop: 10,
        marginBottom: 6,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 18,
        backgroundColor: theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    profilePreferenceLabel: {
        color: theme.colors.textSoft,
        fontSize: 11,
        fontWeight: '800',
        textTransform: 'uppercase',
        letterSpacing: 0.6,
        marginBottom: 4,
    },
    profilePreferenceBody: {
        color: theme.colors.text,
        fontWeight: '700',
        lineHeight: 19,
    },
    chip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
    },
    chipText: { color: theme.colors.textMuted, fontWeight: '700', fontSize: 12 },
    deckHeader: {
        marginTop: 10,
        marginBottom: 12,
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 12,
    },
    deckLabel: {
        color: theme.colors.textSoft,
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 0.7,
        textTransform: 'uppercase',
    },
    deckTitle: {
        color: theme.colors.text,
        fontSize: 24,
        fontWeight: '900',
        marginTop: 4,
    },
    deckMeta: {
        color: theme.colors.primary,
        fontWeight: '800',
        fontSize: 13,
    },
    browseModeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    browseModePill: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    browseModePillActive: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.primary,
    },
    browseModeText: {
        color: theme.colors.textMuted,
        fontSize: 12,
        fontWeight: '800',
    },
    browseModeTextActive: {
        color: theme.colors.primary,
    },
    discoveryTools: {
        marginBottom: 12,
    },
    discoveryToolsRow: {
        gap: 8,
        paddingBottom: 2,
    },
    discoveryToolPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 999,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...softShadow,
    },
    discoveryToolPillActive: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.primary,
    },
    discoveryToolText: {
        color: theme.colors.textMuted,
        fontSize: 12,
        fontWeight: '800',
    },
    discoveryToolTextActive: {
        color: theme.colors.primary,
    },
    deckArea: {
        height: 560,
        marginBottom: 8,
        justifyContent: 'flex-start',
    },
    listArea: {
        gap: 12,
        marginBottom: 8,
    },
    listSummary: {
        backgroundColor: theme.colors.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
        ...softShadow,
    },
    listSummaryTitle: {
        color: theme.colors.text,
        fontSize: 16,
        fontWeight: '900',
    },
    listSummaryBody: {
        color: theme.colors.textMuted,
        lineHeight: 20,
        marginTop: 8,
    },
    listCardShell: {
        borderRadius: 24,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        ...softShadow,
    },
    listCard: {
        padding: 18,
    },
    listCardTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    listIdentityRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginTop: 14,
    },
    listIdentityCopy: {
        flex: 1,
    },
    listIdentityName: {
        color: theme.colors.text,
        fontSize: 17,
        fontWeight: '900',
    },
    listIdentityMeta: {
        color: theme.colors.textMuted,
        fontWeight: '700',
        marginTop: 4,
    },
    listTrustBadge: {
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: theme.colors.primarySoft,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
    },
    listTrustBadgeText: {
        color: theme.colors.primary,
        fontSize: 12,
        fontWeight: '900',
    },
    listActivityType: {
        color: theme.colors.primary,
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
    },
    listDistancePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: theme.colors.primarySoft,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
    },
    listDistanceText: {
        color: theme.colors.primary,
        fontSize: 12,
        fontWeight: '800',
    },
    listTitle: {
        color: theme.colors.text,
        fontSize: 22,
        fontWeight: '900',
        lineHeight: 26,
        marginTop: 10,
    },
    listTrustLine: {
        color: theme.colors.textSoft,
        fontWeight: '700',
        marginTop: 8,
        lineHeight: 18,
    },
    listMeta: {
        color: theme.colors.textMuted,
        fontWeight: '700',
        marginTop: 6,
        lineHeight: 20,
    },
    listLocation: {
        color: theme.colors.textSoft,
        marginTop: 6,
    },
    listSignalRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 12,
    },
    listSignalPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.75)',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    listSignalText: {
        color: theme.colors.textMuted,
        fontSize: 12,
        fontWeight: '800',
    },
    listBody: {
        color: theme.colors.text,
        lineHeight: 21,
        marginTop: 12,
    },
    listActionRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 16,
    },
    listSecondaryBtn: {
        flex: 1,
        minHeight: 48,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
    },
    listSecondaryBtnText: {
        color: theme.colors.text,
        fontWeight: '800',
    },
    listPrimaryBtn: {
        flex: 1.2,
        minHeight: 48,
        borderRadius: 16,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
    },
    listPrimaryBtnText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
    previewCard: {
        position: 'absolute',
        left: 18,
        right: 18,
        top: 20,
        bottom: 96,
        borderRadius: 26,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    previewCardFill: {
        flex: 1,
        justifyContent: 'flex-end',
        padding: 18,
    },
    previewEyebrow: {
        color: theme.colors.textSoft,
        fontSize: 11,
        fontWeight: '800',
        textTransform: 'uppercase',
        letterSpacing: 0.7,
    },
    previewName: {
        color: theme.colors.text,
        fontSize: 18,
        fontWeight: '800',
        marginTop: 8,
    },
    previewSession: {
        color: theme.colors.textMuted,
        marginTop: 4,
        lineHeight: 18,
    },

    cardContainer: {
        flex: 1,
        borderRadius: 28,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        backgroundColor: theme.colors.surface,
        ...softShadow,
    },
    card: { flex: 1, padding: 20, justifyContent: 'space-between' },
    swipeBadge: {
        position: 'absolute',
        top: 22,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 2,
        zIndex: 5,
    },
    passBadge: {
        left: 16,
        borderColor: '#F2A7B2',
        backgroundColor: theme.colors.dangerSoft,
    },
    pickBadge: {
        right: 16,
        borderColor: theme.colors.borderStrong,
        backgroundColor: theme.colors.primarySoft,
    },
    swipeBadgeText: {
        color: theme.colors.text,
        fontWeight: '900',
        letterSpacing: 1,
    },
    cardTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    deckIdentityRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        flex: 1,
        paddingRight: 12,
    },
    identityBlock: {
        flex: 1,
    },
    name: { fontSize: 30, fontWeight: '900', color: theme.colors.text },
    ageLine: {
        color: theme.colors.textMuted,
        fontSize: 13,
        fontWeight: '700',
        marginTop: 6,
    },
    deckTrustBadge: {
        alignSelf: 'flex-start',
        marginTop: 8,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: theme.colors.primarySoft,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
    },
    deckTrustBadgeText: {
        color: theme.colors.primary,
        fontSize: 12,
        fontWeight: '900',
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
    distance: { color: theme.colors.textMuted, fontSize: 13 },
    distancePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: theme.colors.primarySoft,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
    },
    distancePillText: {
        color: theme.colors.primary,
        fontWeight: '800',
        fontSize: 12,
    },
    levelPill: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: theme.colors.primarySoft,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
    },
    levelText: { fontSize: 11, letterSpacing: 1, color: theme.colors.primary, fontWeight: '900' },
    cardMiddle: {
        marginTop: 18,
    },
    activityEyebrow: {
        color: theme.colors.primary,
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
    },
    sessionTitle: {
        color: theme.colors.text,
        fontSize: 26,
        fontWeight: '900',
        lineHeight: 30,
        marginTop: 8,
    },
    sessionMeta: {
        color: theme.colors.textMuted,
        marginTop: 8,
        fontWeight: '700',
        lineHeight: 20,
    },
    locationLine: {
        color: theme.colors.textSoft,
        marginTop: 6,
        fontSize: 13,
    },
    deckSignalRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 12,
    },
    deckSignalPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.78)',
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    deckSignalText: {
        color: theme.colors.textMuted,
        fontSize: 12,
        fontWeight: '800',
    },
    cardBottom: { gap: 10, marginTop: 18 },
    infoBox: {
        backgroundColor: 'rgba(255,255,255,0.78)',
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        borderRadius: 20,
        padding: 14,
    },
    summaryCard: {
        backgroundColor: 'rgba(255,255,255,0.78)',
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        borderRadius: 20,
        padding: 14,
    },
    rangeNotice: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        borderRadius: 12,
        backgroundColor: theme.colors.primarySoft,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        paddingHorizontal: 10,
        paddingVertical: 8,
        marginBottom: 10,
    },
    rangeNoticeText: {
        flex: 1,
        color: theme.colors.textMuted,
        fontSize: 12,
        lineHeight: 17,
    },
    activityLabel: {
        color: theme.colors.primary,
        fontWeight: '900',
        letterSpacing: 1,
        marginBottom: 6,
        fontSize: 12,
        textTransform: 'uppercase',
    },
    bio: { color: theme.colors.text, fontSize: 17, lineHeight: 22, fontWeight: '800' },
    summaryLabel: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 13,
        marginBottom: 8,
    },
    summaryBody: {
        color: theme.colors.textMuted,
        lineHeight: 20,
    },
    metaLine: {
        color: theme.colors.textMuted,
        fontSize: 12,
        marginTop: 6,
        fontWeight: '700',
    },
    notes: {
        color: theme.colors.textMuted,
        fontSize: 13,
        lineHeight: 18,
        marginTop: 8,
    },
    cardFooter: {
        marginTop: 18,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    footerHint: {
        color: theme.colors.textSoft,
        fontSize: 12,
        fontWeight: '700',
        flex: 1,
        lineHeight: 18,
    },
    detailPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 999,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
    },
    detailPillText: {
        color: theme.colors.primary,
        fontWeight: '800',
        fontSize: 12,
    },
    hint: { color: theme.colors.textSoft, fontSize: 12, fontWeight: '700' },
    stateCard: {
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(13,21,38,0.94)'
                : 'rgba(255,255,255,0.82)',
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        borderRadius: 20,
        padding: 16,
        alignItems: 'flex-start',
        gap: 8,
    },
    stateCardLarge: {
        flex: 1,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(13,21,38,0.98)'
                : 'rgba(255,255,255,0.9)',
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        borderRadius: 24,
        padding: 24,
        alignItems: 'flex-start',
        justifyContent: 'center',
        gap: 10,
        ...softShadow,
    },
    stateTitle: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 16,
    },
    stateText: {
        color: theme.colors.textMuted,
        fontSize: 13,
        lineHeight: 18,
    },
    retryBtn: {
        marginTop: 4,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
    },
    retryText: {
        color: theme.colors.white,
        fontWeight: '800',
        fontSize: 12,
        letterSpacing: 0.5,
    },
    secondaryStateBtn: {
        marginTop: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    secondaryStateBtnText: {
        color: theme.colors.text,
        fontWeight: '800',
        fontSize: 12,
    },

    quickActions: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 14,
        marginTop: 12,
    },
    btnNo: {
        width: 58,
        height: 58,
        borderRadius: 29,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...softShadow,
    },
    btnDisabled: {
        opacity: 0.55,
    },
    btnYes: {
        width: 76,
        height: 76,
        borderRadius: 38,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        ...softShadow,
    },
    btnDetails: {
        width: 62,
        height: 62,
        borderRadius: 31,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        ...softShadow,
    },

    micOrbWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
    micOrb: {
        width: 78,
        height: 78,
        borderRadius: 39,
        alignItems: 'center',
        justifyContent: 'center',
    },
    micGlow: {
        position: 'absolute',
        width: 120,
        height: 120,
        borderRadius: 60,
        zIndex: -1,
        opacity: 0.6,
    },
    micHint: { marginTop: 10, color: theme.colors.textSoft, fontSize: 12, fontWeight: '700' },
});
