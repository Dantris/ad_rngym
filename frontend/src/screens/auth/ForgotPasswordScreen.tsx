import React, { useMemo, useState } from 'react';
import {
    Alert,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { requestPasswordReset } from '../../api/auth';
import { useI18n } from '../../i18n/LanguageProvider';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export default function ForgotPasswordScreen({ navigation, route }: Props) {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { t } = useI18n();
    const [email, setEmail] = useState(route.params?.email || '');
    const [submitting, setSubmitting] = useState(false);
    const [sentEmail, setSentEmail] = useState<string | null>(null);

    const handleSubmit = async () => {
        if (!email.trim()) {
            Alert.alert(
                t('Missing email'),
                t('Enter the email on your account.'),
            );
            return;
        }

        setSubmitting(true);
        try {
            const normalizedEmail = email.trim().toLowerCase();
            await requestPasswordReset(normalizedEmail);
            setSentEmail(normalizedEmail);
            Alert.alert(
                t('Check your email'),
                t(
                    'If that account exists, we sent a reset link and a pasteable reset code.',
                ),
            );
            navigation.replace('ResetPassword', { email: normalizedEmail });
        } catch (error: any) {
            Alert.alert(
                t('Could not send reset email'),
                error?.message || t('Please try again in a moment.'),
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>{t('Reset your password')}</Text>
            <Text style={styles.copy}>
                {t(
                    'Enter your email and we will send a reset link plus a code you can paste back into the app.',
                )}
            </Text>

            {sentEmail ? (
                <View style={styles.noticeCard}>
                    <Text style={styles.noticeTitle}>{t('Next step')}</Text>
                    <Text style={styles.noticeText}>
                        {t(
                            'Look for the email we sent to {email}. If the deep link feels awkward on mobile, just copy the reset code and paste it into the next screen.',
                            { email: sentEmail },
                        )}
                    </Text>
                </View>
            ) : null}

            <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder={t('Email')}
                placeholderTextColor={theme.colors.textSoft}
            />

            <Pressable
                style={[
                    styles.primaryBtn,
                    submitting && styles.primaryBtnDisabled,
                ]}
                onPress={handleSubmit}
                disabled={submitting}
            >
                <Text style={styles.primaryBtnText}>
                    {submitting ? t('Sending…') : t('Send reset email')}
                </Text>
            </Pressable>

            <Pressable
                style={styles.secondaryBtn}
                onPress={() =>
                    navigation.navigate('ResetPassword', { email: email.trim() })
                }
            >
                <Text style={styles.secondaryBtnText}>
                    {t('I already have a code')}
                </Text>
            </Pressable>
        </View>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
        padding: 24,
        justifyContent: 'center',
    },
    title: {
        color: theme.colors.text,
        fontSize: 28,
        fontWeight: '900',
        marginBottom: 10,
    },
    copy: {
        color: theme.colors.textMuted,
        lineHeight: 21,
        marginBottom: 18,
    },
    noticeCard: {
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
        backgroundColor: theme.colors.primarySofter,
        borderRadius: 16,
        padding: 14,
        marginBottom: 16,
    },
    noticeTitle: {
        color: theme.colors.text,
        fontWeight: '800',
        marginBottom: 6,
    },
    noticeText: {
        color: theme.colors.textMuted,
        lineHeight: 20,
    },
    input: {
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 16,
        paddingHorizontal: 14,
        paddingVertical: 14,
        color: theme.colors.text,
        marginBottom: 14,
        ...softShadow,
    },
    primaryBtn: {
        backgroundColor: theme.colors.primary,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
        ...softShadow,
    },
    primaryBtnDisabled: {
        opacity: 0.65,
    },
    primaryBtnText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
    secondaryBtn: {
        alignItems: 'center',
        paddingVertical: 14,
        marginTop: 10,
    },
    secondaryBtnText: {
        color: theme.colors.primary,
        fontWeight: '800',
    },
});
