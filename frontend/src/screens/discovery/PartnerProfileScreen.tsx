import React, { useEffect, useMemo, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Pressable,
    Alert,
    ActivityIndicator,
    ImageBackground,
    TextInput,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { RouteProp, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { DiscoverStackParamList } from '../../navigation/DiscoverNavigator';
import { expressActivityInterest } from '../../api/activityApi';
import { translateText, useI18n } from '../../i18n/LanguageProvider';
import {
    blockUser,
    getSafetyStatus,
    unblockUser,
} from '../../api/safetyApi';
import Avatar from '../../components/common/Avatar';
import FlashBanner from '../../components/common/FlashBanner';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import { formatActivityScheduleLabel } from '../../utils/activityTime';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import { formatTrustMeta, formatTrustRating } from '../../utils/trust';
import type { PublicPartnerProfileParams } from '../../types/profile';

type ProfileRoute = RouteProp<
    { PartnerProfile: PublicPartnerProfileParams },
    'PartnerProfile'
>;
type Nav = NativeStackNavigationProp<DiscoverStackParamList>;

type Props = {
    route: ProfileRoute;
};

function buildTrustBadge(
    trust?: DiscoverStackParamList['PartnerProfile']['trust'],
) {
    if (trust?.averageRating) {
        return `${trust.averageRating.toFixed(1)} ★`;
    }

    if (trust?.completedSessions) {
        return translateText('{count} sessions', {
            count: trust.completedSessions,
        });
    }

    return translateText('New');
}

export default function PartnerProfileScreen({ route }: Props) {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { t } = useI18n();
    const {
        name,
        age,
        activity,
        location,
        level,
        distanceKm,
        title,
        notes,
        bio,
        startsAt,
        isFlexibleSchedule,
        durationMin,
        maxParticipants,
        intensity,
        image,
        photos,
        trust,
        id,
        activityId,
    } = route.params;
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<Nav>();
    const queryClient = useQueryClient();
    const [hasExpressedInterest, setHasExpressedInterest] = useState(false);
    const [interestFeedback, setInterestFeedback] = useState<{
        title: string;
        message: string;
    } | null>(null);
    const [interestMessage, setInterestMessage] = useState('');

    const { data: safetyStatus } = useQuery({
        queryKey: ['safetyStatus', id],
        queryFn: () => getSafetyStatus(id),
    });

    const blockMutation = useMutation({
        mutationFn: () =>
            safetyStatus?.blockedByMe ? unblockUser(id) : blockUser(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['safetyStatus', id] });
            queryClient.invalidateQueries({ queryKey: ['matchSuggestions'] });
            queryClient.invalidateQueries({ queryKey: ['upcomingActivities'] });
            queryClient.invalidateQueries({ queryKey: ['activityCandidates'] });

            if (!safetyStatus?.blockedByMe) {
                navigation.goBack();
            }
        },
    });

    const interestMutation = useMutation({
        mutationFn: () =>
            expressActivityInterest(activityId!, {
                ...(interestMessage.trim()
                    ? { message: interestMessage.trim() }
                    : {}),
            }),
        onSuccess: (result) => {
            setHasExpressedInterest(true);
            setInterestMessage('');
            queryClient.invalidateQueries({ queryKey: ['matchSuggestions'] });
            queryClient.invalidateQueries({ queryKey: ['upcomingActivities'] });
            setInterestFeedback({
                title: result.alreadyInterested
                    ? t('Already interested')
                    : t('Interest sent'),
                message: result.alreadyInterested
                    ? t(
                          'You already raised your hand for this request. If they choose you, it will move into Matches.',
                      )
                    : t(
                          'They can now review your interest from their queue. If they choose you, the session will move into your matches.',
                      ),
            });
        },
        onError: (error: Error) => {
            Alert.alert(
                t('Could not send interest'),
                error.message || t('Please try again in a moment.'),
            );
        },
    });

    const nameLine = age != null ? `${name}, ${age}` : name;
    const distanceLabel =
        distanceKm != null
            ? t('{distance} km away', { distance: distanceKm.toFixed(1) })
            : location;
    const scheduleLabel = startsAt
        ? formatActivityScheduleLabel(startsAt, isFlexibleSchedule)
        : t('Schedule can be coordinated after matching');
    const isBlocked = !!safetyStatus?.blockedByMe || !!safetyStatus?.blockedMe;
    const hasOpenRequest = !!activityId;
    const canExpressInterest =
        !!activityId &&
        !isBlocked &&
        !hasExpressedInterest &&
        !interestMutation.isPending;
    const trustMeta = formatTrustMeta(trust);
    const photoSet = useMemo(() => {
        const allPhotos = [
            ...(photos || []),
            ...(image ? [image] : []),
        ].filter((value, index, array) => !!value && array.indexOf(value) === index);

        return allPhotos.slice(0, 5);
    }, [image, photos]);
    const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);

    useEffect(() => {
        setSelectedPhotoIndex(0);
    }, [photoSet.join('|')]);

    const activePhoto = photoSet[selectedPhotoIndex] || image || null;

    const heroContent = (
        <>
            <View
                style={[
                    styles.topBar,
                    { paddingTop: Math.max(insets.top, 12) },
                ]}
            >
                <Pressable
                    style={styles.iconBtn}
                    onPress={() => navigation.goBack()}
                >
                    <Feather
                        name="chevron-left"
                        size={20}
                        color={theme.colors.white}
                    />
                </Pressable>
                <View style={styles.topBarActions}>
                    <View style={styles.heroBadge}>
                        <Feather
                            name="shield"
                            size={12}
                            color={theme.colors.white}
                        />
                        <Text style={styles.heroBadgeText}>
                            {buildTrustBadge(trust)}
                        </Text>
                    </View>
                    <View style={styles.heroBadgeSoft}>
                        <Text style={styles.heroBadgeText}>
                            {hasOpenRequest
                                ? t('Open request')
                                : t('Profile snapshot')}
                        </Text>
                    </View>
                </View>
            </View>

            <View style={styles.heroBottom}>
                <View style={styles.storyRing}>
                    <Avatar uri={activePhoto} name={name} size={92} />
                </View>
                <View style={styles.heroIdentityCard}>
                    <Text style={styles.heroName}>{nameLine}</Text>
                    <Text style={styles.heroTagline} numberOfLines={2}>
                        {bio ||
                            t(
                                'Focused on staying consistent, keeping plans clear, and making training feel easier to show up for.',
                            )}
                    </Text>
                    <View style={styles.heroMetaRow}>
                        <Text style={styles.heroLocation}>{location}</Text>
                        <Text style={styles.heroTrustMeta}>{trustMeta}</Text>
                    </View>
                    <View style={styles.heroSignals}>
                        <View style={styles.heroSignalPill}>
                            <Feather
                                name="map-pin"
                                size={12}
                                color={theme.colors.white}
                            />
                            <Text style={styles.heroSignalText}>
                                {distanceLabel}
                            </Text>
                        </View>
                        <View style={styles.heroSignalPill}>
                            <Feather
                                name="activity"
                                size={12}
                                color={theme.colors.white}
                            />
                            <Text style={styles.heroSignalText}>{activity}</Text>
                        </View>
                        {level ? (
                            <View style={styles.heroSignalPill}>
                                <Feather
                                    name="zap"
                                    size={12}
                                    color={theme.colors.white}
                                />
                                <Text style={styles.heroSignalText}>
                                    {level}
                                </Text>
                            </View>
                        ) : null}
                    </View>
                    {photoSet.length > 1 ? (
                        <View style={styles.photoRail}>
                            {photoSet.map((photo, index) => (
                                <Pressable
                                    key={`${photo}-${index}`}
                                    style={[
                                        styles.photoRailThumb,
                                        index === selectedPhotoIndex &&
                                            styles.photoRailThumbActive,
                                    ]}
                                    onPress={() => setSelectedPhotoIndex(index)}
                                >
                                    <Avatar
                                        uri={photo}
                                        name={name}
                                        size={44}
                                    />
                                </Pressable>
                            ))}
                        </View>
                    ) : null}
                </View>
            </View>
        </>
    );

    return (
        <SafeAreaView style={styles.safe} edges={['top']}>
            <AmbientScreenBackground variant="detail" />
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 32 }}
            >
                <View style={styles.heroFrame}>
                    {activePhoto ? (
                        <ImageBackground
                            source={{ uri: activePhoto }}
                            style={styles.hero}
                            resizeMode="cover"
                        >
                            <LinearGradient
                                colors={[
                                    'rgba(8,14,25,0.2)',
                                    'rgba(8,14,25,0.88)',
                                ]}
                                start={{ x: 0.5, y: 0 }}
                                end={{ x: 0.5, y: 1 }}
                                style={StyleSheet.absoluteFill}
                            />
                            {heroContent}
                        </ImageBackground>
                    ) : (
                        <LinearGradient
                            colors={['#203860', '#17284B', '#101B31']}
                            style={styles.hero}
                        >
                            {heroContent}
                        </LinearGradient>
                    )}
                </View>

                <View style={styles.sheetWrapper}>
                    <View style={styles.metricsRow}>
                        <View
                            style={[
                                styles.metricCard,
                                styles.metricCardFeature,
                            ]}
                        >
                            <Text style={styles.metricValue}>
                                {formatTrustRating(trust)}
                            </Text>
                            <Text style={styles.metricLabel}>
                                {t('Rating')}
                            </Text>
                        </View>
                        <View style={styles.metricCard}>
                            <Text style={styles.metricValue}>
                                {trust?.reviewCount ?? 0}
                            </Text>
                            <Text style={styles.metricLabel}>
                                {t('Reviews')}
                            </Text>
                        </View>
                        <View style={styles.metricCard}>
                            <Text style={styles.metricValue}>
                                {trust?.completedSessions ?? 0}
                            </Text>
                            <Text style={styles.metricLabel}>
                                {t('Meetups')}
                            </Text>
                        </View>
                    </View>
                    <View style={styles.sheetCard}>
                        <View style={styles.sheetHandle} />
                        <View style={styles.ctaCard}>
                            <View style={styles.sectionHeaderRow}>
                                <Text style={styles.sectionTitle}>
                                    {hasOpenRequest
                                        ? t('Open request')
                                        : t('Profile snapshot')}
                                </Text>
                                <Text style={styles.sectionLink}>
                                    {scheduleLabel}
                                </Text>
                            </View>
                            <Text style={styles.sessionTitle}>
                                {title ||
                                    (hasOpenRequest
                                        ? t('Open training session')
                                        : t('How they show up in the app'))}
                            </Text>
                            <Text style={styles.sessionMeta}>
                                {[
                                    activity,
                                    durationMin != null
                                        ? t('{count} min', {
                                              count: durationMin,
                                          })
                                        : null,
                                    maxParticipants &&
                                    maxParticipants > 1
                                        ? t('{count} spots', {
                                              count: maxParticipants,
                                          })
                                        : null,
                                    intensity,
                                    isFlexibleSchedule
                                        ? t('Flexible')
                                        : t('Fixed time'),
                                ]
                                    .filter(Boolean)
                                    .join(' • ')}
                            </Text>
                            <Text style={styles.sectionBody}>
                                {notes ||
                                    t(
                                        'Looking for someone nearby who wants to train consistently and keep the vibe easy to say yes to.',
                                    )}
                            </Text>

                            {safetyStatus?.blockedMe ? (
                                <View style={styles.lockedNotice}>
                                    <Feather
                                        name="shield-off"
                                        size={14}
                                        color={theme.colors.warning}
                                    />
                                    <Text style={styles.lockedNoticeText}>
                                        {t(
                                            'You cannot interact with this request because this person blocked you.',
                                        )}
                                    </Text>
                                </View>
                            ) : safetyStatus?.blockedByMe ? (
                                <View style={styles.lockedNotice}>
                                    <Feather
                                        name="slash"
                                        size={14}
                                        color={theme.colors.warning}
                                    />
                                    <Text style={styles.lockedNoticeText}>
                                        {t(
                                            'You blocked this person. Unblock them first if you want to interact again.',
                                        )}
                                    </Text>
                                </View>
                            ) : null}

                            {hasOpenRequest && !hasExpressedInterest ? (
                                <View style={styles.interestMessageWrap}>
                                    <Text style={styles.fieldLabel}>
                                        {t('Optional interest message')}
                                    </Text>
                                    <TextInput
                                        value={interestMessage}
                                        onChangeText={setInterestMessage}
                                        placeholder={t(
                                            'Add your training fit, goal, or availability...',
                                        )}
                                        placeholderTextColor={theme.colors.textSoft}
                                        style={styles.interestMessageInput}
                                        multiline
                                        maxLength={300}
                                    />
                                </View>
                            ) : null}

                            <View style={styles.ctaRow}>
                                {hasOpenRequest ? (
                                    <Pressable
                                        style={[
                                            styles.primaryBtn,
                                            (!canExpressInterest ||
                                                !activityId) &&
                                                styles.primaryBtnDisabled,
                                        ]}
                                        disabled={!canExpressInterest}
                                        onPress={() => interestMutation.mutate()}
                                    >
                                        <LinearGradient
                                            colors={theme.gradients.primary}
                                            style={StyleSheet.absoluteFill}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 1 }}
                                        />
                                        {interestMutation.isPending ? (
                                            <ActivityIndicator
                                                color={theme.colors.white}
                                            />
                                        ) : (
                                            <>
                                                <Feather
                                                    name="send"
                                                    size={16}
                                                    color={theme.colors.white}
                                                />
                                                <Text
                                                    style={styles.primaryBtnText}
                                                >
                                                    {hasExpressedInterest
                                                        ? t('Interest sent')
                                                        : t("I'm interested")}
                                                </Text>
                                            </>
                                        )}
                                    </Pressable>
                                ) : (
                                    <View
                                        style={[
                                            styles.viewOnlyCard,
                                            isBlocked &&
                                                styles.primaryBtnDisabled,
                                        ]}
                                    >
                                        <Feather
                                            name="eye"
                                            size={16}
                                            color={theme.colors.primary}
                                        />
                                        <Text style={styles.viewOnlyText}>
                                            {t(
                                                'You are viewing their profile from an existing session.',
                                            )}
                                        </Text>
                                    </View>
                                )}
                                <Pressable
                                    style={styles.secondaryBtn}
                                    onPress={() => navigation.goBack()}
                                >
                                    <Text style={styles.secondaryBtnText}>
                                        {hasExpressedInterest
                                            ? t('Keep browsing')
                                            : t('Back')}
                                    </Text>
                                </Pressable>
                            </View>

                            {interestFeedback ? (
                                <View style={styles.feedbackWrap}>
                                    <FlashBanner
                                        title={interestFeedback.title}
                                        message={interestFeedback.message}
                                        tone="success"
                                        onDismiss={() =>
                                            setInterestFeedback(null)
                                        }
                                    />
                                </View>
                            ) : null}

                            {hasExpressedInterest ? (
                                <View style={styles.nextStepsCard}>
                                    <Text style={styles.nextStepsTitle}>
                                        {t('What happens next')}
                                    </Text>
                                    <View style={styles.nextStepRow}>
                                        <Feather
                                            name="inbox"
                                            size={15}
                                            color={theme.colors.success}
                                        />
                                        <Text style={styles.nextStepText}>
                                            {t(
                                                'They will see your interest in their review queue the next time they open the app.',
                                            )}
                                        </Text>
                                    </View>
                                    <View style={styles.nextStepRow}>
                                        <Feather
                                            name="message-circle"
                                            size={15}
                                            color={theme.colors.success}
                                        />
                                        <Text style={styles.nextStepText}>
                                            {t(
                                                'If they choose you, the request moves into Matches and you can confirm details there.',
                                            )}
                                        </Text>
                                    </View>
                                </View>
                            ) : null}
                        </View>

                        <View style={styles.contentCard}>
                            <Text style={styles.sectionTitle}>{t('About')}</Text>
                            <Text style={styles.sectionBody}>
                                {bio ||
                                    t(
                                        'Focused on staying consistent, keeping plans clear, and making training feel easier to show up for.',
                                    )}
                            </Text>
                        </View>

                        <View style={styles.contentCard}>
                            <Text style={styles.sectionTitle}>
                                {t('Why this could work')}
                            </Text>
                            <View style={styles.pointRow}>
                                <Feather
                                    name="check-circle"
                                    size={15}
                                    color={theme.colors.primary}
                                />
                                <Text style={styles.pointText}>
                                    {t(
                                        'Nearby and active right now, so the match could turn into a real session quickly.',
                                    )}
                                </Text>
                            </View>
                            <View style={styles.pointRow}>
                                <Feather
                                    name="check-circle"
                                    size={15}
                                    color={theme.colors.primary}
                                />
                                <Text style={styles.pointText}>
                                    {level
                                        ? t(
                                              'Fitness level marked as {level}, which helps set expectations before you coordinate.',
                                              {
                                                  level: level.toLowerCase(),
                                              },
                                          )
                                        : t(
                                              'Profile fit and session details are clear enough to start a real conversation.',
                                          )}
                                </Text>
                            </View>
                            <View style={styles.pointRow}>
                                <Feather
                                    name="check-circle"
                                    size={15}
                                    color={theme.colors.primary}
                                />
                                <Text style={styles.pointText}>
                                    {trust?.reviewCount
                                        ? t('Trust snapshot: {summary}.', {
                                              summary: formatTrustMeta(trust),
                                          })
                                        : t(
                                              'Still building trust history, so the first chat matters more than reviews here.',
                                          )}
                                </Text>
                            </View>
                        </View>

                        <View style={styles.contentCard}>
                            <Text style={styles.sectionTitle}>{t('Safety')}</Text>
                            <Text style={styles.sectionBody}>
                                {t(
                                    'Blocking hides this person from discovery and stops new interactions. Reporting stores a moderation record for follow-up.',
                                )}
                            </Text>
                            <View style={styles.safetyActions}>
                                <Pressable
                                    style={[
                                        styles.safetyBtn,
                                        styles.safetyBtnOutline,
                                    ]}
                                    disabled={blockMutation.isPending}
                                    onPress={() => blockMutation.mutate()}
                                >
                                    <Text style={styles.safetyBtnOutlineText}>
                                        {safetyStatus?.blockedByMe
                                            ? t('Unblock')
                                            : t('Block')}
                                    </Text>
                                </Pressable>
                                <Pressable
                                    style={[
                                        styles.safetyBtn,
                                        styles.safetyBtnSolid,
                                    ]}
                                    onPress={() =>
                                        navigation.navigate('ReportUser', {
                                            targetUserId: id,
                                            targetName: name,
                                            ...(activityId
                                                ? { activityId }
                                                : {}),
                                            originLabel: 'partner profile',
                                        })
                                    }
                                >
                                    <Text style={styles.safetyBtnSolidText}>
                                        {t('Report')}
                                    </Text>
                                </Pressable>
                            </View>
                        </View>
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    safe: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    heroFrame: {
        height: 500,
    },
    hero: {
        flex: 1,
        justifyContent: 'space-between',
    },
    topBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
    },
    topBarActions: {
        flexDirection: 'row',
        gap: 10,
    },
    iconBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255,255,255,0.14)',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.18)',
    },
    heroBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.14)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.18)',
    },
    heroBadgeText: {
        color: theme.colors.white,
        fontSize: 12,
        fontWeight: '900',
    },
    heroBadgeSoft: {
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.14)',
    },
    heroBottom: {
        alignItems: 'flex-start',
        paddingHorizontal: 20,
        paddingBottom: 24,
    },
    storyRing: {
        padding: 4,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.18)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.28)',
        marginBottom: 14,
    },
    heroIdentityCard: {
        width: '100%',
        borderRadius: 28,
        paddingHorizontal: 18,
        paddingTop: 18,
        paddingBottom: 16,
        backgroundColor: 'rgba(8,14,25,0.34)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.12)',
    },
    heroName: {
        color: theme.colors.white,
        fontSize: 32,
        fontWeight: '900',
    },
    heroTagline: {
        color: 'rgba(241,247,255,0.88)',
        marginTop: 10,
        fontSize: 14,
        lineHeight: 20,
    },
    heroLocation: {
        color: '#D7E5F7',
        fontSize: 13,
        fontWeight: '700',
        flex: 1,
    },
    heroMetaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 12,
    },
    heroTrustMeta: {
        color: 'rgba(255,255,255,0.72)',
        fontSize: 12,
        fontWeight: '700',
        flexShrink: 1,
    },
    heroSignals: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 14,
    },
    heroSignalPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.14)',
    },
    heroSignalText: {
        color: theme.colors.white,
        fontSize: 12,
        fontWeight: '800',
    },
    photoRail: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 14,
        flexWrap: 'wrap',
    },
    photoRailThumb: {
        padding: 2,
        borderRadius: 18,
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.14)',
    },
    photoRailThumbActive: {
        backgroundColor: 'rgba(255,255,255,0.22)',
        borderColor: 'rgba(255,255,255,0.32)',
    },
    sheetWrapper: {
        marginTop: -24,
        paddingHorizontal: 14,
    },
    sheetCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: 32,
        paddingHorizontal: 18,
        paddingTop: 14,
        paddingBottom: 28,
        ...softShadow,
    },
    sheetHandle: {
        alignSelf: 'center',
        width: 42,
        height: 5,
        borderRadius: 999,
        backgroundColor: '#E5ECF8',
        marginBottom: 16,
    },
    ctaCard: {
        borderRadius: 26,
        backgroundColor: theme.colors.primarySofter,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        padding: 18,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
    },
    sectionTitle: {
        color: theme.colors.text,
        fontSize: 15,
        fontWeight: '900',
    },
    sectionLink: {
        color: theme.colors.primary,
        fontSize: 12,
        fontWeight: '800',
        textAlign: 'right',
        flexShrink: 1,
    },
    sessionTitle: {
        color: theme.colors.text,
        fontSize: 22,
        fontWeight: '900',
        marginTop: 10,
    },
    sessionMeta: {
        color: theme.colors.textMuted,
        lineHeight: 20,
        marginTop: 8,
        fontWeight: '700',
    },
    interestMessageWrap: {
        marginTop: 16,
    },
    fieldLabel: {
        color: theme.colors.text,
        fontSize: 13,
        fontWeight: '900',
        marginBottom: 8,
    },
    interestMessageInput: {
        minHeight: 82,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        paddingHorizontal: 14,
        paddingVertical: 12,
        color: theme.colors.text,
        textAlignVertical: 'top',
    },
    sectionBody: {
        color: theme.colors.textMuted,
        lineHeight: 21,
        marginTop: 10,
    },
    lockedNotice: {
        marginTop: 14,
        padding: 12,
        borderRadius: 16,
        backgroundColor: theme.colors.warningSoft,
        borderWidth: 1,
        borderColor: '#F5D8A9',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    lockedNoticeText: {
        flex: 1,
        color: '#9A6110',
        fontSize: 12,
        fontWeight: '700',
        lineHeight: 18,
    },
    ctaRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 16,
    },
    primaryBtn: {
        flex: 1.35,
        minHeight: 50,
        borderRadius: 16,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
    },
    primaryBtnDisabled: {
        opacity: 0.55,
    },
    primaryBtnText: {
        color: theme.colors.white,
        fontWeight: '900',
        fontSize: 14,
    },
    secondaryBtn: {
        flex: 0.8,
        minHeight: 50,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    secondaryBtnText: {
        color: theme.colors.text,
        fontWeight: '800',
    },
    viewOnlyCard: {
        flex: 1.35,
        minHeight: 50,
        borderRadius: 16,
        paddingHorizontal: 14,
        backgroundColor: theme.colors.primarySoft,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    viewOnlyText: {
        flex: 1,
        color: theme.colors.textMuted,
        fontSize: 12,
        lineHeight: 18,
        fontWeight: '700',
    },
    feedbackWrap: {
        marginTop: 14,
    },
    nextStepsCard: {
        marginTop: 14,
        borderRadius: 18,
        backgroundColor: theme.colors.successSoft,
        borderWidth: 1,
        borderColor: '#BFE9D7',
        padding: 14,
        gap: 12,
    },
    nextStepsTitle: {
        color: theme.colors.text,
        fontSize: 14,
        fontWeight: '900',
    },
    nextStepRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
    },
    nextStepText: {
        flex: 1,
        color: theme.colors.textMuted,
        lineHeight: 20,
        fontSize: 13,
    },
    metricsRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 12,
    },
    metricCard: {
        flex: 1,
        borderRadius: 22,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingVertical: 16,
        alignItems: 'center',
        ...softShadow,
    },
    metricCardFeature: {
        backgroundColor: theme.colors.primarySofter,
        borderColor: theme.colors.borderStrong,
    },
    metricValue: {
        color: theme.colors.text,
        fontSize: 22,
        fontWeight: '900',
    },
    metricLabel: {
        color: theme.colors.textSoft,
        fontSize: 11,
        fontWeight: '800',
        textTransform: 'uppercase',
        letterSpacing: 0.7,
        marginTop: 4,
    },
    contentCard: {
        marginTop: 14,
        borderRadius: 24,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 18,
        ...softShadow,
    },
    pointRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        marginTop: 12,
    },
    pointText: {
        flex: 1,
        color: theme.colors.textMuted,
        lineHeight: 20,
    },
    safetyActions: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 16,
    },
    safetyBtn: {
        flex: 1,
        minHeight: 46,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    safetyBtnOutline: {
        borderWidth: 1.5,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
    },
    safetyBtnOutlineText: {
        color: theme.colors.text,
        fontWeight: '800',
    },
    safetyBtnSolid: {
        backgroundColor: theme.colors.text,
    },
    safetyBtnSolidText: {
        color: theme.colors.white,
        fontWeight: '800',
    },
});
