import React, { useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { resendVerificationEmail, verifyEmail } from '../../api/auth';
import { useI18n } from '../../i18n/LanguageProvider';
import { useAppTheme, type AppTheme } from '../../theme/appTheme';

type Props = {
    isVerified: boolean;
    onVerified?: () => Promise<void> | void;
};

export default function VerificationStatusCard({
    isVerified,
    onVerified,
}: Props) {
    const { t } = useI18n();
    const theme = useAppTheme();
    const styles = createStyles(theme);
    const [token, setToken] = useState('');
    const [verifying, setVerifying] = useState(false);
    const [resending, setResending] = useState(false);
    const [helperMessage, setHelperMessage] = useState<string | null>(null);

    const handleVerify = async () => {
        if (!token.trim()) {
            Alert.alert(
                t('Enter verification code'),
                t('Paste the code from your email first.'),
            );
            return;
        }

        setVerifying(true);
        try {
            await verifyEmail(token.trim());
            setToken('');
            setHelperMessage(
                'Email verified. Discovery and trust signals are fully unlocked now.',
            );
            await onVerified?.();
            Alert.alert(
                t('Email verified'),
                t('Your account is now verified and ready for live discovery.'),
            );
        } catch (error: any) {
            Alert.alert(
                t('Could not verify email'),
                error?.message || t('Please check the code and try again.'),
            );
        } finally {
            setVerifying(false);
        }
    };

    const handleResend = async () => {
        setResending(true);
        try {
            await resendVerificationEmail();
            setHelperMessage(
                'Another verification email is on the way. If you do not see it, check spam or copy the code from the message body.',
            );
            Alert.alert(
                t('Verification email sent'),
                t(
                    'Check your inbox. If the link is awkward on mobile, you can copy the code into the field below.',
                ),
            );
        } catch (error: any) {
            Alert.alert(
                t('Could not resend email'),
                error?.message || t('Please try again in a moment.'),
            );
        } finally {
            setResending(false);
        }
    };

    return (
        <View
            style={[
                styles.card,
                isVerified ? styles.cardVerified : styles.cardPending,
            ]}
        >
            <View style={styles.header}>
                <View
                    style={[
                        styles.iconWrap,
                        isVerified ? styles.iconWrapVerified : styles.iconWrapPending,
                    ]}
                >
                    <Feather
                        name={isVerified ? 'check-circle' : 'mail'}
                        size={16}
                        color={isVerified ? theme.colors.success : theme.colors.primary}
                    />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={styles.eyebrow}>
                        {isVerified
                            ? t('Trust unlocked')
                            : t('One step left')}
                    </Text>
                    <Text style={styles.title}>
                        {isVerified
                            ? t('Email verified')
                            : t('Verify your email')}
                    </Text>
                    <Text style={styles.body}>
                        {isVerified
                            ? t(
                                  'Trust signals are stronger and discovery is fully unlocked.',
                              )
                            : t(
                                  'We emailed you a verification link and code. You can resend it here and paste the code if needed.',
                              )}
                    </Text>
                </View>
            </View>

            {!isVerified ? (
                <>
                    {helperMessage ? (
                        <View style={styles.helperCard}>
                            <Text style={styles.helperText}>{helperMessage}</Text>
                        </View>
                    ) : null}
                    <TextInput
                        style={styles.input}
                        value={token}
                        onChangeText={setToken}
                        autoCapitalize="none"
                        autoCorrect={false}
                        placeholder={t('Paste verification code')}
                    />
                    <View style={styles.actionRow}>
                        <Pressable
                            style={[
                                styles.primaryBtn,
                                verifying && styles.btnDisabled,
                            ]}
                            onPress={handleVerify}
                            disabled={verifying}
                        >
                            {verifying ? (
                                <ActivityIndicator color={theme.colors.white} />
                            ) : (
                                <Text style={styles.primaryBtnText}>
                                    {t('Verify')}
                                </Text>
                            )}
                        </Pressable>
                        <Pressable
                            style={[
                                styles.secondaryBtn,
                                resending && styles.btnDisabled,
                            ]}
                            onPress={handleResend}
                            disabled={resending}
                        >
                            {resending ? (
                                <ActivityIndicator color={theme.colors.primary} />
                            ) : (
                                <Text style={styles.secondaryBtnText}>
                                    {t('Resend')}
                                </Text>
                            )}
                        </Pressable>
                    </View>
                </>
            ) : null}
        </View>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    card: {
        borderRadius: 22,
        borderWidth: 1,
        padding: 16,
        gap: 14,
    },
    cardPending: {
        backgroundColor: theme.colors.primarySofter,
        borderColor: theme.colors.borderStrong,
    },
    cardVerified: {
        backgroundColor: theme.colors.successSoft,
        borderColor: '#B7E6D4',
    },
    header: {
        flexDirection: 'row',
        gap: 12,
        alignItems: 'flex-start',
    },
    eyebrow: {
        color: theme.colors.primary,
        fontWeight: '900',
        letterSpacing: 0.8,
        fontSize: 11,
        marginBottom: 4,
        textTransform: 'uppercase',
    },
    iconWrap: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconWrapPending: {
        backgroundColor: theme.colors.white,
    },
    iconWrapVerified: {
        backgroundColor: '#FFFFFF',
    },
    title: {
        fontSize: 20,
        fontWeight: '900',
        color: theme.colors.text,
        marginBottom: 4,
    },
    body: {
        color: theme.colors.textMuted,
        lineHeight: 20,
    },
    helperCard: {
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        backgroundColor: theme.colors.white,
        borderRadius: 16,
        padding: 13,
    },
    helperText: {
        color: theme.colors.textMuted,
        lineHeight: 19,
    },
    input: {
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        borderRadius: 16,
        backgroundColor: theme.colors.white,
        paddingHorizontal: 14,
        paddingVertical: 12,
        color: theme.colors.text,
    },
    actionRow: {
        flexDirection: 'row',
        gap: 10,
    },
    primaryBtn: {
        flex: 1,
        backgroundColor: theme.colors.primary,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 48,
    },
    secondaryBtn: {
        minWidth: 108,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        backgroundColor: theme.colors.white,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 14,
        minHeight: 48,
    },
    primaryBtnText: {
        color: theme.colors.white,
        fontWeight: '800',
    },
    secondaryBtnText: {
        color: theme.colors.primary,
        fontWeight: '800',
    },
    btnDisabled: {
        opacity: 0.6,
    },
});
