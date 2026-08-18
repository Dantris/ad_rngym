import React, { useEffect, useMemo, useState } from 'react';
import {
    SafeAreaView,
    View,
    Text,
    StyleSheet,
    Pressable,
    ScrollView,
    TextInput,
    Alert,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    updateMe,
    removeMyProfilePhotoSlot,
    uploadMyProfilePhotoSlot,
} from '../../api/userApi';
import { getMyReviewSummary } from '../../api/reviewApi';
import { useAuth } from '../../store/AuthProvider';
import Avatar from '../../components/common/Avatar';
import FloatingAccentBubble from '../../components/common/FloatingAccentBubble';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import { getAccountReadiness, getReadinessLabel } from '../../utils/account';
import { pickProfilePhoto } from '../../utils/profilePhoto';
import {
    getResolvedLocationLabel,
    getSavedResolvedLocation,
    hasResolvedLocation,
    resolveCurrentProfileLocation,
    resolveProfileLocationFromCity,
    type ResolvedProfileLocation,
} from '../../utils/profileLocation';
import { useI18n } from '../../i18n/LanguageProvider';
import type { ProfileStackParamList } from '../../navigation/ProfileNavigator';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import { formatTrustMeta, formatTrustRating } from '../../utils/trust';
import {
    ACTIVITY_TYPES,
    DISCOVERY_RADIUS_OPTIONS,
    formatActivityTypeLabel,
    getNormalizedRadiusKm,
} from '../../constants/discovery';

type Nav = NativeStackNavigationProp<ProfileStackParamList, 'ProfileHome'>;

function getProfilePictures(user?: {
    profilePicture?: string | null;
    profilePictures?: string[];
} | null) {
    if (Array.isArray(user?.profilePictures) && user.profilePictures.length > 0) {
        return user.profilePictures.slice(0, 5);
    }

    return user?.profilePicture ? [user.profilePicture] : [];
}

export default function ProfileScreen() {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const navigation = useNavigation<Nav>();
    const { user, refreshMe } = useAuth();
    const { language, t } = useI18n();
    const insets = useSafeAreaInsets();
    const queryClient = useQueryClient();
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [firstName, setFirstName] = useState(user?.firstName || '');
    const [lastName, setLastName] = useState(user?.lastName || '');
    const [fitnessLevel, setFitnessLevel] = useState(
        user?.fitnessLevel || 'BEGINNER',
    );
    const [bio, setBio] = useState(user?.bio || '');
    const [profilePictures, setProfilePictures] = useState<string[]>(
        getProfilePictures(user),
    );
    const [discoveryInterests, setDiscoveryInterests] = useState<string[]>(
        user?.interests || [],
    );
    const [discoveryRadiusKm, setDiscoveryRadiusKm] = useState(
        getNormalizedRadiusKm(user?.discoveryRadiusKm ?? 25),
    );
    const [city, setCity] = useState(user?.location?.city || '');
    const [country, setCountry] = useState(user?.location?.country || '');
    const [resolvedLocation, setResolvedLocation] =
        useState<ResolvedProfileLocation | null>(() =>
            getSavedResolvedLocation(user?.location),
        );
    const [locationMessage, setLocationMessage] = useState<string | null>(() =>
        getSavedResolvedLocation(user?.location)
            ? t('Saved area ready for discovery.')
            : null,
    );
    const [resolvingLocation, setResolvingLocation] = useState(false);
    const [updatingPhotoSlot, setUpdatingPhotoSlot] = useState<number | null>(null);
    const { data: reviewSummary } = useQuery({
        queryKey: ['myReviewSummary'],
        queryFn: getMyReviewSummary,
    });

    useEffect(() => {
        if (!user) {
            return;
        }

        setFirstName(user.firstName || '');
        setLastName(user.lastName || '');
        setFitnessLevel(user.fitnessLevel || 'BEGINNER');
        setBio(user.bio || '');
        setProfilePictures(getProfilePictures(user));
        setDiscoveryInterests(user.interests || []);
        setDiscoveryRadiusKm(
            getNormalizedRadiusKm(user.discoveryRadiusKm ?? 25),
        );
        setCity(user.location?.city || '');
        setCountry(user.location?.country || '');
        const savedLocation = getSavedResolvedLocation(user.location);
        setResolvedLocation(savedLocation);
        setLocationMessage(
            savedLocation ? t('Saved area ready for discovery.') : null,
        );
    }, [language, user]);

    const locationLabel = getResolvedLocationLabel(user?.location);
    const discoveryReady = !!user?.isVerified && hasResolvedLocation(user?.location);
    const readiness = getAccountReadiness(user);
    const profilePreferenceTypes = user?.interests || [];
    const profileDiscoveryRadiusKm = getNormalizedRadiusKm(
        user?.discoveryRadiusKm ?? 25,
    );
    const discoveryPreferenceSummary =
        profilePreferenceTypes.length > 0
            ? t('Looking for {types} within {distance} km.', {
                  types: profilePreferenceTypes
                      .map((value) => t(formatActivityTypeLabel(value)))
                      .join(', '),
                  distance: profileDiscoveryRadiusKm,
              })
            : t('Open to any session within {distance} km.', {
                  distance: profileDiscoveryRadiusKm,
              });
    const trustSummary = {
        averageRating: reviewSummary?.averageRating ?? null,
        reviewCount: reviewSummary?.receivedCount ?? 0,
        completedSessions: reviewSummary?.completedSessions ?? 0,
    };

    const markManualLocationAsDirty = (nextCity: string, nextCountry: string) => {
        if (!resolvedLocation) {
            return;
        }

        const currentCity = resolvedLocation.city?.trim().toLowerCase() || '';
        const currentCountry =
            resolvedLocation.country?.trim().toLowerCase() || '';

        if (
            nextCity.trim().toLowerCase() !== currentCity ||
            nextCountry.trim().toLowerCase() !== currentCountry
        ) {
            setResolvedLocation(null);
            setLocationMessage(null);
        }
    };

    const handleUseCurrentLocation = async () => {
        setResolvingLocation(true);
        try {
            const nextLocation = await resolveCurrentProfileLocation();
            setResolvedLocation(nextLocation);
            setCity(nextLocation.city || '');
            setCountry(nextLocation.country || '');
            setLocationMessage(t('Current area ready for discovery.'));
        } catch (e: any) {
            Alert.alert(
                t('Could not use current location'),
                e?.message ||
                    t(
                        'Please try again, or enter your city manually instead.',
                    ),
            );
        } finally {
            setResolvingLocation(false);
        }
    };

    const handleUseTypedCity = async () => {
        setResolvingLocation(true);
        try {
            const nextLocation = await resolveProfileLocationFromCity({
                city,
                country,
            });

            if (!nextLocation) {
                setResolvedLocation(null);
                setLocationMessage(null);
                return;
            }

            setResolvedLocation(nextLocation);
            setCity(nextLocation.city || city.trim());
            setCountry(nextLocation.country || country.trim());
            setLocationMessage(t('City matched and ready for discovery.'));
        } catch (e: any) {
            Alert.alert(
                t('Could not use this city'),
                e?.message ||
                    t(
                        'Try a more specific city, or use your current location.',
                    ),
            );
        } finally {
            setResolvingLocation(false);
        }
    };

    const handlePickPhotoSlot = async (slot: number) => {
        setUpdatingPhotoSlot(slot);
        try {
            const nextPhoto = await pickProfilePhoto();
            if (nextPhoto) {
                const updatedUser = await uploadMyProfilePhotoSlot(slot, nextPhoto);
                setProfilePictures(getProfilePictures(updatedUser));
                await refreshMe();
            }
        } catch (e: any) {
            Alert.alert(
                t('Could not choose photo'),
                e?.message || t('Please try another image.'),
            );
        } finally {
            setUpdatingPhotoSlot(null);
        }
    };

    const handleRemovePhotoSlot = async (slot: number) => {
        setUpdatingPhotoSlot(slot);
        try {
            const updatedUser = await removeMyProfilePhotoSlot(slot);
            setProfilePictures(getProfilePictures(updatedUser));
            await refreshMe();
        } catch (e: any) {
            Alert.alert(
                t('Could not save profile'),
                e?.message || t('Please try again in a moment.'),
            );
        } finally {
            setUpdatingPhotoSlot(null);
        }
    };

    const saveProfile = async () => {
        if (!user) {
            Alert.alert(t('Not logged in'), t('Please log in again.'));
            return;
        }

        setSaving(true);
        try {
            let location = resolvedLocation;
            if (!location && (city.trim() || country.trim())) {
                location = await resolveProfileLocationFromCity({
                    city,
                    country,
                });
            }

            await updateMe({
                firstName: firstName.trim() || undefined,
                lastName: lastName.trim() || undefined,
                fitnessLevel,
                bio: bio.trim() || undefined,
                interests: discoveryInterests,
                discoveryRadiusKm,
                ...(location ? { location } : {}),
            });
            await refreshMe();
            queryClient.invalidateQueries({ queryKey: ['matchSuggestions'] });
            setEditing(false);
        } catch (e: any) {
            Alert.alert(
                t('Could not save profile'),
                e?.message || t('Please try again in a moment.'),
            );
        } finally {
            setSaving(false);
        }
    };

    const toggleDiscoveryInterest = (activityType: string) => {
        setDiscoveryInterests((current) =>
            current.includes(activityType)
                ? current.filter((value) => value !== activityType)
                : [...current, activityType],
        );
    };

    return (
        <SafeAreaView
            style={{ flex: 1, backgroundColor: theme.colors.background }}
        >
            <AmbientScreenBackground variant="profile" />
            <ScrollView
                contentContainerStyle={{
                    padding: 16,
                    paddingTop: (insets.top || 8) + 6,
                    paddingBottom: 32,
                }}
            >
                    <View style={styles.screenHeader}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.title}>{t('Profile')}</Text>
                        <Text style={styles.screenSubtitle}>
                            {t(
                                'This is the version of you people feel before they say yes to a workout.',
                            )}
                        </Text>
                    </View>
                    <View style={styles.headerActionRow}>
                        <Pressable
                            style={styles.headerPreviewBtn}
                            onPress={() => navigation.navigate('ProfilePreview')}
                        >
                            <Feather
                                name="eye"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.headerPreviewText}>
                                {t('Preview')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={styles.headerSettingsBtn}
                            onPress={() => navigation.navigate('Settings')}
                        >
                            <Feather
                                name="settings"
                                size={18}
                                color={theme.colors.text}
                            />
                        </Pressable>
                    </View>
                </View>

                <LinearGradient
                    colors={theme.gradients.hero}
                    style={styles.banner}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <LinearGradient
                        colors={theme.gradients.halo}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.bannerGlow}
                    />
                    <View style={styles.bannerTopRow}>
                        <FloatingAccentBubble
                            label={t('Profile')}
                            icon="user"
                        />
                        <Pressable
                            style={styles.editChip}
                            onPress={() => setEditing((current) => !current)}
                        >
                            <Feather
                                name={editing ? 'x' : 'edit-3'}
                                size={14}
                                color={theme.colors.text}
                            />
                            <Text style={styles.editChipText}>
                                {editing ? t('Close') : t('Edit')}
                            </Text>
                        </Pressable>
                    </View>

                    <View style={styles.heroIdentityRow}>
                        <Avatar
                            uri={profilePictures[0] || user?.profilePicture}
                            name={
                                user
                                    ? `${user.firstName} ${user.lastName}`
                                    : 'FitPartner'
                            }
                            size={86}
                        />
                        <View style={{ flex: 1 }}>
                            <Text style={styles.name}>
                                {user
                                    ? `${user.firstName} ${user.lastName}`
                                    : 'Your Name'}
                            </Text>
                            <Text style={styles.metaLine}>
                                {user?.fitnessLevel || 'BEGINNER'} • {locationLabel}
                            </Text>
                            <Text style={styles.heroSupportLine}>
                                {user?.email || 'your@email.com'}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.heroBadgeRow}>
                        <View style={styles.heroBadge}>
                            <Feather
                                name="star"
                                size={13}
                                color={theme.colors.warning}
                            />
                            <Text style={styles.heroBadgeText}>
                                {formatTrustRating(trustSummary)}
                            </Text>
                        </View>
                        <View style={styles.heroBadge}>
                            <Feather
                                name="shield"
                                size={13}
                                color={
                                    user?.isVerified
                                        ? theme.colors.success
                                        : theme.colors.warning
                                }
                            />
                            <Text style={styles.heroBadgeText}>
                                {user?.isVerified
                                    ? t('Verified')
                                    : t('Unverified')}
                            </Text>
                        </View>
                        <View style={styles.heroBadge}>
                            <Feather
                                name="map-pin"
                                size={13}
                                color={
                                    discoveryReady
                                        ? theme.colors.success
                                        : theme.colors.warning
                                }
                            />
                            <Text style={styles.heroBadgeText}>
                                {discoveryReady
                                    ? t('Nearby ready')
                                    : t('Needs location')}
                            </Text>
                        </View>
                    </View>

                    {profilePictures.length > 1 ? (
                        <View style={styles.heroPhotoStrip}>
                            {profilePictures.slice(0, 5).map((photo, index) => (
                                <View key={`${photo}-${index}`} style={styles.heroThumbWrap}>
                                    <Avatar
                                        uri={photo}
                                        name={`${user?.firstName || ''} ${user?.lastName || ''}`}
                                        size={40}
                                    />
                                </View>
                            ))}
                        </View>
                    ) : null}
                </LinearGradient>

                <View style={styles.readinessCard}>
                    <View style={styles.cardTopRow}>
                        <View>
                            <Text style={styles.cardEyebrow}>
                                {t('Readiness')}
                            </Text>
                            <Text style={styles.cardTitleLarge}>
                                {getReadinessLabel(readiness)}
                            </Text>
                        </View>
                        <View style={styles.progressBubble}>
                            <Text style={styles.progressBubbleNumber}>
                                {readiness.completedCount}/{readiness.totalCount}
                            </Text>
                        </View>
                    </View>
                    <Text style={styles.cardBody}>
                        {discoveryReady
                            ? t(
                                  'Your profile feels complete enough to build trust quickly.',
                              )
                            : t(
                                  'A better photo, stronger bio, verified email, and clear area all make people more comfortable meeting you.',
                              )}
                    </Text>
                    <View style={styles.signalGrid}>
                        <View
                            style={[
                                styles.signalTile,
                                readiness.hasPhoto
                                    ? styles.signalTileReady
                                    : styles.signalTilePending,
                            ]}
                        >
                            <Text style={styles.signalTitle}>{t('Photo')}</Text>
                            <Text style={styles.signalValue}>
                                {readiness.hasPhoto ? t('Strong') : t('Missing')}
                            </Text>
                        </View>
                        <View
                            style={[
                                styles.signalTile,
                                readiness.hasBio
                                    ? styles.signalTileReady
                                    : styles.signalTilePending,
                            ]}
                        >
                            <Text style={styles.signalTitle}>{t('Bio')}</Text>
                            <Text style={styles.signalValue}>
                                {readiness.hasBio ? t('Ready') : t('Thin')}
                            </Text>
                        </View>
                        <View
                            style={[
                                styles.signalTile,
                                user?.isVerified
                                    ? styles.signalTileReady
                                    : styles.signalTilePending,
                            ]}
                        >
                            <Text style={styles.signalTitle}>{t('Email')}</Text>
                            <Text style={styles.signalValue}>
                                {user?.isVerified
                                    ? t('Verified')
                                    : t('Pending')}
                            </Text>
                        </View>
                        <View
                            style={[
                                styles.signalTile,
                                discoveryReady
                                    ? styles.signalTileReady
                                    : styles.signalTilePending,
                            ]}
                        >
                            <Text style={styles.signalTitle}>{t('Area')}</Text>
                            <Text style={styles.signalValue}>
                                {discoveryReady ? t('Live') : t('Needs setup')}
                            </Text>
                        </View>
                    </View>
                </View>

                <View style={styles.infoCard}>
                    <View style={styles.trustHeader}>
                        <View>
                            <Text style={styles.cardEyebrow}>{t('Trust')}</Text>
                            <Text style={styles.cardTitle}>
                                {t('Why people say yes')}
                            </Text>
                        </View>
                        <View style={styles.trustBadge}>
                            <Feather
                                name="star"
                                size={14}
                                color={theme.colors.warning}
                            />
                            <Text style={styles.trustBadgeText}>
                                {formatTrustRating(trustSummary)}
                            </Text>
                        </View>
                    </View>
                    <Text style={styles.cardBody}>
                        {formatTrustMeta(trustSummary)}
                    </Text>
                    <Text style={styles.cardHint}>
                        {reviewSummary?.receivedCount
                            ? t(
                                  'This is the signal other people will see when deciding whether to train with you.',
                              )
                            : t(
                                  'Complete sessions and leave partner reviews to build your public trust profile.',
                              )}
                    </Text>
                </View>

                <View style={styles.infoCard}>
                    <Text style={styles.cardEyebrow}>{t('About you')}</Text>
                    <Text style={styles.cardTitle}>{t('Your vibe')}</Text>
                    <Text style={styles.cardBody}>
                        {user?.bio ||
                            t(
                                'Complete your profile to stand out and attract the right training partner.',
                            )}
                    </Text>
                </View>

                <View style={styles.infoCard}>
                    <Text style={styles.cardEyebrow}>
                        {t('Discovery preferences')}
                    </Text>
                    <Text style={styles.cardTitle}>
                        {t('What you want to see')}
                    </Text>
                    <Text style={styles.cardBody}>
                        {discoveryPreferenceSummary}
                    </Text>
                    <View style={styles.preferenceChipWrap}>
                        {profilePreferenceTypes.length > 0 ? (
                            profilePreferenceTypes.map((activityType) => (
                                <View
                                    key={activityType}
                                    style={styles.preferenceStaticChip}
                                >
                                    <Text
                                        style={styles.preferenceStaticChipText}
                                    >
                                        {t(
                                            formatActivityTypeLabel(activityType),
                                        )}
                                    </Text>
                                </View>
                            ))
                        ) : (
                            <View style={styles.preferenceStaticChip}>
                                <Text style={styles.preferenceStaticChipText}>
                                    {t('Open to any activity')}
                                </Text>
                            </View>
                        )}
                        <View style={styles.preferenceStaticChip}>
                            <Text style={styles.preferenceStaticChipText}>
                                {t('{distance} km', {
                                    distance: profileDiscoveryRadiusKm,
                                })}
                            </Text>
                        </View>
                    </View>
                </View>

                <View style={styles.infoCard}>
                    <View style={styles.settingsHeader}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.cardEyebrow}>{t('Public view')}</Text>
                            <Text style={styles.cardTitle}>
                                {t('See your profile as other people do')}
                            </Text>
                            <Text style={styles.cardBody}>
                                {t(
                                    'Open a clean preview of the version people react to before they send interest.',
                                )}
                            </Text>
                        </View>
                        <Pressable
                            style={styles.settingsPill}
                            onPress={() => navigation.navigate('ProfilePreview')}
                        >
                            <Text style={styles.settingsPillText}>
                                {t('Preview')}
                            </Text>
                        </Pressable>
                    </View>
                </View>

                <View style={styles.infoCard}>
                    <View style={styles.settingsHeader}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.cardEyebrow}>{t('Controls')}</Text>
                            <Text style={styles.cardTitle}>
                                {t('App & account')}
                            </Text>
                            <Text style={styles.cardBody}>
                                {t(
                                    'Verification, notifications, sign out, password changes, and account removal all live there now.',
                                )}
                            </Text>
                        </View>
                        <Pressable
                            style={styles.settingsPill}
                            onPress={() => navigation.navigate('Settings')}
                        >
                            <Text style={styles.settingsPillText}>
                                {t('Open')}
                            </Text>
                        </Pressable>
                    </View>
                    <View style={styles.settingsList}>
                        <View style={styles.settingsRow}>
                            <Feather
                                name="shield"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.settingsRowText}>
                                {t('Email verification and account safety')}
                            </Text>
                        </View>
                        <View style={styles.settingsRow}>
                            <Feather
                                name="bell"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.settingsRowText}>
                                {t('Push notification checks and app controls')}
                            </Text>
                        </View>
                        <View style={styles.settingsRow}>
                            <Feather
                                name="lock"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.settingsRowText}>
                                {t('Password changes and account deletion')}
                            </Text>
                        </View>
                    </View>
                </View>

                <View style={styles.infoCard}>
                    <Text style={styles.cardEyebrow}>
                        {t('Decision moment')}
                    </Text>
                    <Text style={styles.cardTitle}>
                        {t('What people feel first')}
                    </Text>
                    <Text style={styles.cardBody}>
                        {t(
                            'A strong photo, a calm bio, a clear location, and a real trust trail do more than extra features ever will. This is the page that makes someone feel safe saying yes.',
                        )}
                    </Text>
                </View>

                {editing ? (
                    <View style={styles.formCard}>
                        <Text style={styles.cardEyebrow}>{t('Edit')}</Text>
                        <Text style={styles.cardTitle}>
                            {t('Shape your first impression')}
                        </Text>
                        <View style={styles.photoSectionHeader}>
                            <Text style={styles.photoSectionTitle}>
                                {t('Photos')}
                            </Text>
                            <Text style={styles.photoSectionHint}>
                                {t('Up to 5 photos. The first one becomes your main photo.')}
                            </Text>
                        </View>
                        <View style={styles.photoGrid}>
                            {Array.from({ length: 5 }).map((_, slot) => {
                                const photo = profilePictures[slot] || null;
                                const isUpdating = updatingPhotoSlot === slot;

                                return (
                                    <View key={slot} style={styles.photoSlotWrap}>
                                        <Pressable
                                            style={[
                                                styles.photoSlot,
                                                photo
                                                    ? styles.photoSlotFilled
                                                    : styles.photoSlotEmpty,
                                            ]}
                                            onPress={() => handlePickPhotoSlot(slot)}
                                            disabled={isUpdating}
                                        >
                                            {photo ? (
                                                <Avatar
                                                    uri={photo}
                                                    name={`${firstName} ${lastName}`}
                                                    size={72}
                                                />
                                            ) : (
                                                <View style={styles.photoSlotEmptyInner}>
                                                    {isUpdating ? (
                                                        <Text style={styles.photoSlotLabel}>
                                                            {t('Opening photos...')}
                                                        </Text>
                                                    ) : (
                                                        <>
                                                            <Feather
                                                                name="plus"
                                                                size={18}
                                                                color={theme.colors.primary}
                                                            />
                                                            <Text style={styles.photoSlotLabel}>
                                                                {t('Add photo')}
                                                            </Text>
                                                        </>
                                                    )}
                                                </View>
                                            )}
                                        </Pressable>
                                        <View style={styles.photoSlotMetaRow}>
                                            <Text style={styles.photoSlotMetaText}>
                                                {slot === 0
                                                    ? t('Main photo')
                                                    : t('Photo {count}', {
                                                          count: slot + 1,
                                                      })}
                                            </Text>
                                            {photo ? (
                                                <Pressable
                                                    onPress={() =>
                                                        handleRemovePhotoSlot(slot)
                                                    }
                                                    disabled={isUpdating}
                                                >
                                                    <Text style={styles.photoSlotRemoveText}>
                                                        {t('Remove')}
                                                    </Text>
                                                </Pressable>
                                            ) : null}
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                        <TextInput
                            style={styles.input}
                            placeholder={t('First name')}
                            value={firstName}
                            onChangeText={setFirstName}
                        />
                        <TextInput
                            style={styles.input}
                            placeholder={t('Last name')}
                            value={lastName}
                            onChangeText={setLastName}
                        />
                        <TextInput
                            style={styles.input}
                            placeholder={t('Training level')}
                            value={fitnessLevel}
                            onChangeText={setFitnessLevel}
                            autoCapitalize="characters"
                        />
                        <TextInput
                            style={[styles.input, styles.textArea]}
                            placeholder={t('Bio')}
                            value={bio}
                            onChangeText={setBio}
                            multiline
                            textAlignVertical="top"
                        />
                        <TextInput
                            style={styles.input}
                            placeholder={t('City')}
                            value={city}
                            onChangeText={(nextCity) => {
                                markManualLocationAsDirty(nextCity, country);
                                setCity(nextCity);
                            }}
                        />
                        <TextInput
                            style={styles.input}
                            placeholder={t('Country or region (optional)')}
                            value={country}
                            onChangeText={(nextCountry) => {
                                markManualLocationAsDirty(city, nextCountry);
                                setCountry(nextCountry);
                            }}
                        />
                        <Text style={styles.locationHelper}>
                            {t(
                                'Use your current area, or just type your city and we will turn it into a nearby discovery area automatically.',
                            )}
                        </Text>
                        <Pressable
                            style={[
                                styles.locationBtn,
                                resolvingLocation && styles.locationBtnDisabled,
                            ]}
                            onPress={handleUseCurrentLocation}
                            disabled={resolvingLocation}
                        >
                            <Feather
                                name="navigation"
                                size={16}
                                color={theme.colors.white}
                            />
                            <Text style={styles.locationBtnText}>
                                {resolvingLocation
                                    ? t('Finding your area...')
                                    : t('Use current area')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={[
                                styles.locationGhostBtn,
                                (!city.trim() || resolvingLocation) &&
                                    styles.locationBtnDisabled,
                            ]}
                            onPress={handleUseTypedCity}
                            disabled={!city.trim() || resolvingLocation}
                        >
                            <Feather
                                name="map-pin"
                                size={16}
                                color={theme.colors.textMuted}
                            />
                            <Text style={styles.locationGhostBtnText}>
                                {t('Use this city')}
                            </Text>
                        </Pressable>
                        {resolvedLocation ? (
                            <View style={styles.locationPreview}>
                                <Feather
                                    name="check-circle"
                                    size={16}
                                    color={theme.colors.primary}
                                />
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.locationPreviewTitle}>
                                        {getResolvedLocationLabel(resolvedLocation)}
                                    </Text>
                                    <Text style={styles.locationPreviewText}>
                                        {locationMessage ||
                                            t(
                                                'Location ready for nearby discovery.',
                                            )}
                                    </Text>
                                </View>
                            </View>
                        ) : (
                            <Text style={styles.locationPreviewText}>
                                {t(
                                    'You can also leave this blank for now and come back later.',
                                )}
                            </Text>
                        )}

                        <View style={styles.preferenceEditorSection}>
                            <Text style={styles.photoSectionTitle}>
                                {t('Discovery preferences')}
                            </Text>
                            <Text style={styles.photoSectionHint}>
                                {t(
                                    'Choose what you want to see in discovery, and how far you are willing to travel.',
                                )}
                            </Text>
                            <View style={styles.preferenceChipWrap}>
                                <Pressable
                                    style={[
                                        styles.preferenceChip,
                                        discoveryInterests.length === 0 &&
                                            styles.preferenceChipActive,
                                    ]}
                                    onPress={() => setDiscoveryInterests([])}
                                >
                                    <Text
                                        style={[
                                            styles.preferenceChipText,
                                            discoveryInterests.length === 0 &&
                                                styles.preferenceChipTextActive,
                                        ]}
                                    >
                                        {t('Open to any activity')}
                                    </Text>
                                </Pressable>
                                {ACTIVITY_TYPES.map((activityType) => {
                                    const active =
                                        discoveryInterests.includes(
                                            activityType,
                                        );
                                    return (
                                        <Pressable
                                            key={activityType}
                                            style={[
                                                styles.preferenceChip,
                                                active &&
                                                    styles.preferenceChipActive,
                                            ]}
                                            onPress={() =>
                                                toggleDiscoveryInterest(
                                                    activityType,
                                                )
                                            }
                                        >
                                            <Text
                                                style={[
                                                    styles.preferenceChipText,
                                                    active &&
                                                        styles.preferenceChipTextActive,
                                                ]}
                                            >
                                                {t(
                                                    formatActivityTypeLabel(
                                                        activityType,
                                                    ),
                                                )}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>

                            <Text
                                style={[
                                    styles.fieldLabel,
                                    styles.preferenceDistanceLabel,
                                ]}
                            >
                                {t('Preferred radius')}
                            </Text>
                            <View style={styles.preferenceChipWrap}>
                                {DISCOVERY_RADIUS_OPTIONS.map((option) => {
                                    const active = discoveryRadiusKm === option;
                                    return (
                                        <Pressable
                                            key={option}
                                            style={[
                                                styles.preferenceChip,
                                                active &&
                                                    styles.preferenceChipActive,
                                            ]}
                                            onPress={() =>
                                                setDiscoveryRadiusKm(option)
                                            }
                                        >
                                            <Text
                                                style={[
                                                    styles.preferenceChipText,
                                                    active &&
                                                        styles.preferenceChipTextActive,
                                                ]}
                                            >
                                                {t('{distance} km', {
                                                    distance: option,
                                                })}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                            <Text style={styles.locationHelper}>
                                {t(
                                    'Discovery will stay inside this distance, and people outside that radius will not appear for you.',
                                )}
                            </Text>
                        </View>

                        <Pressable
                            style={[
                                styles.primaryBtn,
                                saving && styles.primaryBtnDisabled,
                            ]}
                            onPress={saveProfile}
                            disabled={saving}
                        >
                            <LinearGradient
                                colors={theme.gradients.primary}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={styles.primaryFill}
                            >
                                <Text style={styles.primaryText}>
                                    {saving ? t('Saving...') : t('Save profile')}
                                </Text>
                            </LinearGradient>
                        </Pressable>
                    </View>
                ) : (
                    <Pressable
                        style={styles.primaryBtn}
                        onPress={() => setEditing(true)}
                    >
                        <LinearGradient
                            colors={theme.gradients.primary}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.primaryFill}
                        >
                            <Text style={styles.primaryText}>
                                {t('Edit Profile')}
                            </Text>
                        </LinearGradient>
                    </Pressable>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    screenHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        marginBottom: 14,
    },
    headerActionRow: {
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
    },
    title: { color: theme.colors.text, fontSize: 28, fontWeight: '900' },
    screenSubtitle: {
        color: theme.colors.textSoft,
        lineHeight: 20,
        marginTop: 4,
    },
    headerSettingsBtn: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        ...softShadow,
    },
    headerPreviewBtn: {
        height: 42,
        borderRadius: 21,
        backgroundColor: theme.colors.primarySoft,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        ...softShadow,
    },
    headerPreviewText: {
        color: theme.colors.primary,
        fontWeight: '800',
        fontSize: 12,
    },
    banner: {
        borderRadius: 28,
        padding: 18,
        marginBottom: 18,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...softShadow,
    },
    bannerGlow: {
        ...StyleSheet.absoluteFillObject,
        opacity: 1,
        transform: [{ scale: 1.08 }],
    },
    bannerTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 18,
    },
    sectionChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.86)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.92)',
    },
    sectionChipText: {
        color: theme.colors.primary,
        fontWeight: '800',
        fontSize: 12,
    },
    editChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.78)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.86)',
    },
    editChipText: {
        color: theme.colors.text,
        fontWeight: '800',
        fontSize: 12,
    },
    heroIdentityRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    name: { color: theme.colors.text, fontSize: 26, fontWeight: '900' },
    metaLine: {
        color: theme.colors.textMuted,
        marginTop: 6,
        fontSize: 14,
        fontWeight: '700',
    },
    heroSupportLine: {
        color: theme.colors.textSoft,
        marginTop: 6,
        fontSize: 13,
    },
    heroBadgeRow: {
        flexDirection: 'row',
        gap: 8,
        flexWrap: 'wrap',
        marginTop: 18,
    },
    heroPhotoStrip: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 14,
    },
    heroThumbWrap: {
        borderRadius: 16,
        padding: 2,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(255,255,255,0.14)'
                : 'rgba(255,255,255,0.7)',
        borderWidth: 1,
        borderColor:
            theme.mode === 'dark'
                ? 'rgba(255,255,255,0.18)'
                : 'rgba(255,255,255,0.86)',
    },
    heroBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 999,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(255,255,255,0.14)'
                : 'rgba(255,255,255,0.82)',
        borderWidth: 1,
        borderColor:
            theme.mode === 'dark'
                ? 'rgba(255,255,255,0.18)'
                : 'rgba(255,255,255,0.92)',
    },
    heroBadgeText: {
        color:
            theme.mode === 'dark'
                ? theme.colors.white
                : theme.colors.text,
        fontWeight: '800',
        fontSize: 12,
    },
    readinessCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
        marginBottom: 14,
        ...softShadow,
    },
    cardTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 12,
        alignItems: 'center',
        marginBottom: 10,
    },
    cardEyebrow: {
        color: theme.colors.primary,
        fontWeight: '900',
        letterSpacing: 0.8,
        fontSize: 12,
        marginBottom: 4,
        textTransform: 'uppercase',
    },
    cardTitleLarge: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 22,
    },
    progressBubble: {
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 18,
        backgroundColor: theme.colors.primarySoft,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
    },
    progressBubbleNumber: {
        color: theme.colors.primary,
        fontWeight: '900',
        fontSize: 13,
    },
    signalGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginTop: 14,
    },
    signalTile: {
        width: '47%',
        minWidth: 132,
        borderRadius: 18,
        paddingHorizontal: 12,
        paddingVertical: 13,
        borderWidth: 1,
    },
    signalTileReady: {
        backgroundColor: theme.colors.successSoft,
        borderColor: '#BFE9D7',
    },
    signalTilePending: {
        backgroundColor: theme.colors.warningSoft,
        borderColor: '#F1D2A1',
    },
    signalTitle: {
        color: theme.colors.textSoft,
        fontWeight: '700',
        fontSize: 12,
        marginBottom: 6,
    },
    signalValue: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 14,
    },
    infoCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
        marginBottom: 14,
        ...softShadow,
    },
    formCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
        marginBottom: 14,
        ...softShadow,
    },
    cardTitle: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 20,
        marginBottom: 8,
    },
    cardBody: { color: theme.colors.textMuted, lineHeight: 20 },
    cardHint: { color: theme.colors.textSoft, lineHeight: 20, marginTop: 10 },
    settingsHeader: {
        flexDirection: 'row',
        gap: 12,
        alignItems: 'flex-start',
    },
    settingsPill: {
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 999,
        backgroundColor: theme.colors.primarySoft,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
    },
    settingsPillText: {
        color: theme.colors.primary,
        fontWeight: '800',
    },
    settingsList: {
        gap: 10,
        marginTop: 16,
    },
    settingsRow: {
        flexDirection: 'row',
        gap: 10,
        alignItems: 'center',
        paddingVertical: 4,
    },
    settingsRowText: {
        flex: 1,
        color: theme.colors.textMuted,
        lineHeight: 19,
    },
    trustHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 12,
    },
    trustBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: theme.colors.warningSoft,
        borderWidth: 1,
        borderColor: '#F1D2A1',
    },
    trustBadgeText: {
        color: theme.colors.text,
        fontWeight: '800',
        fontSize: 12,
    },
    input: {
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 16,
        paddingHorizontal: 14,
        paddingVertical: 12,
        marginBottom: 12,
        color: theme.colors.text,
        backgroundColor: theme.colors.surfaceAlt,
    },
    fieldLabel: {
        color: theme.colors.textMuted,
        fontSize: 13,
        fontWeight: '800',
        marginBottom: 8,
    },
    photoSectionHeader: {
        marginBottom: 14,
    },
    photoSectionTitle: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 16,
    },
    photoSectionHint: {
        color: theme.colors.textSoft,
        marginTop: 6,
        lineHeight: 19,
    },
    preferenceEditorSection: {
        marginTop: 6,
        marginBottom: 4,
    },
    preferenceChipWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 12,
    },
    preferenceChip: {
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
    },
    preferenceChipActive: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.borderStrong,
    },
    preferenceChipText: {
        color: theme.colors.textMuted,
        fontWeight: '800',
        fontSize: 12,
    },
    preferenceChipTextActive: {
        color: theme.colors.primary,
    },
    preferenceStaticChip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: theme.colors.primarySoft,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
    },
    preferenceStaticChipText: {
        color: theme.colors.primary,
        fontWeight: '800',
        fontSize: 12,
    },
    preferenceDistanceLabel: {
        marginTop: 16,
    },
    photoGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 18,
    },
    photoSlotWrap: {
        width: '31%',
        minWidth: 92,
    },
    photoSlot: {
        height: 102,
        borderRadius: 20,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
    },
    photoSlotFilled: {
        backgroundColor: theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    photoSlotEmpty: {
        backgroundColor: theme.colors.primarySofter,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        borderStyle: 'dashed',
    },
    photoSlotEmptyInner: {
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingHorizontal: 8,
    },
    photoSlotLabel: {
        color: theme.colors.primary,
        fontWeight: '800',
        fontSize: 12,
        textAlign: 'center',
    },
    photoSlotMetaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        marginTop: 8,
    },
    photoSlotMetaText: {
        color: theme.colors.textSoft,
        fontSize: 11,
        fontWeight: '800',
        flex: 1,
    },
    photoSlotRemoveText: {
        color: theme.colors.danger,
        fontWeight: '800',
        fontSize: 11,
    },
    textArea: {
        minHeight: 108,
    },
    locationHelper: {
        color: theme.colors.textSoft,
        lineHeight: 19,
        marginTop: -2,
        marginBottom: 12,
    },
    locationBtn: {
        marginBottom: 10,
        alignSelf: 'flex-start',
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 13,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
        ...softShadow,
    },
    locationBtnText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
    locationGhostBtn: {
        marginBottom: 12,
        alignSelf: 'flex-start',
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 13,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
    },
    locationGhostBtnText: {
        color: theme.colors.textMuted,
        fontWeight: '800',
    },
    locationBtnDisabled: {
        opacity: 0.6,
    },
    locationPreview: {
        flexDirection: 'row',
        gap: 10,
        alignItems: 'flex-start',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        backgroundColor: theme.colors.primarySoft,
        padding: 14,
        marginBottom: 12,
    },
    locationPreviewTitle: {
        color: theme.colors.text,
        fontWeight: '800',
        marginBottom: 4,
    },
    locationPreviewText: {
        color: theme.colors.textMuted,
        lineHeight: 18,
    },
    primaryBtn: { borderRadius: 18, overflow: 'hidden', marginBottom: 12 },
    primaryFill: { paddingVertical: 16, alignItems: 'center' },
    primaryText: {
        color: theme.colors.white,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    primaryBtnDisabled: { opacity: 0.65 },
});
