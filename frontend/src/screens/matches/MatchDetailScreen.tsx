import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    SafeAreaView,
    View,
    Text,
    StyleSheet,
    Pressable,
    ScrollView,
    Alert,
    TextInput,
    ActivityIndicator,
    Platform,
    LayoutChangeEvent,
} from 'react-native';
import DateTimePicker, {
    DateTimePickerAndroid,
    type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import FlashBanner from '../../components/common/FlashBanner';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import {
    translateText,
    useI18n,
} from '../../i18n/LanguageProvider';
import {
    cancelActivity,
    updateActivityPlan,
    updateActivityOutcome,
    type ActivitySummary,
    type SessionOutcome,
} from '../../api/activityApi';
import type { PendingReview } from '../../api/reviewApi';
import {
    blockUser,
    getSafetyStatus,
    unblockUser,
} from '../../api/safetyApi';
import type { MatchesStackParamList } from '../../navigation/MatchesNavigator';
import {
    formatActivityDateTime,
    formatActivityScheduleLabel,
    formatConfirmedPlanSummary,
    formatPickerDate,
    formatPickerTime,
} from '../../utils/activityTime';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import {
    formatOutcomeLabel,
    formatOutcomeStatusLabel,
    formatOutcomeSummary,
} from '../../utils/sessionOutcome';
import { formatTrustMeta, formatTrustRating } from '../../utils/trust';
import { buildPartnerProfileParamsFromActivity } from '../../utils/partnerProfile';
import { formatPublicName } from '../../utils/displayName';

type Props = NativeStackScreenProps<MatchesStackParamList, 'MatchDetail'>;
type PickerMode = 'date' | 'time' | null;

function formatType(value: string) {
    return value
        .toLowerCase()
        .split('_')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

function getPartnerHeading(role: 'Created' | 'Joined') {
    return role === 'Created'
        ? translateText('Selected Partner')
        : translateText('Session Host');
}

function getPlanStatus(activity: ActivitySummary) {
    if (!activity.acceptedByUserId) {
        return translateText('Match first');
    }

    return activity.confirmedStartsAt
        ? translateText('Confirmed')
        : translateText('Needs confirmation');
}

function buildConfirmedStartsAtIso(value: Date) {
    if (Number.isNaN(value.getTime())) {
        throw new Error(
            translateText('Enter a valid date and time for the meetup.'),
        );
    }
    if (value.getTime() <= Date.now()) {
        throw new Error(translateText('Choose a future time for the meetup.'));
    }

    return value.toISOString();
}

function buildPlanDraft(activity: ActivitySummary) {
    const source = activity.confirmedStartsAt || activity.startsAt;

    return {
        confirmedAt: new Date(source),
        meetingPoint: activity.meetingPoint || '',
        meetingNotes: activity.meetingNotes || '',
    };
}

function formatPlanSummary(activity: ActivitySummary) {
    if (!activity.confirmedStartsAt) {
        return translateText(
            'Choose the final meetup time and place so both people know the exact plan.',
        );
    }

    return (
        formatConfirmedPlanSummary(
            activity.confirmedStartsAt,
            activity.meetingPoint,
        ) || ''
    );
}

function mergeDatePart(current: Date, selected: Date) {
    const next = new Date(current);
    next.setFullYear(
        selected.getFullYear(),
        selected.getMonth(),
        selected.getDate(),
    );
    return next;
}

function mergeTimePart(current: Date, selected: Date) {
    const next = new Date(current);
    next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    return next;
}

export default function MatchDetailScreen({ navigation, route }: Props) {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { role, flashMessage, focusPlanEditor, focusOutcomeEditor } = route.params;
    const insets = useSafeAreaInsets();
    const queryClient = useQueryClient();
    const { t } = useI18n();
    const scrollRef = useRef<ScrollView | null>(null);
    const planCardOffsetRef = useRef(0);
    const [activity, setActivity] = useState(route.params.activity);
    const [isEditingPlan, setIsEditingPlan] = useState(
        !!focusPlanEditor && !!route.params.activity.acceptedByUserId,
    );
    const [isEditingOutcome, setIsEditingOutcome] = useState(
        !!focusOutcomeEditor && !!route.params.activity.sessionOutcome?.isPast,
    );
    const initialDraft = buildPlanDraft(route.params.activity);
    const [confirmedAt, setConfirmedAt] = useState(initialDraft.confirmedAt);
    const [meetingPoint, setMeetingPoint] = useState(initialDraft.meetingPoint);
    const [meetingNotes, setMeetingNotes] = useState(initialDraft.meetingNotes);
    const [selectedOutcome, setSelectedOutcome] = useState<SessionOutcome>(
        route.params.activity.sessionOutcome?.myOutcome || 'COMPLETED',
    );
    const [activePickerMode, setActivePickerMode] = useState<PickerMode>(null);
    const [banner, setBanner] = useState<{
        title: string;
        message: string;
        tone: 'info' | 'success';
    } | null>(
        flashMessage
            ? {
                  title: focusPlanEditor
                      ? t('Partner Selected')
                      : t('Saved'),
                  message: flashMessage,
                  tone: 'success',
              }
            : null,
    );

    const hasPartner = !!activity.acceptedByUserId;
    const partnerId = activity.partner?.id;
    const partnerFirstName = activity.partner
        ? formatPublicName(activity.partner)
        : t('your partner');
    const { data: safetyStatus } = useQuery({
        queryKey: ['safetyStatus', partnerId],
        enabled: !!partnerId,
        queryFn: () => getSafetyStatus(partnerId!),
    });
    const isSafetyBlocked =
        !!safetyStatus?.blockedByMe || !!safetyStatus?.blockedMe;
    const canBrowseCandidates = role === 'Created' && !hasPartner;
    const interestCount = activity.interestCount || 0;
    const hasInterestedQueue = interestCount > 0;
    const canEditCreatedPost = role === 'Created' && !hasPartner;
    const canCancelCreatedPost = role === 'Created';
    const canOpenChat = (role === 'Joined' || hasPartner) && !isSafetyBlocked;
    const canEditOutcome = !!activity.partner && !!activity.sessionOutcome?.isPast;
    const canReviewPartner = !!activity.sessionOutcome?.canReview && !!activity.partner;
    const showCreatorMomentumCard = role === 'Created' && hasPartner;
    const planConfirmed = !!activity.confirmedStartsAt;
    const primaryLabel = canBrowseCandidates
        ? hasInterestedQueue
            ? t('Review Interested')
            : t('Waiting For Interest')
        : isSafetyBlocked
            ? t('Chat Disabled')
        : canOpenChat
            ? t('Open Chat')
            : t('Waiting For Match');

    const guideSteps = [
        {
            label: t('Partner selected'),
            state: 'done' as const,
        },
        {
            label: t('Confirm session'),
            state: planConfirmed ? ('done' as const) : ('active' as const),
        },
        {
            label: t('Keep it moving in chat'),
            state:
                planConfirmed && canOpenChat
                    ? ('active' as const)
                    : ('upcoming' as const),
        },
    ];

    const syncPlanDraft = (nextActivity: ActivitySummary) => {
        const nextDraft = buildPlanDraft(nextActivity);
        setConfirmedAt(nextDraft.confirmedAt);
        setMeetingPoint(nextDraft.meetingPoint);
        setMeetingNotes(nextDraft.meetingNotes);
        setActivePickerMode(null);
        setSelectedOutcome(nextActivity.sessionOutcome?.myOutcome || 'COMPLETED');
    };

    useEffect(() => {
        if (!isEditingPlan) {
            return;
        }

        const timer = setTimeout(() => {
            scrollRef.current?.scrollTo({
                y: Math.max(planCardOffsetRef.current - 18, 0),
                animated: true,
            });
        }, 120);

        return () => clearTimeout(timer);
    }, [isEditingPlan]);

    const cancelMutation = useMutation({
        mutationFn: () => cancelActivity(activity.id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['upcomingActivities'] });
            queryClient.invalidateQueries({ queryKey: ['matchSuggestions'] });
            queryClient.invalidateQueries({
                queryKey: ['activityCandidates', activity.id],
            });
            navigation.popToTop();
        },
        onError: (error: Error) => {
            Alert.alert(
                t('Could not cancel session'),
                error.message || t('Please try again in a moment.'),
            );
        },
    });

    const planMutation = useMutation({
        mutationFn: () =>
            updateActivityPlan(activity.id, {
                confirmedStartsAt: buildConfirmedStartsAtIso(confirmedAt),
                ...(meetingPoint.trim()
                    ? { meetingPoint: meetingPoint.trim() }
                    : {}),
                ...(meetingNotes.trim()
                    ? { meetingNotes: meetingNotes.trim() }
                    : {}),
            }),
        onSuccess: (updated) => {
            const wasConfirmed = !!activity.confirmedStartsAt;
            setActivity((current) => ({ ...current, ...updated }));
            syncPlanDraft(updated);
            setIsEditingPlan(false);
            setBanner({
                title: wasConfirmed ? t('Plan Updated') : t('Step 3 Complete'),
                message: wasConfirmed
                    ? t(
                          'Your meetup details are updated. Both people now see the latest plan.',
                      )
                    : t(
                          'Your session plan is locked in. Use chat for any last-minute coordination.',
                      ),
                tone: 'success',
            });
            queryClient.invalidateQueries({ queryKey: ['upcomingActivities'] });
            queryClient.invalidateQueries({ queryKey: ['pastActivities'] });
        },
        onError: (error: Error) => {
            Alert.alert(
                t('Could not save session plan'),
                error.message || t('Please try again in a moment.'),
            );
        },
    });

    const outcomeMutation = useMutation({
        mutationFn: () =>
            updateActivityOutcome(activity.id, {
                outcome: selectedOutcome,
            }),
        onSuccess: (updated) => {
            setActivity((current) => ({ ...current, ...updated }));
            syncPlanDraft(updated);
            setIsEditingOutcome(false);
            setBanner({
                title:
                    updated.sessionOutcome?.status === 'COMPLETED'
                        ? t('Session Confirmed')
                        : t('Outcome Saved'),
                message:
                    updated.sessionOutcome?.canReview
                        ? t(
                              'Both people marked the session completed. You can review your partner now.',
                          )
                        : t(
                              'Your session outcome is saved and synced with the other person.',
                          ),
                tone: 'success',
            });
            queryClient.invalidateQueries({ queryKey: ['upcomingActivities'] });
            queryClient.invalidateQueries({ queryKey: ['pastActivities'] });
            queryClient.invalidateQueries({ queryKey: ['pendingReviews'] });
            queryClient.invalidateQueries({ queryKey: ['myReviewSummary'] });
        },
        onError: (error: Error) => {
            Alert.alert(
                t('Could not save session outcome'),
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
            queryClient.invalidateQueries({
                queryKey: ['safetyStatus', partnerId],
            });
            queryClient.invalidateQueries({ queryKey: ['matchSuggestions'] });
            queryClient.invalidateQueries({ queryKey: ['upcomingActivities'] });
            queryClient.invalidateQueries({ queryKey: ['pastActivities'] });
            queryClient.invalidateQueries({
                queryKey: ['activityCandidates', activity.id],
            });
            queryClient.invalidateQueries({ queryKey: ['messages', activity.id] });

            if (!safetyStatus?.blockedByMe) {
                setBanner({
                    title: t('User Blocked'),
                    message: t(
                        'They will no longer appear in discovery, candidate queues, or chat.',
                    ),
                    tone: 'info',
                });
            }
        },
        onError: (error: Error) => {
            Alert.alert(
                t('Could not update block'),
                error.message || t('Please try again in a moment.'),
            );
        },
    });

    const handlePickerValue = (
        mode: Exclude<PickerMode, null>,
        event: DateTimePickerEvent,
        selectedDate?: Date,
    ) => {
        if (event.type === 'dismissed' || !selectedDate) {
            return;
        }

        setConfirmedAt((current) =>
            mode === 'date'
                ? mergeDatePart(current, selectedDate)
                : mergeTimePart(current, selectedDate),
        );
    };

    const openNativePicker = (mode: Exclude<PickerMode, null>) => {
        if (Platform.OS === 'android') {
            DateTimePickerAndroid.open({
                value: confirmedAt,
                mode,
                is24Hour: true,
                onChange: (event, selectedDate) =>
                    handlePickerValue(mode, event, selectedDate),
            });
            return;
        }

        setActivePickerMode((current) => (current === mode ? null : mode));
    };

    const confirmCancel = () => {
        Alert.alert(
            hasPartner
                ? t('Cancel this matched session?')
                : t('Cancel this post?'),
            hasPartner
                ? t(
                      'This will cancel the session for both people and remove it from upcoming activities.',
                  )
                : t(
                      'This will remove your open partner request from the active list.',
                  ),
            [
                { text: t('Keep it'), style: 'cancel' },
                {
                    text: hasPartner ? t('Cancel Session') : t('Cancel Post'),
                    style: 'destructive',
                    onPress: () => cancelMutation.mutate(),
                },
            ],
        );
    };

    const openPlanEditor = () => {
        syncPlanDraft(activity);
        setIsEditingPlan(true);
    };

    const closePlanEditor = () => {
        syncPlanDraft(activity);
        setIsEditingPlan(false);
    };

    const closeOutcomeEditor = () => {
        setSelectedOutcome(activity.sessionOutcome?.myOutcome || 'COMPLETED');
        setIsEditingOutcome(false);
    };

    const submitPlan = () => {
        try {
            buildConfirmedStartsAtIso(confirmedAt);
            planMutation.mutate();
        } catch (error) {
            Alert.alert(
                t('Check your plan details'),
                error instanceof Error
                    ? error.message
                    : t('Please review the plan form and try again.'),
            );
        }
    };

    const submitOutcome = () => {
        outcomeMutation.mutate();
    };

    const openOutcomeEditor = () => {
        setSelectedOutcome(activity.sessionOutcome?.myOutcome || 'COMPLETED');
        setIsEditingOutcome(true);
    };

    const openReview = () => {
        if (!activity.partner) {
            return;
        }

        const pendingReview: PendingReview = {
            activityId: activity.id,
            title: activity.title,
            startsAt: activity.startsAt,
            confirmedStartsAt: activity.confirmedStartsAt,
            type: activity.type,
            durationMin: activity.durationMin,
            intensity: activity.intensity,
            partner: activity.partner,
        };

        navigation.navigate('ReviewSession', { pendingReview });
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
                      'This hides them from discovery and stops new interaction flows, including chat.',
                  ),
            [
                {
                    text: t('Cancel'),
                    style: 'cancel',
                },
                {
                    text: safetyStatus?.blockedByMe ? t('Unblock') : t('Block'),
                    style: safetyStatus?.blockedByMe ? 'default' : 'destructive',
                    onPress: () => blockMutation.mutate(),
                },
            ],
        );
    };

    const handlePlanCardLayout = (event: LayoutChangeEvent) => {
        planCardOffsetRef.current = event.nativeEvent.layout.y;
    };

    const openPartnerProfile = () => {
        const params = buildPartnerProfileParamsFromActivity(activity);
        if (!params) {
            return;
        }

        navigation.navigate('PartnerProfile', params);
    };

    return (
        <SafeAreaView style={styles.safe}>
            <AmbientScreenBackground variant="detail" />
            <ScrollView
                ref={scrollRef}
                contentContainerStyle={{
                    padding: 16,
                    paddingTop: (insets.top || 8) + 6,
                    paddingBottom: 32,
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
                    <Text style={styles.topLabel}>{t('Session Detail')}</Text>
                    <View style={styles.iconSpacer} />
                </View>

                {banner ? (
                    <FlashBanner
                        title={banner.title}
                        message={banner.message}
                        tone={banner.tone}
                        onDismiss={() => setBanner(null)}
                    />
                ) : null}

                <LinearGradient
                    colors={theme.gradients.hero}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.hero}
                >
                    <Text style={styles.rolePill}>{t(role)}</Text>
                    <Text style={styles.title}>{activity.title}</Text>
                    <Text style={styles.meta}>
                        {t(formatType(activity.type))} •{' '}
                        {formatActivityScheduleLabel(
                            activity.startsAt,
                            activity.isFlexibleSchedule,
                        )}
                    </Text>
                    <Text style={styles.meta}>
                        {activity.durationMin} min
                        {activity.intensity ? ` • ${activity.intensity}` : ''}
                    </Text>
                </LinearGradient>

                {showCreatorMomentumCard ? (
                    <View style={styles.momentumCard}>
                        <View style={styles.momentumTopRow}>
                            <View style={styles.momentumBadge}>
                                <Text style={styles.momentumBadgeText}>
                                    {planConfirmed
                                        ? t('Step 2 Done')
                                        : t('Step 2 Ready')}
                                </Text>
                            </View>
                            <Text style={styles.momentumHint}>
                                {planConfirmed ? t('Next up') : t('Right now')}
                            </Text>
                        </View>
                        <Text style={styles.momentumTitle}>
                            {planConfirmed
                                ? t('You and {name} are matched', {
                                      name: partnerFirstName,
                                  })
                                : t('{name} is selected', {
                                      name: partnerFirstName,
                                  })}
                        </Text>
                        <Text style={styles.momentumBody}>
                            {planConfirmed
                                ? t(
                                      'Your meetup details are locked in. Use chat to confirm the little things and keep the momentum going.',
                                  )
                                : t(
                                      'Nice call. Now lock in the exact time and meeting point so you and {name} see the same plan.',
                                      { name: partnerFirstName },
                                  )}
                        </Text>
                        <View style={styles.stepRow}>
                            {guideSteps.map((step) => (
                                <View
                                    key={step.label}
                                    style={[
                                        styles.stepPill,
                                        step.state === 'done'
                                            ? styles.stepPillDone
                                            : step.state === 'active'
                                                ? styles.stepPillActive
                                                : styles.stepPillUpcoming,
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.stepPillText,
                                            step.state === 'done'
                                                ? styles.stepPillTextDone
                                                : step.state === 'active'
                                                    ? styles.stepPillTextActive
                                                    : styles.stepPillTextUpcoming,
                                        ]}
                                    >
                                        {step.label}
                                    </Text>
                                </View>
                            ))}
                        </View>
                        <Pressable
                            style={styles.momentumActionBtn}
                            onPress={() => {
                                if (planConfirmed && canOpenChat) {
                                    navigation.navigate('MatchChat', {
                                        activityId: activity.id,
                                        title: activity.title,
                                    });
                                    return;
                                }

                                openPlanEditor();
                            }}
                        >
                            <Text style={styles.momentumActionBtnText}>
                                {planConfirmed && canOpenChat
                                    ? t('Open Chat')
                                    : t('Confirm Meetup Details')}
                            </Text>
                        </Pressable>
                    </View>
                ) : null}

                <View
                    onLayout={handlePlanCardLayout}
                    style={[
                        styles.card,
                        !hasPartner
                            ? styles.planCardLocked
                            : activity.confirmedStartsAt
                                ? styles.planCardConfirmed
                                : styles.planCardPending,
                    ]}
                >
                    <View style={styles.planHeaderRow}>
                        <Text style={styles.sectionTitle}>Session Plan</Text>
                        <View
                            style={[
                                styles.planPill,
                                !hasPartner
                                    ? styles.planPillLocked
                                    : activity.confirmedStartsAt
                                        ? styles.planPillConfirmed
                                        : styles.planPillPending,
                            ]}
                        >
                            <Text style={styles.planPillText}>
                                {getPlanStatus(activity)}
                            </Text>
                        </View>
                    </View>

                    {!hasPartner ? (
                        <Text style={styles.sectionText}>
                            {t(
                                'Choose a partner first. Once matched, both people can confirm the exact time and meeting point here.',
                            )}
                        </Text>
                    ) : isEditingPlan ? (
                        <>
                            <Text style={styles.sectionText}>
                                {t(
                                    'Lock in the exact meetup details for both people.',
                                )}
                            </Text>
                            <View style={styles.planRow}>
                                <View style={styles.planFieldHalf}>
                                    <Text style={styles.fieldLabel}>
                                        {t('Date')}
                                    </Text>
                                    <Pressable
                                        style={styles.pickerButton}
                                        onPress={() => openNativePicker('date')}
                                    >
                                        <Text style={styles.pickerButtonText}>
                                            {formatPickerDate(confirmedAt)}
                                        </Text>
                                        <Feather
                                            name="calendar"
                                            size={16}
                                            color={theme.colors.primary}
                                        />
                                    </Pressable>
                                </View>
                                <View style={styles.planFieldHalf}>
                                    <Text style={styles.fieldLabel}>
                                        {t('Time')}
                                    </Text>
                                    <Pressable
                                        style={styles.pickerButton}
                                        onPress={() => openNativePicker('time')}
                                    >
                                        <Text style={styles.pickerButtonText}>
                                            {formatPickerTime(confirmedAt)}
                                        </Text>
                                        <Feather
                                            name="clock"
                                            size={16}
                                            color={theme.colors.primary}
                                        />
                                    </Pressable>
                                </View>
                            </View>

                            {Platform.OS === 'ios' && activePickerMode ? (
                                <View style={styles.iosPickerWrap}>
                                    <DateTimePicker
                                        value={confirmedAt}
                                        mode={activePickerMode}
                                        display={
                                            activePickerMode === 'date'
                                                ? 'inline'
                                                : 'spinner'
                                        }
                                        is24Hour
                                        onChange={(event, selectedDate) =>
                                            handlePickerValue(
                                                activePickerMode,
                                                event,
                                                selectedDate,
                                            )
                                        }
                                    />
                                    <Pressable
                                        style={styles.iosPickerDoneBtn}
                                        onPress={() => setActivePickerMode(null)}
                                    >
                                        <Text style={styles.iosPickerDoneText}>
                                            {t('Done')}
                                        </Text>
                                    </Pressable>
                                </View>
                            ) : null}

                            <View style={styles.planField}>
                                <Text style={styles.fieldLabel}>
                                    {t('Meeting point')}
                                </Text>
                                <TextInput
                                    value={meetingPoint}
                                    onChangeText={setMeetingPoint}
                                    placeholder={t(
                                        'Gym lobby, park entrance, studio front desk...',
                                    )}
                                    placeholderTextColor="#64748b"
                                    style={styles.input}
                                />
                            </View>

                            <View style={styles.planField}>
                                <Text style={styles.fieldLabel}>
                                    {t('Meetup notes')}
                                </Text>
                                <TextInput
                                    value={meetingNotes}
                                    onChangeText={setMeetingNotes}
                                    placeholder={t(
                                        'What to bring, how to spot you, warmup plan...',
                                    )}
                                    placeholderTextColor="#64748b"
                                    style={[styles.input, styles.textArea]}
                                    multiline
                                    textAlignVertical="top"
                                />
                            </View>

                            <View style={styles.planActionRow}>
                                <Pressable
                                    style={[
                                        styles.planActionBtn,
                                        styles.planCancelBtn,
                                    ]}
                                    disabled={planMutation.isPending}
                                    onPress={closePlanEditor}
                                >
                                    <Text style={styles.planCancelBtnText}>
                                        {t('Cancel')}
                                    </Text>
                                </Pressable>
                                <Pressable
                                    style={[
                                        styles.planActionBtn,
                                        styles.planSaveBtn,
                                        planMutation.isPending &&
                                            styles.planActionBtnDisabled,
                                    ]}
                                    disabled={planMutation.isPending}
                                    onPress={submitPlan}
                                >
                                    {planMutation.isPending ? (
                                        <ActivityIndicator color={theme.colors.white} />
                                    ) : (
                                        <Text style={styles.planSaveBtnText}>
                                            {t('Save Details')}
                                        </Text>
                                    )}
                                </Pressable>
                            </View>
                        </>
                    ) : (
                        <>
                            <Text style={styles.planSummary}>
                                {formatPlanSummary(activity)}
                            </Text>
                            {!activity.confirmedStartsAt && hasPartner ? (
                                <View style={styles.planPromptBox}>
                                    <Feather
                                        name="map-pin"
                                        size={16}
                                        color={theme.colors.primary}
                                    />
                                    <Text style={styles.planPromptText}>
                                        {t(
                                            'Finalize the time and place next so this match turns into a real workout.',
                                        )}
                                    </Text>
                                </View>
                            ) : null}
                            {activity.meetingNotes ? (
                                <Text style={styles.planNotes}>
                                    {activity.meetingNotes}
                                </Text>
                            ) : null}
                            <Pressable
                                style={styles.inlinePlanBtn}
                                onPress={openPlanEditor}
                            >
                                <Text style={styles.inlinePlanBtnText}>
                                    {activity.confirmedStartsAt
                                        ? t('Edit Details')
                                        : t('Confirm Details')}
                                </Text>
                            </Pressable>
                        </>
                    )}
                </View>

                {canEditOutcome ? (
                    <View style={styles.card}>
                        <View style={styles.planHeaderRow}>
                            <Text style={styles.sectionTitle}>
                                {t('Session Outcome')}
                            </Text>
                            <View
                                style={[
                                    styles.planPill,
                                    activity.sessionOutcome?.status ===
                                    'COMPLETED'
                                        ? styles.planPillConfirmed
                                        : activity.sessionOutcome?.needsMyResponse
                                            ? styles.planPillPending
                                            : styles.planPillLocked,
                                ]}
                            >
                                <Text style={styles.planPillText}>
                                    {formatOutcomeStatusLabel(
                                        activity.sessionOutcome,
                                    )}
                                </Text>
                            </View>
                        </View>

                        {isEditingOutcome ? (
                            <>
                                <Text style={styles.sectionText}>
                                    {t(
                                        'Tell the app what actually happened so trust and reviews stay grounded in real life.',
                                    )}
                                </Text>
                                <View style={styles.outcomeChoiceRow}>
                                    {(
                                        [
                                            'COMPLETED',
                                            'CANCELED',
                                            'NO_SHOW',
                                        ] as SessionOutcome[]
                                    ).map((value) => (
                                        <Pressable
                                            key={value}
                                            style={[
                                                styles.outcomeChoice,
                                                selectedOutcome === value &&
                                                    styles.outcomeChoiceActive,
                                            ]}
                                            onPress={() =>
                                                setSelectedOutcome(value)
                                            }
                                        >
                                            <Text
                                                style={[
                                                    styles.outcomeChoiceText,
                                                    selectedOutcome === value &&
                                                        styles.outcomeChoiceTextActive,
                                                ]}
                                            >
                                                {formatOutcomeLabel(value)}
                                            </Text>
                                        </Pressable>
                                    ))}
                                </View>
                                <View style={styles.outcomeSummaryBox}>
                                    <Text style={styles.outcomeSummaryTitle}>
                                        {t('Your response')}
                                    </Text>
                                    <Text style={styles.sectionText}>
                                        {selectedOutcome === 'COMPLETED'
                                            ? t(
                                                  'Use this when the meetup really happened, even if it was shorter or different than planned.',
                                              )
                                            : selectedOutcome === 'NO_SHOW'
                                                ? t(
                                                      'Use this if one person never showed up or disappeared before the meetup started.',
                                                  )
                                                : t(
                                                      'Use this when the session was called off after matching, even if it was last minute.',
                                                  )}
                                    </Text>
                                </View>
                                <View style={styles.planActionRow}>
                                    <Pressable
                                        style={[
                                            styles.planActionBtn,
                                            styles.planCancelBtn,
                                        ]}
                                        disabled={outcomeMutation.isPending}
                                        onPress={closeOutcomeEditor}
                                    >
                                        <Text
                                            style={styles.planCancelBtnText}
                                        >
                                            {t('Cancel')}
                                        </Text>
                                    </Pressable>
                                    <Pressable
                                        style={[
                                            styles.planActionBtn,
                                            styles.planSaveBtn,
                                            outcomeMutation.isPending &&
                                                styles.planActionBtnDisabled,
                                        ]}
                                        disabled={outcomeMutation.isPending}
                                        onPress={submitOutcome}
                                    >
                                        {outcomeMutation.isPending ? (
                                            <ActivityIndicator
                                                color={theme.colors.white}
                                            />
                                        ) : (
                                            <Text
                                                style={styles.planSaveBtnText}
                                            >
                                                {t('Save Outcome')}
                                            </Text>
                                        )}
                                    </Pressable>
                                </View>
                            </>
                        ) : (
                            <>
                                <Text style={styles.planSummary}>
                                    {formatOutcomeSummary(
                                        activity,
                                        activity.partner?.firstName,
                                    )}
                                </Text>
                                <View style={styles.outcomeSummaryBox}>
                                    <Text style={styles.outcomeSummaryTitle}>
                                        {t('Your side')}
                                    </Text>
                                    <Text style={styles.sectionText}>
                                        {formatOutcomeLabel(
                                            activity.sessionOutcome?.myOutcome,
                                        )}
                                    </Text>
                                    <Text style={styles.outcomeSummaryTitle}>
                                        {t('Their side')}
                                    </Text>
                                    <Text style={styles.sectionText}>
                                        {formatOutcomeLabel(
                                            activity.sessionOutcome?.partnerOutcome,
                                        )}
                                    </Text>
                                </View>
                                <View style={styles.outcomeActionRow}>
                                    <Pressable
                                        style={styles.inlinePlanBtn}
                                        onPress={openOutcomeEditor}
                                    >
                                        <Text
                                            style={styles.inlinePlanBtnText}
                                        >
                                            {activity.sessionOutcome
                                                ?.needsMyResponse
                                                ? t('Confirm Outcome')
                                                : t('Edit Outcome')}
                                        </Text>
                                    </Pressable>
                                    {canReviewPartner ? (
                                        <Pressable
                                            style={styles.secondaryInlineBtn}
                                            onPress={openReview}
                                        >
                                            <Text
                                                style={
                                                    styles.secondaryInlineBtnText
                                                }
                                            >
                                                {t('Rate Partner')}
                                            </Text>
                                        </Pressable>
                                    ) : null}
                                </View>
                            </>
                        )}
                    </View>
                ) : null}

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>{t('Status')}</Text>
                    <Text style={styles.sectionText}>
                        {canBrowseCandidates
                            ? hasInterestedQueue
                                ? t(
                                      activity.interestCount === 1
                                          ? 'Your post is live and {count} person is already interested. Swipe through that queue and choose who feels like the best fit for this session.'
                                          : 'Your post is live and {count} people are already interested. Swipe through that queue and choose who feels like the best fit for this session.',
                                      { count: interestCount },
                                  )
                                : t(
                                      'Your post is live. Let people show interest first, then review that queue and decide who you want to train with.',
                                  )
                            : canEditOutcome
                                ? t(
                                      'This session is now in the past. Confirm what happened here before the review flow unlocks.',
                                  )
                            : isSafetyBlocked
                                ? safetyStatus?.blockedByMe
                                    ? t(
                                          'You blocked this user, so chat and new discovery flows are disabled between you.',
                                      )
                                    : t(
                                          'This user blocked you, so chat and new interaction flows are unavailable.',
                                      )
                            : canOpenChat
                                ? activity.confirmedStartsAt
                                    ? t(
                                          'This session is matched and the meetup details are confirmed.',
                                      )
                                    : t(
                                          'This session has an active participant pair. Confirm the meetup details, then keep the rest coordinated in chat.',
                                      )
                                : t(
                                      'This session is still waiting for someone to join. Chat will unlock once the activity is accepted.',
                                  )}
                    </Text>
                </View>

                {activity.partner ? (
                    <View style={styles.card}>
                        <Text style={styles.sectionTitle}>
                            {getPartnerHeading(role)}
                        </Text>
                        <Pressable
                            style={styles.partnerProfileLink}
                            onPress={openPartnerProfile}
                        >
                            <Text style={styles.partnerName}>
                                {formatPublicName(activity.partner)}
                            </Text>
                            <Text style={styles.partnerTrustLine}>
                                {formatTrustRating(activity.partner.trust)} •{' '}
                                {formatTrustMeta(activity.partner.trust)}
                            </Text>
                            <Text style={styles.sectionText}>
                                {activity.partner.fitnessLevel}
                                {activity.partner.city || activity.partner.country
                                    ? ` • ${[
                                          activity.partner.city,
                                          activity.partner.country,
                                      ]
                                          .filter(Boolean)
                                          .join(', ')}`
                                    : ''}
                            </Text>
                        </Pressable>
                        {activity.lastMessage ? (
                            <Text style={styles.partnerPreview}>
                                {t('Latest chat: {message}', {
                                    message: activity.lastMessage.body,
                                })}
                            </Text>
                        ) : (
                            <Text style={styles.partnerPreview}>
                                {t(
                                    'Chat will help you lock in the final details.',
                                )}
                            </Text>
                        )}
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
                                              'You blocked this person. New chat and discovery flows are disabled.',
                                          )
                                        : t(
                                              'This person blocked you. Chat and new interaction flows are unavailable.',
                                          )}
                                </Text>
                            </View>
                        ) : null}
                        <View style={styles.partnerActionRow}>
                            <Pressable
                                style={styles.secondaryInlineBtn}
                                onPress={openPartnerProfile}
                            >
                                <Text style={styles.secondaryInlineBtnText}>
                                    {t('View profile')}
                                </Text>
                            </Pressable>
                            <Pressable
                                style={styles.secondaryInlineBtn}
                                disabled={blockMutation.isPending}
                                onPress={toggleBlockPartner}
                            >
                                <Text style={styles.secondaryInlineBtnText}>
                                    {safetyStatus?.blockedByMe
                                        ? t('Unblock')
                                        : t('Block')}
                                </Text>
                            </Pressable>
                            <Pressable
                                style={styles.secondaryInlineBtn}
                                onPress={() =>
                                    navigation.navigate('ReportUser', {
                                        targetUserId: activity.partner!.id,
                                        targetName: formatPublicName(activity.partner),
                                        activityId: activity.id,
                                        originLabel: 'session detail',
                                    })
                                }
                            >
                                <Text style={styles.secondaryInlineBtnText}>
                                    {t('Report')}
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                ) : null}

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>{t('Notes')}</Text>
                    <Text style={styles.sectionText}>
                        {activity.notes ||
                            t('No extra notes were added for this session yet.')}
                    </Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>{t('Timing')}</Text>
                    <Text style={styles.sectionText}>
                        {activity.isFlexibleSchedule
                            ? t('Flexible around {time}', {
                                  time: formatActivityScheduleLabel(
                                      activity.startsAt,
                                      true,
                                  ).replace('Flexible timing • ', ''),
                              })
                            : t('Starts {time}', {
                                  time: formatActivityDateTime(activity.startsAt),
                              })}
                    </Text>
                    {activity.confirmedStartsAt ? (
                        <Text style={styles.sectionText}>
                            {t('Confirmed meetup {time}', {
                                time: formatActivityDateTime(
                                    activity.confirmedStartsAt,
                                ),
                            })}
                        </Text>
                    ) : null}
                    <Text style={styles.sectionText}>
                        {t('Duration {count} minutes', {
                            count: activity.durationMin,
                        })}
                    </Text>
                    {activity.intensity ? (
                        <Text style={styles.sectionText}>
                            {t('Intensity {value}', {
                                value: t(activity.intensity),
                            })}
                        </Text>
                    ) : null}
                </View>

                <Pressable
                    style={[
                        styles.primaryBtn,
                        (!canOpenChat &&
                            !canBrowseCandidates) ||
                        (canBrowseCandidates && !hasInterestedQueue)
                            ? styles.primaryBtnDisabled
                            : null,
                        canBrowseCandidates && styles.primaryBtnFind,
                    ]}
                    disabled={
                        ((!canOpenChat && !canBrowseCandidates) ||
                        (canBrowseCandidates && !hasInterestedQueue)) ||
                        cancelMutation.isPending ||
                        planMutation.isPending
                    }
                    onPress={() => {
                        if (canBrowseCandidates) {
                            navigation.navigate('CandidateSwipe', {
                                activity,
                                initialMode: 'interested',
                            });
                            return;
                        }

                        if (isSafetyBlocked) {
                            return;
                        }

                        navigation.navigate('MatchChat', {
                            activityId: activity.id,
                            title: activity.title,
                        });
                    }}
                >
                        <Text
                            style={[
                                styles.primaryBtnText,
                                canBrowseCandidates && styles.primaryBtnFindText,
                            ]}
                        >
                            {primaryLabel}
                        </Text>
                    </Pressable>

                {canBrowseCandidates ? (
                    <Pressable
                        style={styles.secondaryExploreBtn}
                        onPress={() =>
                            navigation.navigate('CandidateSwipe', {
                                activity,
                                initialMode: 'broader',
                            })
                        }
                    >
                        <Text style={styles.secondaryExploreBtnText}>
                            {t('Explore Wider Pool')}
                        </Text>
                    </Pressable>
                ) : null}

                {canEditCreatedPost || canCancelCreatedPost ? (
                    <View style={styles.secondaryActions}>
                        {canEditCreatedPost ? (
                            <Pressable
                                style={styles.secondaryBtn}
                                disabled={cancelMutation.isPending}
                                onPress={() =>
                                    navigation.navigate('CreateActivity', {
                                        activity,
                                    })
                                }
                                >
                                    <Feather
                                        name="edit-3"
                                        size={16}
                                        color={theme.colors.textMuted}
                                    />
                                    <Text style={styles.secondaryBtnText}>
                                        {t('Edit Post')}
                                    </Text>
                                </Pressable>
                            ) : null}

                        {canCancelCreatedPost ? (
                            <Pressable
                                style={[
                                    styles.secondaryBtn,
                                    styles.destructiveBtn,
                                    cancelMutation.isPending &&
                                        styles.secondaryBtnDisabled,
                                ]}
                                disabled={cancelMutation.isPending}
                                onPress={confirmCancel}
                            >
                                <Feather
                                    name="trash-2"
                                    size={16}
                                    color={theme.colors.danger}
                                />
                                <Text style={styles.destructiveBtnText}>
                                    {cancelMutation.isPending
                                        ? t('Cancelling...')
                                        : hasPartner
                                            ? t('Cancel Session')
                                            : t('Cancel Post')}
                                </Text>
                            </Pressable>
                        ) : null}
                    </View>
                ) : null}
            </ScrollView>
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
    hero: {
        borderRadius: 24,
        padding: 18,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...softShadow,
    },
    momentumCard: {
        backgroundColor: '#0F172A',
        borderRadius: 22,
        padding: 18,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#1E3A8A',
        ...softShadow,
    },
    momentumTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 12,
    },
    momentumBadge: {
        borderRadius: 999,
        backgroundColor: '#DBEAFE',
        paddingHorizontal: 10,
        paddingVertical: 6,
    },
    momentumBadgeText: {
        color: '#1D4ED8',
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    momentumHint: {
        color: '#93C5FD',
        fontSize: 12,
        fontWeight: '800',
    },
    momentumTitle: {
        color: theme.colors.white,
        fontSize: 22,
        fontWeight: '900',
        marginBottom: 8,
    },
    momentumBody: {
        color: '#DCE8FF',
        lineHeight: 20,
    },
    momentumActionBtn: {
        marginTop: 14,
        alignSelf: 'flex-start',
        borderRadius: 999,
        backgroundColor: '#2563EB',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    momentumActionBtnText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
    stepRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 10,
    },
    stepPill: {
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderWidth: 1,
    },
    stepPillDone: {
        backgroundColor: 'rgba(191, 233, 215, 0.12)',
        borderColor: '#4ADE80',
    },
    stepPillActive: {
        backgroundColor: 'rgba(59, 130, 246, 0.18)',
        borderColor: '#60A5FA',
    },
    stepPillUpcoming: {
        backgroundColor: 'rgba(148, 163, 184, 0.12)',
        borderColor: '#475569',
    },
    stepPillText: {
        fontSize: 12,
        fontWeight: '800',
    },
    stepPillTextDone: {
        color: '#BBF7D0',
    },
    stepPillTextActive: {
        color: '#DBEAFE',
    },
    stepPillTextUpcoming: {
        color: '#CBD5E1',
    },
    rolePill: {
        alignSelf: 'flex-start',
        color: theme.colors.primary,
        fontWeight: '900',
        fontSize: 12,
        letterSpacing: 0.7,
        backgroundColor: theme.colors.primarySoft,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        marginBottom: 14,
    },
    title: { color: theme.colors.text, fontSize: 28, fontWeight: '900', marginBottom: 10 },
    meta: { color: theme.colors.textMuted, fontSize: 14, marginBottom: 4 },
    card: {
        backgroundColor: theme.colors.surface,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
        marginBottom: 12,
        ...softShadow,
    },
    planCardLocked: {
        borderColor: theme.colors.borderStrong,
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
        marginBottom: 8,
    },
    planPill: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
    },
    planPillLocked: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.borderStrong,
    },
    planPillPending: {
        backgroundColor: theme.colors.warningSoft,
        borderColor: '#F1D2A1',
    },
    planPillConfirmed: {
        backgroundColor: theme.colors.successSoft,
        borderColor: '#BFE9D7',
    },
    planPillText: {
        color: theme.colors.textMuted,
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    sectionTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '900', marginBottom: 8 },
    sectionText: { color: theme.colors.textMuted, lineHeight: 20, marginBottom: 4 },
    planSummary: {
        color: theme.colors.text,
        fontSize: 18,
        fontWeight: '800',
        lineHeight: 24,
        marginBottom: 8,
    },
    planNotes: {
        color: theme.colors.textMuted,
        lineHeight: 20,
        marginBottom: 12,
    },
    planPromptBox: {
        marginBottom: 8,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#BFDBFE',
        backgroundColor: '#EFF6FF',
        padding: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    planPromptText: {
        color: theme.colors.textMuted,
        flex: 1,
        lineHeight: 18,
        fontSize: 12,
        fontWeight: '700',
    },
    partnerName: {
        color: theme.colors.text,
        fontSize: 20,
        fontWeight: '800',
        marginBottom: 6,
    },
    partnerProfileLink: {
        alignSelf: 'flex-start',
    },
    partnerTrustLine: {
        color: theme.colors.textSoft,
        fontWeight: '700',
        marginBottom: 8,
    },
    partnerPreview: {
        color: theme.colors.textMuted,
        lineHeight: 20,
        marginTop: 8,
    },
    fieldLabel: {
        color: theme.colors.textMuted,
        fontSize: 13,
        fontWeight: '700',
        marginBottom: 8,
    },
    input: {
        backgroundColor: theme.colors.surfaceAlt,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingHorizontal: 14,
        paddingVertical: 12,
        color: theme.colors.text,
    },
    pickerButton: {
        backgroundColor: theme.colors.surfaceAlt,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingHorizontal: 14,
        paddingVertical: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    pickerButtonText: {
        color: theme.colors.text,
        fontWeight: '700',
    },
    iosPickerWrap: {
        marginTop: 12,
        borderRadius: 18,
        overflow: 'hidden',
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    iosPickerDoneBtn: {
        alignSelf: 'flex-end',
        margin: 12,
        marginTop: 4,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
    },
    iosPickerDoneText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
    textArea: {
        minHeight: 96,
        paddingTop: 14,
    },
    planRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 4,
    },
    planFieldHalf: {
        flex: 1,
    },
    planField: {
        marginTop: 12,
    },
    planActionRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 16,
    },
    planActionBtn: {
        flex: 1,
        borderRadius: 14,
        paddingVertical: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    planCancelBtn: {
        backgroundColor: theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    planCancelBtnText: {
        color: theme.colors.textMuted,
        fontWeight: '800',
    },
    planSaveBtn: {
        backgroundColor: theme.colors.primary,
    },
    planSaveBtnText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
    planActionBtnDisabled: {
        opacity: 0.7,
    },
    inlinePlanBtn: {
        marginTop: 10,
        alignSelf: 'flex-start',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
    },
    inlinePlanBtnText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
    secondaryInlineBtn: {
        marginTop: 10,
        alignSelf: 'flex-start',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 999,
        backgroundColor: theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    secondaryInlineBtnText: {
        color: theme.colors.text,
        fontWeight: '900',
    },
    safetyNotice: {
        marginTop: 12,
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
        flex: 1,
        lineHeight: 18,
        fontSize: 12,
        fontWeight: '700',
    },
    partnerActionRow: {
        flexDirection: 'row',
        gap: 10,
        flexWrap: 'wrap',
    },
    outcomeChoiceRow: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 12,
        flexWrap: 'wrap',
    },
    outcomeChoice: {
        flexGrow: 1,
        minWidth: 92,
        paddingHorizontal: 12,
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        alignItems: 'center',
    },
    outcomeChoiceActive: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.primary,
    },
    outcomeChoiceText: {
        color: theme.colors.textMuted,
        fontWeight: '800',
        fontSize: 12,
    },
    outcomeChoiceTextActive: {
        color: theme.colors.primary,
    },
    outcomeSummaryBox: {
        marginTop: 14,
        padding: 14,
        borderRadius: 16,
        backgroundColor: theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: theme.colors.border,
        gap: 4,
    },
    outcomeSummaryTitle: {
        color: theme.colors.text,
        fontWeight: '800',
        marginTop: 2,
    },
    outcomeActionRow: {
        flexDirection: 'row',
        gap: 10,
        flexWrap: 'wrap',
    },
    primaryBtn: {
        marginTop: 8,
        paddingVertical: 15,
        borderRadius: 16,
        backgroundColor: theme.colors.primaryDark,
        alignItems: 'center',
    },
    primaryBtnFind: {
        backgroundColor: theme.colors.primary,
    },
    primaryBtnDisabled: {
        backgroundColor: '#A8BFEC',
    },
    primaryBtnText: {
        color: theme.colors.white,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    primaryBtnFindText: {
        color: theme.colors.white,
    },
    secondaryExploreBtn: {
        marginTop: 10,
        alignSelf: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    secondaryExploreBtnText: {
        color: theme.colors.primary,
        fontWeight: '800',
    },
    secondaryActions: {
        gap: 10,
        marginTop: 12,
    },
    secondaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        paddingVertical: 14,
        ...softShadow,
    },
    secondaryBtnText: {
        color: theme.colors.textMuted,
        fontWeight: '800',
    },
    destructiveBtn: {
        borderColor: '#F2A7B2',
        backgroundColor: theme.colors.dangerSoft,
    },
    destructiveBtnText: {
        color: theme.colors.danger,
        fontWeight: '800',
    },
    secondaryBtnDisabled: {
        opacity: 0.65,
    },
});
