import React, { useMemo, useState } from 'react';
import {
    Alert,
    Pressable,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';

import { changePassword } from '../../api/auth';
import { sendPushTest } from '../../api/notificationsApi';
import { deleteMyAccount } from '../../api/userApi';
import VerificationStatusCard from '../../components/account/VerificationStatusCard';
import FloatingAccentBubble from '../../components/common/FloatingAccentBubble';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import { APP_VARIANT } from '../../constants/config';
import { useI18n } from '../../i18n/LanguageProvider';
import type { ProfileStackParamList } from '../../navigation/ProfileNavigator';
import { getPushTestingReadiness } from '../../services/pushNotifications';
import { useAuth } from '../../store/AuthProvider';
import {
    softShadow,
    useAppTheme,
    useThemeMode,
    type AppTheme,
} from '../../theme/appTheme';

type Nav = NativeStackNavigationProp<ProfileStackParamList, 'Settings'>;

export default function SettingsScreen() {
    const navigation = useNavigation<Nav>();
    const insets = useSafeAreaInsets();
    const { user, refreshMe, logout, logoutAll } = useAuth();
    const { language, setLanguage, t } = useI18n();
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { mode, setMode } = useThemeMode();
    const [sendingTestPush, setSendingTestPush] = useState(false);
    const [changingPassword, setChangingPassword] = useState(false);
    const [loggingOutAll, setLoggingOutAll] = useState(false);
    const [deletingAccount, setDeletingAccount] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmNewPassword, setConfirmNewPassword] = useState('');
    const [deletePassword, setDeletePassword] = useState('');
    const [deleteConfirmText, setDeleteConfirmText] = useState('');

    const pushReadiness = getPushTestingReadiness();
    const buildLabel =
        APP_VARIANT === 'production'
            ? 'Production'
            : APP_VARIANT === 'preview'
              ? 'Preview'
              : 'Development';

    const triggerTestPush = async () => {
        setSendingTestPush(true);
        try {
            await sendPushTest({
                title: t('FitPartner test push'),
                body: t(
                    'If you received this, your device is registered and ready for live session updates.',
                ),
            });
            Alert.alert(
                t('Test push sent'),
                t(
                    'Check this device for the notification. On Android, remote push requires a development build instead of Expo Go.',
                ),
            );
        } catch (e: any) {
            Alert.alert(
                t('Could not send test push'),
                e?.message || t('Please try again in a moment.'),
            );
        } finally {
            setSendingTestPush(false);
        }
    };

    const handleChangePassword = async () => {
        if (!currentPassword || !newPassword || !confirmNewPassword) {
            Alert.alert(
                t('Missing details'),
                t(
                    'Fill out your current password and the new password twice.',
                ),
            );
            return;
        }
        if (newPassword.length < 8) {
            Alert.alert(
                t('Password too short'),
                t('Use at least 8 characters for the new password.'),
            );
            return;
        }
        if (newPassword !== confirmNewPassword) {
            Alert.alert(
                t('Passwords do not match'),
                t('Re-enter the same new password twice.'),
            );
            return;
        }

        setChangingPassword(true);
        try {
            await changePassword(currentPassword, newPassword);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmNewPassword('');
            Alert.alert(
                t('Password updated'),
                t('Your password has been changed successfully.'),
            );
        } catch (e: any) {
            Alert.alert(
                t('Could not change password'),
                e?.message || t('Please try again in a moment.'),
            );
        } finally {
            setChangingPassword(false);
        }
    };

    const handleDeleteAccount = async () => {
        if (!deletePassword) {
            Alert.alert(
                t('Missing password'),
                t('Enter your password before deleting your account.'),
            );
            return;
        }
        if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
            Alert.alert(
                t('Confirm deletion'),
                t('Type DELETE to confirm that you want to remove the account.'),
            );
            return;
        }

        Alert.alert(
            t('Delete account forever?'),
            t(
                'This removes your profile, posts, and active account access. This cannot be undone.',
            ),
            [
                { text: t('Keep account'), style: 'cancel' },
                {
                    text: t('Delete account'),
                    style: 'destructive',
                    onPress: async () => {
                        setDeletingAccount(true);
                        try {
                            await deleteMyAccount(deletePassword);
                            await logout();
                        } catch (e: any) {
                            Alert.alert(
                                t('Could not delete account'),
                                e?.message || t('Please try again in a moment.'),
                            );
                        } finally {
                            setDeletingAccount(false);
                        }
                    },
                },
            ],
        );
    };

    const handleLogoutAll = () => {
        Alert.alert(
            t('Sign out everywhere?'),
            t(
                'This signs your account out on every phone and device, including this one.',
            ),
            [
                { text: t('Cancel'), style: 'cancel' },
                {
                    text: t('Sign out everywhere'),
                    style: 'destructive',
                    onPress: async () => {
                        setLoggingOutAll(true);
                        try {
                            await logoutAll();
                        } catch (e: any) {
                            Alert.alert(
                                t('Could not sign out everywhere'),
                                e?.message || t('Please try again in a moment.'),
                            );
                        } finally {
                            setLoggingOutAll(false);
                        }
                    },
                },
            ],
        );
    };

    return (
        <SafeAreaView
            style={{ flex: 1, backgroundColor: theme.colors.background }}
        >
            <AmbientScreenBackground variant="settings" />
            <ScrollView
                contentContainerStyle={{
                    padding: 16,
                    paddingTop: (insets.top || 8) + 6,
                    paddingBottom: 32,
                }}
            >
                <View style={styles.headerRow}>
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
                    <View style={{ flex: 1 }}>
                        <Text style={styles.title}>{t('Settings')}</Text>
                        <Text style={styles.subtitle}>
                            {t(
                                'Quiet control over your account, notifications, and security.',
                            )}
                        </Text>
                    </View>
                </View>

                <LinearGradient
                    colors={theme.gradients.hero}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.heroCard}
                >
                    <LinearGradient
                        colors={theme.gradients.halo}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.heroGlow}
                    />
                    <FloatingAccentBubble
                        label={t('Settings')}
                        icon="sliders"
                        style={styles.heroBubble}
                    />
                    <Text style={styles.heroTitle}>
                        {t('Everything private lives here')}
                    </Text>
                    <Text style={styles.heroBody}>
                        {t(
                            'Verification, push, password, and account actions live here.',
                        )}
                    </Text>
                    <View style={styles.heroBadgeRow}>
                        <View style={styles.heroBadge}>
                            <Text style={styles.heroBadgeLabel}>{t('Email')}</Text>
                            <Text style={styles.heroBadgeValue}>
                                {user?.isVerified
                                    ? t('Verified')
                                    : t('Pending')}
                            </Text>
                        </View>
                        <View style={styles.heroBadge}>
                            <Text style={styles.heroBadgeLabel}>
                                {t('Push')}
                            </Text>
                            <Text style={styles.heroBadgeValue}>
                                {pushReadiness.canSendTestPush
                                    ? t('Ready')
                                    : t('Limited')}
                            </Text>
                        </View>
                        <View style={styles.heroBadge}>
                            <Text style={styles.heroBadgeLabel}>
                                {t('Build')}
                            </Text>
                            <Text style={styles.heroBadgeValue}>{buildLabel}</Text>
                        </View>
                    </View>
                </LinearGradient>

                <View style={styles.card}>
                    <Text style={styles.cardEyebrow}>{t('Account')}</Text>
                    <Text style={styles.cardTitle}>{t('Signed in as')}</Text>
                    <Text style={styles.cardBody}>
                        {user?.email || t('No email found')}
                    </Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.cardEyebrow}>{t('Theme')}</Text>
                    <Text style={styles.cardTitle}>{t('Appearance')}</Text>
                    <Text style={styles.cardBody}>
                        {t(
                            'Choose the brighter app look or switch into the darker late-night style.',
                        )}
                    </Text>
                    <View style={styles.languageRow}>
                        <Pressable
                            style={[
                                styles.languageChip,
                                mode === 'light' && styles.languageChipActive,
                            ]}
                            onPress={() => void setMode('light')}
                        >
                            <Text
                                style={[
                                    styles.languageChipText,
                                    mode === 'light' &&
                                        styles.languageChipTextActive,
                                ]}
                            >
                                {t('Light')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={[
                                styles.languageChip,
                                mode === 'dark' && styles.languageChipActive,
                            ]}
                            onPress={() => void setMode('dark')}
                        >
                            <Text
                                style={[
                                    styles.languageChipText,
                                    mode === 'dark' &&
                                        styles.languageChipTextActive,
                                ]}
                            >
                                {t('Dark')}
                            </Text>
                        </Pressable>
                    </View>
                </View>

                <View style={styles.card}>
                    <Text style={styles.cardEyebrow}>{t('Language')}</Text>
                    <Text style={styles.cardTitle}>{t('Language')}</Text>
                    <Text style={styles.cardBody}>
                        {t('Choose how the app reads for you.')}
                    </Text>
                    <View style={styles.languageRow}>
                        <Pressable
                            style={[
                                styles.languageChip,
                                language === 'en' && styles.languageChipActive,
                            ]}
                            onPress={() => void setLanguage('en')}
                        >
                            <Text
                                style={[
                                    styles.languageChipText,
                                    language === 'en' &&
                                        styles.languageChipTextActive,
                                ]}
                            >
                                {t('English')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={[
                                styles.languageChip,
                                language === 'de' && styles.languageChipActive,
                            ]}
                            onPress={() => void setLanguage('de')}
                        >
                            <Text
                                style={[
                                    styles.languageChipText,
                                    language === 'de' &&
                                        styles.languageChipTextActive,
                                ]}
                            >
                                {t('German')}
                            </Text>
                        </Pressable>
                    </View>
                </View>

                <VerificationStatusCard
                    isVerified={!!user?.isVerified}
                    onVerified={refreshMe}
                />

                <View style={styles.card}>
                    <Text style={styles.cardEyebrow}>{t('Notifications')}</Text>
                    <Text style={styles.cardTitle}>{t('Notifications')}</Text>
                    <Text style={styles.cardBody}>
                        {t(
                            'Push keeps matches, chat, and last-minute session changes feeling alive.',
                        )}
                    </Text>
                    <Text style={styles.cardHint}>{pushReadiness.detail}</Text>
                    <Pressable
                        style={[
                            styles.primaryChip,
                            (!pushReadiness.canSendTestPush || sendingTestPush) &&
                                styles.primaryChipDisabled,
                        ]}
                        onPress={triggerTestPush}
                        disabled={
                            sendingTestPush || !pushReadiness.canSendTestPush
                        }
                    >
                        <Feather
                            name="bell"
                            size={16}
                            color={theme.colors.white}
                        />
                        <Text style={styles.primaryChipText}>
                            {sendingTestPush
                                ? t('Sending test push...')
                                : pushReadiness.canSendTestPush
                                  ? t('Send test push')
                                  : pushReadiness.title}
                        </Text>
                    </Pressable>
                </View>

                <View style={styles.card}>
                    <Text style={styles.cardEyebrow}>{t('Security')}</Text>
                    <Text style={styles.cardTitle}>{t('Change Password')}</Text>
                    <Text style={styles.cardBody}>
                        {t(
                            'Keep your account secure if you reuse this app across devices or testers.',
                        )}
                    </Text>
                    <TextInput
                        style={styles.input}
                        placeholder={t('Current password')}
                        value={currentPassword}
                        onChangeText={setCurrentPassword}
                        secureTextEntry
                    />
                    <TextInput
                        style={styles.input}
                        placeholder={t('New password')}
                        value={newPassword}
                        onChangeText={setNewPassword}
                        secureTextEntry
                    />
                    <TextInput
                        style={styles.input}
                        placeholder={t('Confirm new password')}
                        value={confirmNewPassword}
                        onChangeText={setConfirmNewPassword}
                        secureTextEntry
                    />
                    <Pressable
                        style={[
                            styles.primaryChip,
                            changingPassword && styles.primaryChipDisabled,
                        ]}
                        onPress={handleChangePassword}
                        disabled={changingPassword}
                    >
                        <Feather
                            name="lock"
                            size={16}
                            color={theme.colors.white}
                        />
                        <Text style={styles.primaryChipText}>
                            {changingPassword
                                ? t('Updating password...')
                                : t('Change password')}
                        </Text>
                    </Pressable>
                </View>

                <View style={styles.card}>
                    <Text style={styles.cardEyebrow}>{t('App controls')}</Text>
                    <Text style={styles.cardTitle}>{t('App Controls')}</Text>
                    <Text style={styles.cardBody}>
                        {t(
                            'Quick actions for this install and your signed-in account.',
                        )}
                    </Text>
                    <View style={styles.row}>
                        <Pressable
                            style={styles.secondaryBtn}
                            onPress={() => {
                                void refreshMe();
                            }}
                        >
                            <Feather
                                name="refresh-cw"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.secondaryText}>
                                {t('Refresh profile')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={styles.secondaryBtn}
                            onPress={() => {
                                void logout();
                            }}
                        >
                            <Feather
                                name="log-out"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.secondaryText}>
                                {t('Sign out')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={[
                                styles.secondaryBtn,
                                loggingOutAll && styles.primaryChipDisabled,
                            ]}
                            onPress={handleLogoutAll}
                            disabled={loggingOutAll}
                        >
                            <Feather
                                name="shield-off"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.secondaryText}>
                                {loggingOutAll
                                    ? t('Signing out...')
                                    : t('Sign out everywhere')}
                            </Text>
                        </Pressable>
                    </View>
                </View>

                <View style={styles.card}>
                    <Text style={styles.cardEyebrow}>{t('Legal')}</Text>
                    <Text style={styles.cardTitle}>{t('Legal documents')}</Text>
                    <Text style={styles.cardBody}>
                        {t(
                            'Privacy, provider information, and service rules for FitPartner.',
                        )}
                    </Text>
                    <View style={styles.row}>
                        <Pressable
                            style={styles.secondaryBtn}
                            onPress={() =>
                                navigation.navigate('Legal', {
                                    document: 'privacy',
                                })
                            }
                        >
                            <Feather
                                name="shield"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.secondaryText}>
                                {t('Privacy Policy')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={styles.secondaryBtn}
                            onPress={() =>
                                navigation.navigate('Legal', {
                                    document: 'imprint',
                                })
                            }
                        >
                            <Feather
                                name="file-text"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.secondaryText}>
                                {t('Imprint')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={styles.secondaryBtn}
                            onPress={() =>
                                navigation.navigate('Legal', {
                                    document: 'terms',
                                })
                            }
                        >
                            <Feather
                                name="check-square"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.secondaryText}>
                                {t('Terms')}
                            </Text>
                        </Pressable>
                    </View>
                </View>

                <View style={styles.card}>
                    <Text style={styles.cardEyebrow}>{t('Trust & safety')}</Text>
                    <Text style={styles.cardTitle}>{t('Support and rules')}</Text>
                    <Text style={styles.cardBody}>
                        {t(
                            'Get help, send beta feedback, and review the rules that keep FitPartner training-first.',
                        )}
                    </Text>
                    <View style={styles.actionGrid}>
                        <Pressable
                            style={styles.actionBtn}
                            onPress={() =>
                                navigation.navigate('Trust', {
                                    document: 'support',
                                })
                            }
                        >
                            <Feather
                                name="life-buoy"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.secondaryText}>
                                {t('Contact support')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={styles.actionBtn}
                            onPress={() =>
                                navigation.navigate('Trust', {
                                    document: 'feedback',
                                })
                            }
                        >
                            <Feather
                                name="message-square"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.secondaryText}>
                                {t('Beta feedback')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={styles.actionBtn}
                            onPress={() =>
                                navigation.navigate('Trust', {
                                    document: 'rules',
                                })
                            }
                        >
                            <Feather
                                name="check-square"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.secondaryText}>
                                {t('Community rules')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={styles.actionBtn}
                            onPress={() =>
                                navigation.navigate('Trust', {
                                    document: 'safety',
                                })
                            }
                        >
                            <Feather
                                name="alert-triangle"
                                size={16}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.secondaryText}>
                                {t('Safety tips')}
                            </Text>
                        </Pressable>
                    </View>
                </View>

                <View style={[styles.card, styles.dangerCard]}>
                    <Text style={styles.cardEyebrow}>{t('Danger zone')}</Text>
                    <Text style={styles.dangerTitle}>{t('Delete Account')}</Text>
                    <Text style={styles.cardBody}>
                        {t(
                            'This removes your account, active posts, and ongoing access. There is no undo.',
                        )}
                    </Text>
                    <TextInput
                        style={styles.input}
                        placeholder={t('Type DELETE')}
                        value={deleteConfirmText}
                        onChangeText={setDeleteConfirmText}
                        autoCapitalize="characters"
                    />
                    <TextInput
                        style={styles.input}
                        placeholder={t('Password')}
                        value={deletePassword}
                        onChangeText={setDeletePassword}
                        secureTextEntry
                    />
                    <Pressable
                        style={[
                            styles.dangerBtn,
                            deletingAccount && styles.primaryChipDisabled,
                        ]}
                        onPress={handleDeleteAccount}
                        disabled={deletingAccount}
                    >
                        <Feather
                            name="trash-2"
                            size={16}
                            color={theme.colors.danger}
                        />
                        <Text style={styles.dangerBtnText}>
                            {deletingAccount
                                ? t('Deleting account...')
                                : t('Delete account forever')}
                        </Text>
                    </Pressable>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    headerRow: {
        flexDirection: 'row',
        gap: 12,
        alignItems: 'flex-start',
        marginBottom: 18,
    },
    iconBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...softShadow,
    },
    title: {
        color: theme.colors.text,
        fontSize: 28,
        fontWeight: '900',
    },
    subtitle: {
        color: theme.colors.textSoft,
        marginTop: 4,
        lineHeight: 20,
    },
    heroCard: {
        borderRadius: 26,
        padding: 18,
        marginBottom: 14,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...softShadow,
    },
    heroGlow: {
        ...StyleSheet.absoluteFillObject,
        opacity: 1,
        transform: [{ scale: 1.06 }],
    },
    heroPill: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.88)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.92)',
        marginBottom: 14,
    },
    heroPillText: {
        color: theme.colors.primary,
        fontWeight: '800',
        fontSize: 12,
    },
    heroBubble: {
        marginBottom: 14,
    },
    heroTitle: {
        color: theme.colors.text,
        fontSize: 24,
        fontWeight: '900',
        marginBottom: 8,
    },
    heroBody: {
        color: theme.colors.textMuted,
        lineHeight: 21,
    },
    heroBadgeRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 16,
    },
    heroBadge: {
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 16,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(255,255,255,0.14)'
                : 'rgba(255,255,255,0.86)',
        borderWidth: 1,
        borderColor:
            theme.mode === 'dark'
                ? 'rgba(255,255,255,0.18)'
                : 'rgba(255,255,255,0.92)',
    },
    heroBadgeLabel: {
        color:
            theme.mode === 'dark'
                ? 'rgba(248,251,255,0.72)'
                : theme.colors.textSoft,
        fontSize: 11,
        fontWeight: '700',
        marginBottom: 4,
        textTransform: 'uppercase',
        letterSpacing: 0.6,
    },
    heroBadgeValue: {
        color:
            theme.mode === 'dark'
                ? theme.colors.white
                : theme.colors.text,
        fontWeight: '900',
        fontSize: 13,
    },
    card: {
        backgroundColor: theme.colors.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
        marginBottom: 14,
        ...softShadow,
    },
    dangerCard: {
        borderColor:
            theme.mode === 'dark' ? 'rgba(243,106,126,0.34)' : '#F2A7B2',
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(49,22,29,0.76)'
                : '#FFF8FA',
    },
    cardEyebrow: {
        color: theme.colors.primary,
        fontWeight: '900',
        letterSpacing: 0.8,
        fontSize: 12,
        marginBottom: 4,
        textTransform: 'uppercase',
    },
    cardTitle: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 20,
        marginBottom: 8,
    },
    dangerTitle: {
        color: theme.colors.danger,
        fontWeight: '900',
        fontSize: 20,
        marginBottom: 8,
    },
    cardBody: {
        color: theme.colors.textMuted,
        lineHeight: 20,
    },
    languageRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 14,
    },
    languageChip: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
    },
    languageChipActive: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
        ...softShadow,
    },
    languageChipText: {
        color: theme.colors.text,
        fontWeight: '800',
    },
    languageChipTextActive: {
        color: theme.colors.white,
    },
    cardHint: {
        color: theme.colors.textSoft,
        marginTop: 8,
        lineHeight: 20,
    },
    input: {
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 16,
        paddingHorizontal: 14,
        paddingVertical: 12,
        marginTop: 12,
        color: theme.colors.text,
        backgroundColor: theme.colors.surfaceAlt,
    },
    primaryChip: {
        marginTop: 14,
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
    primaryChipDisabled: {
        opacity: 0.65,
    },
    primaryChipText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
    row: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 14,
    },
    actionGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginTop: 14,
    },
    secondaryBtn: {
        flex: 1,
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.surfaceAlt,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingVertical: 13,
    },
    actionBtn: {
        minWidth: '47%',
        flexGrow: 1,
        flexBasis: '47%',
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.surfaceAlt,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingVertical: 13,
        paddingHorizontal: 10,
    },
    secondaryText: {
        color: theme.colors.text,
        fontWeight: '800',
    },
    dangerBtn: {
        marginTop: 14,
        alignSelf: 'flex-start',
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 13,
        borderRadius: 999,
        borderWidth: 1,
        borderColor:
            theme.mode === 'dark' ? 'rgba(243,106,126,0.34)' : '#F2A7B2',
        backgroundColor: theme.colors.dangerSoft,
    },
    dangerBtnText: {
        color: theme.colors.danger,
        fontWeight: '900',
    },
});
