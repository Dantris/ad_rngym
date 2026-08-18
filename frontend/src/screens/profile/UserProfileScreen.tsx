import React, { useEffect, useMemo, useState } from 'react';
import {
    SafeAreaView,
    ScrollView,
    View,
    Text,
    StyleSheet,
    Pressable,
    ImageBackground,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import Avatar from '../../components/common/Avatar';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import { getMyReviewSummary } from '../../api/reviewApi';
import { useAuth } from '../../store/AuthProvider';
import { useI18n } from '../../i18n/LanguageProvider';
import type { ProfileStackParamList } from '../../navigation/ProfileNavigator';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import { formatTrustMeta, formatTrustRating } from '../../utils/trust';
import {
    getResolvedLocationLabel,
    hasResolvedLocation,
} from '../../utils/profileLocation';
import { formatPublicName } from '../../utils/displayName';

type Nav = NativeStackNavigationProp<ProfileStackParamList, 'ProfilePreview'>;

function getAge(dateOfBirth?: string) {
    if (!dateOfBirth) {
        return null;
    }

    const dob = new Date(dateOfBirth);
    if (Number.isNaN(dob.getTime())) {
        return null;
    }

    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const beforeBirthday =
        today.getMonth() < dob.getMonth() ||
        (today.getMonth() === dob.getMonth() &&
            today.getDate() < dob.getDate());

    if (beforeBirthday) {
        age -= 1;
    }

    return age;
}

export default function UserProfileScreen() {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const navigation = useNavigation<Nav>();
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const { t } = useI18n();
    const { data: reviewSummary } = useQuery({
        queryKey: ['myReviewSummary'],
        queryFn: getMyReviewSummary,
    });

    const trustSummary = {
        averageRating: reviewSummary?.averageRating ?? null,
        reviewCount: reviewSummary?.receivedCount ?? 0,
        completedSessions: reviewSummary?.completedSessions ?? 0,
    };
    const age = getAge(user?.dateOfBirth);
    const locationLabel =
        getResolvedLocationLabel(user?.location) || t('Location coming soon');
    const discoveryReady = !!user?.isVerified && hasResolvedLocation(user?.location);
    const profileLooksStrong =
        !!user?.profilePicture && !!user?.bio && discoveryReady;
    const bioPreview = user?.bio?.trim();
    const photos = useMemo(() => {
        const allPhotos = [
            ...(user?.profilePictures || []),
            ...(user?.profilePicture ? [user.profilePicture] : []),
        ].filter((value, index, array) => !!value && array.indexOf(value) === index);

        return allPhotos.slice(0, 5);
    }, [user?.profilePicture, user?.profilePictures]);
    const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);

    useEffect(() => {
        setSelectedPhotoIndex(0);
    }, [photos.join('|')]);

    const activePhoto = photos[selectedPhotoIndex] || user?.profilePicture || null;
    const heroContent = (
        <>
            <View
                style={[
                    styles.topBar,
                    { paddingTop: Math.max(insets.top, 14) },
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
                <View style={styles.topBadge}>
                    <Feather
                        name="eye"
                        size={12}
                        color={theme.colors.white}
                    />
                    <Text style={styles.topBadgeText}>
                        {t('Public view')}
                    </Text>
                </View>
            </View>

            <View style={styles.heroBody}>
                <Text style={styles.heroEyebrow}>
                    {t('Public view')}
                </Text>
                <View style={styles.storyRing}>
                    <Avatar
                        uri={activePhoto}
                        name={
                            user
                                ? formatPublicName(user)
                                : 'FitPartner'
                        }
                        size={100}
                    />
                </View>
                <View style={styles.heroIdentityCard}>
                    <Text style={styles.heroName}>
                        {user
                            ? `${formatPublicName(user)}${
                                  age ? `, ${age}` : ''
                              }`
                            : t('Your profile')}
                    </Text>
                    <Text style={styles.heroMeta}>
                        {locationLabel}
                    </Text>
                    <Text style={styles.heroSupport} numberOfLines={3}>
                        {bioPreview ||
                            t(
                                'Right now your bio still feels a little empty. A short, warm line about how you like to train makes a real difference.',
                            )}
                    </Text>
                    <View style={styles.heroPills}>
                        <View style={styles.heroPill}>
                            <Feather
                                name="star"
                                size={12}
                                color={theme.colors.white}
                            />
                            <Text style={styles.heroPillText}>
                                {formatTrustRating(trustSummary)}
                            </Text>
                        </View>
                        <View style={styles.heroPill}>
                            <Feather
                                name="shield"
                                size={12}
                                color={theme.colors.white}
                            />
                            <Text style={styles.heroPillText}>
                                {user?.isVerified
                                    ? t('Verified')
                                    : t('Unverified')}
                            </Text>
                        </View>
                        <View style={styles.heroPill}>
                            <Feather
                                name="zap"
                                size={12}
                                color={theme.colors.white}
                            />
                            <Text style={styles.heroPillText}>
                                {user?.fitnessLevel || 'BEGINNER'}
                            </Text>
                        </View>
                    </View>
                    {photos.length > 1 ? (
                        <View style={styles.photoRail}>
                            {photos.map((photo, index) => (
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
                                        name={
                                            user
                                                ? formatPublicName(user)
                                                : 'FitPartner'
                                        }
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
        <SafeAreaView style={styles.safe}>
            <AmbientScreenBackground variant="profile" />
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                    paddingBottom: 32,
                }}
            >
                {activePhoto ? (
                    <ImageBackground
                        source={{ uri: activePhoto }}
                        style={styles.hero}
                        resizeMode="cover"
                    >
                        <LinearGradient
                            colors={[
                                'rgba(8,14,25,0.18)',
                                'rgba(8,14,25,0.86)',
                            ]}
                            style={StyleSheet.absoluteFill}
                        />
                        {heroContent}
                    </ImageBackground>
                ) : (
                    <LinearGradient
                        colors={['#1D355F', '#16284A', '#101C32']}
                        style={styles.hero}
                    >
                        <View style={styles.heroGlowOne} />
                        <View style={styles.heroGlowTwo} />
                        {heroContent}
                    </LinearGradient>
                )}

                <View style={styles.contentWrap}>
                    <View style={styles.infoCard}>
                        <View style={styles.sectionTopRow}>
                            <View>
                                <Text style={styles.eyebrow}>
                                    {t('Profile preview')}
                                </Text>
                                <Text style={styles.cardTitle}>
                                    {t('See your profile as other people do')}
                                </Text>
                            </View>
                            <View
                                style={[
                                    styles.statusBubble,
                                    profileLooksStrong
                                        ? styles.statusBubbleStrong
                                        : styles.statusBubbleSoft,
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.statusBubbleText,
                                        profileLooksStrong
                                            ? styles.statusBubbleTextStrong
                                            : styles.statusBubbleTextSoft,
                                    ]}
                                >
                                    {profileLooksStrong ? t('Strong') : t('Almost ready')}
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.cardBody}>
                            {t(
                                'This is the version strangers see before they decide whether sending interest feels right.',
                            )}
                        </Text>
                    </View>

                    <View style={styles.signalRow}>
                        <View style={[styles.signalCard, styles.signalCardPrimary]}>
                            <Text style={styles.signalEyebrow}>
                                {t('Trust')}
                            </Text>
                            <Text style={styles.signalValue}>
                                {formatTrustRating(trustSummary)}
                            </Text>
                            <Text style={styles.signalBody}>
                                {formatTrustMeta(trustSummary)}
                            </Text>
                        </View>
                        <View style={styles.signalCard}>
                            <Text style={styles.signalEyebrow}>
                                {t('Readiness')}
                            </Text>
                            <Text style={styles.signalValue}>
                                {discoveryReady ? t('Ready') : t('Pending')}
                            </Text>
                            <Text style={styles.signalBody}>
                                {discoveryReady
                                    ? t('Nearby ready')
                                    : t('Needs location')}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.infoCard}>
                        <View style={styles.sectionTopRow}>
                            <View>
                                <Text style={styles.eyebrow}>{t('Trust')}</Text>
                                <Text style={styles.cardTitle}>
                                    {t('What builds confidence')}
                                </Text>
                            </View>
                            <View style={styles.scoreBubble}>
                                <Text style={styles.scoreText}>
                                    {formatTrustRating(trustSummary)}
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.cardBody}>
                            {formatTrustMeta(trustSummary)}
                        </Text>
                        <Text style={styles.cardHint}>
                            {t(
                                'People see your rating, completed sessions, and verification state before they decide to meet you.',
                            )}
                        </Text>
                    </View>

                    <View style={styles.infoCard}>
                        <Text style={styles.eyebrow}>{t('About you')}</Text>
                        <Text style={styles.cardTitle}>
                            {t('How your profile lands')}
                        </Text>
                        <Text style={styles.cardBody}>
                            {bioPreview ||
                                t(
                                    'Right now your bio still feels a little empty. A short, warm line about how you like to train makes a real difference.',
                                )}
                        </Text>
                    </View>

                    <View style={styles.infoCard}>
                        <Text style={styles.eyebrow}>{t('Discovery')}</Text>
                        <Text style={styles.cardTitle}>
                            {discoveryReady
                                ? t('You look ready to meet people nearby')
                                : t('A few trust signals still help')}
                        </Text>
                        <Text style={styles.cardBody}>
                            {discoveryReady
                                ? t(
                                      'Verified email, a visible area, and a real photo already make this feel much safer and more human.',
                                  )
                                : t(
                                      'The biggest lift now would be a confirmed area, a stronger bio, and a fully verified account.',
                                  )}
                        </Text>
                    </View>

                    <View style={styles.actionRow}>
                        <Pressable
                            style={styles.secondaryBtn}
                            onPress={() => navigation.goBack()}
                        >
                            <Text style={styles.secondaryBtnText}>
                                {t('Back to profile')}
                            </Text>
                        </Pressable>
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
    hero: {
        paddingHorizontal: 18,
        paddingBottom: 28,
        overflow: 'hidden',
        minHeight: 500,
        justifyContent: 'space-between',
    },
    heroGlowOne: {
        position: 'absolute',
        width: 220,
        height: 220,
        borderRadius: 110,
        backgroundColor: 'rgba(121, 175, 255, 0.18)',
        top: -54,
        right: -50,
    },
    heroGlowTwo: {
        position: 'absolute',
        width: 180,
        height: 180,
        borderRadius: 90,
        backgroundColor: 'rgba(255,255,255,0.08)',
        bottom: -40,
        left: -30,
    },
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    iconBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.14)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    topBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.14)',
    },
    topBadgeText: {
        color: theme.colors.white,
        fontSize: 12,
        fontWeight: '800',
    },
    heroBody: {
        alignItems: 'flex-start',
        paddingTop: 18,
        gap: 10,
        paddingBottom: 18,
    },
    heroEyebrow: {
        color: 'rgba(255,255,255,0.74)',
        fontSize: 12,
        fontWeight: '800',
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    heroName: {
        color: theme.colors.white,
        fontSize: 30,
        fontWeight: '900',
    },
    heroMeta: {
        color: 'rgba(255,255,255,0.82)',
        fontSize: 15,
    },
    heroSupport: {
        color: 'rgba(255,255,255,0.78)',
        fontSize: 14,
        lineHeight: 20,
        maxWidth: 330,
    },
    heroPills: {
        flexDirection: 'row',
        gap: 8,
        flexWrap: 'wrap',
        justifyContent: 'center',
        marginTop: 6,
    },
    heroPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.14)',
    },
    heroPillText: {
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
        backgroundColor: 'rgba(255,255,255,0.12)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.14)',
    },
    photoRailThumbActive: {
        backgroundColor: 'rgba(255,255,255,0.22)',
        borderColor: 'rgba(255,255,255,0.32)',
    },
    storyRing: {
        padding: 4,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.18)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.28)',
        marginTop: 8,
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
        marginTop: 14,
    },
    contentWrap: {
        marginTop: -22,
        paddingHorizontal: 16,
        paddingTop: 10,
    },
    infoCard: {
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(13,21,38,0.84)'
                : theme.colors.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor:
            theme.mode === 'dark'
                ? 'rgba(143,165,191,0.18)'
                : theme.colors.border,
        padding: 18,
        marginBottom: 12,
        ...softShadow,
    },
    eyebrow: {
        color: theme.colors.textSoft,
        fontSize: 12,
        fontWeight: '800',
        textTransform: 'uppercase',
        letterSpacing: 1,
        marginBottom: 8,
    },
    cardTitle: {
        color: theme.colors.text,
        fontSize: 20,
        fontWeight: '900',
        marginBottom: 8,
    },
    cardBody: {
        color: theme.colors.textMuted,
        fontSize: 15,
        lineHeight: 22,
    },
    cardHint: {
        color: theme.colors.textSoft,
        fontSize: 13,
        lineHeight: 19,
        marginTop: 10,
    },
    sectionTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    statusBubble: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
    },
    statusBubbleStrong: {
        backgroundColor: theme.colors.successSoft,
        borderColor: '#BFE9D7',
    },
    statusBubbleSoft: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.borderStrong,
    },
    statusBubbleText: {
        fontSize: 12,
        fontWeight: '900',
    },
    statusBubbleTextStrong: {
        color: theme.colors.success,
    },
    statusBubbleTextSoft: {
        color: theme.colors.primary,
    },
    signalRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 12,
        marginTop: -8,
    },
    signalCard: {
        flex: 1,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(13,21,38,0.82)'
                : theme.colors.surface,
        borderRadius: 20,
        borderWidth: 1,
        borderColor:
            theme.mode === 'dark'
                ? 'rgba(143,165,191,0.16)'
                : theme.colors.border,
        padding: 16,
        ...softShadow,
    },
    signalCardPrimary: {
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(9,30,40,0.88)'
                : theme.colors.primarySofter,
        borderColor:
            theme.mode === 'dark'
                ? 'rgba(47,198,243,0.22)'
                : theme.colors.borderStrong,
    },
    signalEyebrow: {
        color: theme.colors.textSoft,
        fontSize: 11,
        fontWeight: '800',
        textTransform: 'uppercase',
        letterSpacing: 0.8,
    },
    signalValue: {
        color: theme.colors.text,
        fontSize: 20,
        fontWeight: '900',
        marginTop: 8,
    },
    signalBody: {
        color: theme.colors.textMuted,
        fontSize: 13,
        lineHeight: 18,
        marginTop: 6,
    },
    scoreBubble: {
        minWidth: 70,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 18,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(18,64,89,0.72)'
                : theme.colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scoreText: {
        color: theme.colors.primary,
        fontSize: 16,
        fontWeight: '900',
    },
    actionRow: {
        paddingTop: 4,
    },
    secondaryBtn: {
        borderRadius: 18,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(13,21,38,0.82)'
                : theme.colors.surface,
        borderWidth: 1,
        borderColor:
            theme.mode === 'dark'
                ? 'rgba(143,165,191,0.16)'
                : theme.colors.border,
        paddingVertical: 15,
        alignItems: 'center',
        justifyContent: 'center',
        ...softShadow,
    },
    secondaryBtnText: {
        color: theme.colors.text,
        fontSize: 14,
        fontWeight: '900',
    },
});
