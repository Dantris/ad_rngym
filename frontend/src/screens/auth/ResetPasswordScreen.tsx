import React, { useEffect, useMemo, useState } from 'react';
import {
    Alert,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { resetPassword } from '../../api/auth';
import { useI18n } from '../../i18n/LanguageProvider';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';

type Props = NativeStackScreenProps<AuthStackParamList, 'ResetPassword'>;

export default function ResetPasswordScreen({ navigation, route }: Props) {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { t } = useI18n();
    const [token, setToken] = useState(route.params?.token || '');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (route.params?.token) {
            setToken(route.params.token);
        }
    }, [route.params?.token]);

    const handleSubmit = async () => {
        if (!token.trim()) {
            Alert.alert(
                t('Missing code'),
                t('Paste the reset code from your email.'),
            );
            return;
        }
        if (password.length < 8) {
            Alert.alert(
                t('Password too short'),
                t('Use at least 8 characters for the new password.'),
            );
            return;
        }
        if (password !== confirmPassword) {
            Alert.alert(
                t('Passwords do not match'),
                t('Re-enter the same password twice.'),
            );
            return;
        }

        setSubmitting(true);
        try {
            await resetPassword(token.trim(), password);
            Alert.alert(
                t('Password updated'),
                t('You can sign in now with your new password.'),
            );
            navigation.reset({
                index: 0,
                routes: [{ name: 'Login' }],
            });
        } catch (error: any) {
            Alert.alert(
                t('Could not reset password'),
                error?.message || t('Please check the code and try again.'),
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>{t('Enter your reset code')}</Text>
            <Text style={styles.copy}>
                {t(
                    'Paste the reset code from your email, then choose a new password.',
                )}
                {route.params?.email
                    ? t(' We sent it to {email}.', {
                          email: route.params.email,
                      })
                    : ''}
            </Text>

            <View style={styles.noticeCard}>
                <Text style={styles.noticeTitle}>
                    {t('If the link did not open')}
                </Text>
                <Text style={styles.noticeText}>
                    {t(
                        'That is okay. The code in the email works the same way. Paste it below and finish the reset in-app.',
                    )}
                </Text>
            </View>

            <TextInput
                style={styles.input}
                value={token}
                onChangeText={setToken}
                autoCapitalize="none"
                placeholder={t('Reset code')}
                placeholderTextColor={theme.colors.textSoft}
            />

            <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder={t('New password')}
                placeholderTextColor={theme.colors.textSoft}
            />

            <TextInput
                style={styles.input}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                placeholder={t('Confirm new password')}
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
                    {submitting ? t('Updating…') : t('Update password')}
                </Text>
            </Pressable>

            <Pressable
                style={styles.secondaryBtn}
                onPress={() =>
                    navigation.navigate('ForgotPassword', {
                        email: route.params?.email,
                    })
                }
            >
                <Text style={styles.secondaryBtnText}>
                    {t('Send another reset email')}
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
        marginBottom: 14,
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
        marginBottom: 12,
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
