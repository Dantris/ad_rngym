import React, { useEffect, useMemo, useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
    removeMyProfilePicture,
    updateMe,
    uploadMyProfilePicture,
} from '../../api/userApi';
import { trackTelemetryEvent } from '../../api/telemetryApi';
import { useAuth } from '../../store/AuthProvider';
import VerificationStatusCard from '../../components/account/VerificationStatusCard';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import Avatar from '../../components/common/Avatar';
import { useI18n } from '../../i18n/LanguageProvider';
import { getAccountReadiness } from '../../utils/account';
import { pickProfilePhoto } from '../../utils/profilePhoto';
import {
    getResolvedLocationLabel,
    getSavedResolvedLocation,
    resolveCurrentProfileLocation,
    resolveProfileLocationFromCity,
    type ResolvedProfileLocation,
} from '../../utils/profileLocation';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';

const FITNESS_LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

type Props = {
    onDone: () => void | Promise<void>;
};

export default function OnboardingScreen({ onDone }: Props) {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { user, refreshMe } = useAuth();
    const { language, t } = useI18n();
    const [selectedLevel, setSelectedLevel] = useState(
        user?.fitnessLevel || 'BEGINNER',
    );
    const [bio, setBio] = useState(user?.bio || '');
    const [city, setCity] = useState(user?.location?.city || '');
    const [country, setCountry] = useState(user?.location?.country || '');
    const [profilePicture, setProfilePicture] = useState<string | null>(
        user?.profilePicture || null,
    );
    const [resolvedLocation, setResolvedLocation] =
        useState<ResolvedProfileLocation | null>(() =>
            getSavedResolvedLocation(user?.location),
        );
    const [locationMessage, setLocationMessage] = useState<string | null>(() =>
        getSavedResolvedLocation(user?.location)
            ? t('Saved area ready for discovery.')
            : null,
    );
    const [loading, setLoading] = useState(false);
    const [resolvingLocation, setResolvingLocation] = useState(false);
    const [pickingPhoto, setPickingPhoto] = useState(false);

    useEffect(() => {
        if (!user) {
            return;
        }

        const savedLocation = getSavedResolvedLocation(user.location);
        setSelectedLevel(user.fitnessLevel || 'BEGINNER');
        setBio(user.bio || '');
        setCity(user.location?.city || '');
        setCountry(user.location?.country || '');
        setProfilePicture(user.profilePicture || null);
        setResolvedLocation(savedLocation);
        setLocationMessage(
            savedLocation ? t('Saved area ready for discovery.') : null,
        );
    }, [language, user]);

    const readiness = getAccountReadiness({
        ...user,
        bio,
        location: resolvedLocation || user?.location,
        profilePicture,
        isVerified: user?.isVerified || false,
    } as typeof user);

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

    const handlePickPhoto = async () => {
        setPickingPhoto(true);
        try {
            const nextPhoto = await pickProfilePhoto();
            if (nextPhoto) {
                setProfilePicture(nextPhoto);
            }
        } catch (e: any) {
            Alert.alert(
                t('Could not choose photo'),
                e?.message || t('Please try another image.'),
            );
        } finally {
            setPickingPhoto(false);
        }
    };

    const handleUseCurrentLocation = async () => {
        setResolvingLocation(true);
        try {
            const nextLocation = await resolveCurrentProfileLocation();
            setResolvedLocation(nextLocation);
            setCity(nextLocation.city || '');
            setCountry(nextLocation.country || '');
            setLocationMessage(t('Current area locked in for discovery.'));
        } catch (e: any) {
            Alert.alert(
                t('Could not use current location'),
                e?.message ||
                    t('Please try again, or enter your city manually instead.'),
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
                    t('Try a more specific city, or use your current location.'),
            );
        } finally {
            setResolvingLocation(false);
        }
    };

    const handleContinue = async () => {
        if (!user) {
            Alert.alert(t('Not logged in'), t('Please log in again.'));
            return;
        }

        if (bio.trim().length < 12) {
            Alert.alert(
                t('Add a short bio'),
                t(
                    'Tell people a little about what kind of training partner you are looking for.',
                ),
            );
            return;
        }

        let nextLocation = resolvedLocation;
        if (!nextLocation && (city.trim() || country.trim())) {
            nextLocation = await resolveProfileLocationFromCity({
                city,
                country,
            });
        }

        if (!nextLocation) {
            Alert.alert(
                t('Add your training area'),
                t(
                    'Use your current location or confirm your city so nearby discovery works properly.',
                ),
            );
            return;
        }

        setLoading(true);
        try {
            let nextProfilePicture = user?.profilePicture || null;
            if (profilePicture?.startsWith('data:image/')) {
                const uploadedUser = await uploadMyProfilePicture(profilePicture);
                nextProfilePicture = uploadedUser.profilePicture || null;
            } else if (!profilePicture && user?.profilePicture) {
                const updatedUser = await removeMyProfilePicture();
                nextProfilePicture = updatedUser.profilePicture || null;
            } else if (profilePicture) {
                nextProfilePicture = profilePicture;
            }

            await updateMe({
                fitnessLevel: selectedLevel,
                bio: bio.trim(),
                location: nextLocation,
                ...(nextProfilePicture ? { profilePicture: nextProfilePicture } : {}),
            });
            await refreshMe();
            void trackTelemetryEvent({
                eventType: 'onboarding_completed',
                metadata: {
                    hasPhoto: Boolean(nextProfilePicture),
                    completedCount: readiness.completedCount,
                    totalCount: readiness.totalCount,
                },
            });
            await onDone();
        } catch (e: any) {
            Alert.alert(
                t('Could not save setup'),
                e?.message || t('Please try again in a moment.'),
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.safe}>
            <AmbientScreenBackground variant="auth" />
            <KeyboardAvoidingView
                style={styles.keyboard}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    contentContainerStyle={styles.container}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    showsVerticalScrollIndicator={false}
                >
            <LinearGradient colors={theme.gradients.hero} style={styles.hero}>
                <Text style={styles.kicker}>{t('Account setup')}</Text>
                <Text style={styles.title}>
                    {t('Let’s make your profile feel real')}
                </Text>
                <Text style={styles.subtitle}>
                    {t(
                        'A strong first profile gets better matches and makes strangers more comfortable saying yes.',
                    )}
                </Text>
                <View style={styles.progressPill}>
                    <Text style={styles.progressText}>
                        {t('{completed}/{total} trust signals ready', {
                            completed: readiness.completedCount,
                            total: readiness.totalCount,
                        })}
                    </Text>
                </View>
            </LinearGradient>

            <View style={styles.card}>
                <Text style={styles.sectionTitle}>{t('Profile photo')}</Text>
                <Text style={styles.sectionHelp}>
                    {t(
                        'Optional for now, but highly recommended. People trust real profiles much more quickly.',
                    )}
                </Text>
                <View style={styles.photoRow}>
                    <Avatar
                        uri={profilePicture}
                        name={`${user?.firstName || ''} ${user?.lastName || ''}`}
                        size={88}
                    />
                    <View style={{ flex: 1 }}>
                        <Pressable
                            style={styles.secondaryBtn}
                            onPress={handlePickPhoto}
                            disabled={pickingPhoto}
                        >
                            <Feather
                                name="image"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.secondaryBtnText}>
                                {pickingPhoto
                                    ? t('Opening photos...')
                                    : t('Choose photo')}
                            </Text>
                        </Pressable>
                        {profilePicture ? (
                            <Pressable
                                style={styles.clearBtn}
                                onPress={() => setProfilePicture(null)}
                            >
                                <Text style={styles.clearBtnText}>
                                    {t('Remove photo')}
                                </Text>
                            </Pressable>
                        ) : null}
                    </View>
                </View>
            </View>

            <VerificationStatusCard
                isVerified={!!user?.isVerified}
                onVerified={refreshMe}
            />

            <View style={styles.card}>
                <Text style={styles.sectionTitle}>{t('Training level')}</Text>
                <View style={styles.levelRow}>
                    {FITNESS_LEVELS.map((lvl) => (
                        <Pressable
                            key={lvl}
                            style={[
                                styles.levelChip,
                                selectedLevel === lvl && styles.levelChipSelected,
                            ]}
                            onPress={() => setSelectedLevel(lvl)}
                        >
                            <Text
                                style={[
                                    styles.levelText,
                                    selectedLevel === lvl &&
                                        styles.levelTextSelected,
                                ]}
                            >
                                {t(lvl)}
                            </Text>
                        </Pressable>
                    ))}
                </View>
            </View>

            <View style={styles.card}>
                <Text style={styles.sectionTitle}>{t('Short bio')}</Text>
                <Text style={styles.sectionHelp}>
                    {t(
                        'Keep it simple. What do you like training, and what kind of partner are you hoping to meet?',
                    )}
                </Text>
                <TextInput
                    style={[styles.input, styles.textArea]}
                    multiline
                    placeholderTextColor={theme.colors.textSoft}
                    placeholder={t(
                        'Looking for someone consistent for strength sessions after work...',
                    )}
                    value={bio}
                    onChangeText={setBio}
                    textAlignVertical="top"
                />
                <Text style={styles.fieldHint}>
                    {t(
                        'Aim for at least 12 characters so people know who they are meeting.',
                    )}
                </Text>
            </View>

            <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                    {t('Where do you train?')}
                </Text>
                <Text style={styles.sectionHelp}>
                    {t(
                        'Use your current area for the best results, or set your city manually.',
                    )}
                </Text>

                <Pressable
                    style={[
                        styles.primaryInlineBtn,
                        resolvingLocation && styles.btnDisabled,
                    ]}
                    onPress={handleUseCurrentLocation}
                    disabled={resolvingLocation}
                >
                    <Feather name="navigation" size={16} color={theme.colors.white} />
                    <Text style={styles.primaryInlineBtnText}>
                        {resolvingLocation
                            ? t('Finding your area...')
                            : t('Use my current location')}
                    </Text>
                </Pressable>

                <View style={styles.dividerRow}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerText}>{t('or')}</Text>
                    <View style={styles.dividerLine} />
                </View>

                <TextInput
                    style={styles.input}
                    placeholderTextColor={theme.colors.textSoft}
                    placeholder={t('City')}
                    value={city}
                    onChangeText={(nextCity) => {
                        markManualLocationAsDirty(nextCity, country);
                        setCity(nextCity);
                    }}
                />
                <TextInput
                    style={styles.input}
                    placeholderTextColor={theme.colors.textSoft}
                    placeholder={t('Country or region (optional)')}
                    value={country}
                    onChangeText={(nextCountry) => {
                        markManualLocationAsDirty(city, nextCountry);
                        setCountry(nextCountry);
                    }}
                />

                <Pressable
                    style={[
                        styles.secondaryBtn,
                        (!city.trim() || resolvingLocation) && styles.btnDisabled,
                    ]}
                    onPress={handleUseTypedCity}
                    disabled={!city.trim() || resolvingLocation}
                >
                    <Feather name="map-pin" size={16} color={theme.colors.primary} />
                    <Text style={styles.secondaryBtnText}>
                        {t('Use this city')}
                    </Text>
                </Pressable>

                {resolvedLocation ? (
                    <View style={styles.locationPreview}>
                        <View style={styles.locationIconWrap}>
                            <Feather
                                name="check"
                                size={14}
                                color={theme.colors.success}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.locationPreviewTitle}>
                                {getResolvedLocationLabel(resolvedLocation)}
                            </Text>
                            <Text style={styles.locationPreviewText}>
                                {locationMessage ||
                                    t('Area ready for nearby discovery.')}
                            </Text>
                        </View>
                    </View>
                ) : (
                    <Text style={styles.fieldHint}>
                        {t('Discovery works best once your area is confirmed.')}
                    </Text>
                )}
            </View>

            <Pressable
                style={({ pressed }) => [
                    styles.continueBtn,
                    pressed && !loading && styles.btnPressed,
                    loading && styles.btnDisabled,
                ]}
                onPress={handleContinue}
                disabled={loading}
            >
                <Text style={styles.continueBtnText}>
                    {loading
                        ? t('Saving your setup...')
                        : t('Finish setup')}
                </Text>
            </Pressable>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    safe: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    keyboard: {
        flex: 1,
    },
    container: {
        flexGrow: 1,
        paddingHorizontal: 18,
        paddingTop: 12,
        paddingBottom: 24,
        gap: 14,
    },
    hero: {
        borderRadius: 28,
        padding: 22,
        ...softShadow,
    },
    kicker: {
        color: theme.colors.primary,
        fontWeight: '800',
        letterSpacing: 0.6,
        textTransform: 'uppercase',
        marginBottom: 10,
        fontSize: 12,
    },
    title: {
        fontSize: 30,
        lineHeight: 34,
        fontWeight: '900',
        color: theme.colors.text,
        marginBottom: 10,
    },
    subtitle: {
        color: theme.colors.textMuted,
        lineHeight: 21,
    },
    progressPill: {
        alignSelf: 'flex-start',
        marginTop: 16,
        backgroundColor: theme.colors.white,
        borderRadius: theme.radius.pill,
        paddingHorizontal: 14,
        paddingVertical: 9,
    },
    progressText: {
        color: theme.colors.primary,
        fontWeight: '800',
    },
    card: {
        backgroundColor: theme.colors.surface,
        borderRadius: 22,
        padding: 17,
        borderWidth: 1,
        borderColor: theme.colors.border,
        gap: 11,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: theme.colors.text,
    },
    sectionHelp: {
        color: theme.colors.textMuted,
        lineHeight: 20,
    },
    photoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    levelRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    levelChip: {
        borderRadius: theme.radius.pill,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        paddingHorizontal: 14,
        paddingVertical: 10,
        backgroundColor: theme.colors.surfaceAlt,
    },
    levelChipSelected: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    levelText: {
        color: theme.colors.text,
        fontWeight: '700',
        fontSize: 12,
    },
    levelTextSelected: {
        color: theme.colors.white,
    },
    input: {
        minHeight: 50,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        borderRadius: 16,
        backgroundColor: theme.colors.surfaceAlt,
        paddingHorizontal: 14,
        paddingVertical: 12,
        color: theme.colors.text,
        fontSize: 16,
    },
    textArea: {
        minHeight: 112,
        paddingTop: 14,
    },
    fieldHint: {
        color: theme.colors.textSoft,
        fontSize: 13,
        lineHeight: 18,
    },
    primaryInlineBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderRadius: 16,
        backgroundColor: theme.colors.primary,
        paddingVertical: 13,
    },
    primaryInlineBtnText: {
        color: theme.colors.white,
        fontWeight: '800',
    },
    secondaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        backgroundColor: theme.colors.surfaceAlt,
        paddingVertical: 13,
        paddingHorizontal: 14,
    },
    secondaryBtnText: {
        color: theme.colors.primary,
        fontWeight: '800',
    },
    clearBtn: {
        marginTop: 10,
        alignSelf: 'flex-start',
    },
    clearBtnText: {
        color: theme.colors.textSoft,
        fontWeight: '700',
    },
    dividerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: theme.colors.border,
    },
    dividerText: {
        color: theme.colors.textSoft,
        fontWeight: '700',
        textTransform: 'uppercase',
        fontSize: 12,
    },
    locationPreview: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        backgroundColor: theme.colors.successSoft,
        borderRadius: 16,
        padding: 14,
    },
    locationIconWrap: {
        width: 26,
        height: 26,
        borderRadius: 13,
        backgroundColor: theme.colors.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
    },
    locationPreviewTitle: {
        color: theme.colors.text,
        fontWeight: '800',
        marginBottom: 2,
    },
    locationPreviewText: {
        color: theme.colors.textMuted,
        lineHeight: 19,
    },
    continueBtn: {
        borderRadius: 18,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
        minHeight: 54,
        marginTop: 2,
    },
    continueBtnText: {
        color: theme.colors.white,
        fontWeight: '800',
        fontSize: 16,
    },
    btnDisabled: {
        opacity: 0.55,
    },
    btnPressed: {
        opacity: 0.85,
    },
});
