// src/screens/auth/LoginScreen.tsx
import React, { useMemo, useState } from 'react';
import {
    View,
    Text,
    TextInput,
    StyleSheet,
    Alert,
    Pressable,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../../store/AuthProvider';
import { useI18n } from '../../i18n/LanguageProvider';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
    const { login } = useAuth();
    const { t } = useI18n();
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const [email, setEmail] = useState(__DEV__ ? 'alice@example.com' : '');
    const [password, setPassword] = useState(__DEV__ ? 'Passw0rd!' : '');
    const [submitting, setSubmitting] = useState(false);

    const onSubmit = async () => {
        if (!email || !password) {
            Alert.alert(
                t('Missing info'),
                t('Enter your email and password.'),
            );
            return;
        }

        setSubmitting(true);
        try {
            await login(email.trim(), password);
            // No manual navigation needed:
            // AppNavigator reads auth context and switches to MainNavigator.
        } catch (e: any) {
            Alert.alert(
                t('Login failed'),
                e?.message || t('Check your credentials and try again.'),
            );
        } finally {
            setSubmitting(false);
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
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.container}
                >
                    <View style={styles.hero}>
                        <View style={styles.logoMark}>
                            <LinearGradient
                                colors={theme.gradients.primary}
                                style={StyleSheet.absoluteFill}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                            />
                            <Feather
                                name="activity"
                                size={28}
                                color={theme.colors.white}
                            />
                        </View>
                        <Text style={styles.eyebrow}>{t('FitPartner')}</Text>
                        <Text style={styles.title}>{t('Find your next training partner')}</Text>
                        <Text style={styles.subtitle}>
                            {t('Sign in to browse nearby sessions, chat with matches, and keep your plans moving.')}
                        </Text>
                    </View>

                    <View style={styles.form}>
                        <View style={styles.inputWrap}>
                            <Feather
                                name="mail"
                                size={18}
                                color={theme.colors.textSoft}
                            />
                            <TextInput
                                style={styles.input}
                                value={email}
                                onChangeText={setEmail}
                                autoCapitalize="none"
                                autoComplete="email"
                                keyboardType="email-address"
                                placeholder={t('Email')}
                                placeholderTextColor={theme.colors.textSoft}
                            />
                        </View>

                        <View style={styles.inputWrap}>
                            <Feather
                                name="lock"
                                size={18}
                                color={theme.colors.textSoft}
                            />
                            <TextInput
                                style={styles.input}
                                value={password}
                                onChangeText={setPassword}
                                secureTextEntry
                                autoComplete="password"
                                placeholder={t('Password')}
                                placeholderTextColor={theme.colors.textSoft}
                            />
                        </View>

                        <Pressable
                            style={[
                                styles.primaryButton,
                                submitting && styles.disabled,
                            ]}
                            onPress={onSubmit}
                            disabled={submitting}
                        >
                            <LinearGradient
                                colors={theme.gradients.primary}
                                style={StyleSheet.absoluteFill}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                            />
                            {submitting ? (
                                <ActivityIndicator color={theme.colors.white} />
                            ) : (
                                <>
                                    <Text style={styles.primaryButtonText}>
                                        {t('Sign in')}
                                    </Text>
                                    <Feather
                                        name="arrow-right"
                                        size={18}
                                        color={theme.colors.white}
                                    />
                                </>
                            )}
                        </Pressable>

                        <Pressable
                            style={styles.forgotWrap}
                            onPress={() =>
                                navigation.navigate('ForgotPassword', {
                                    email: email.trim() || undefined,
                                })
                            }
                        >
                            <Text style={styles.link}>{t('Forgot password?')}</Text>
                        </Pressable>
                    </View>

                    <View style={styles.footer}>
                        <Text style={styles.footerText}>{t('New here? ')}</Text>
                        <Pressable onPress={() => navigation.navigate('Register')}>
                            <Text style={styles.linkStrong}>
                                {t('Create an account')}
                            </Text>
                        </Pressable>
                    </View>

                    <View style={styles.legalFooter}>
                        <Pressable
                            onPress={() =>
                                navigation.navigate('Legal', {
                                    document: 'privacy',
                                })
                            }
                        >
                            <Text style={styles.legalLink}>
                                {t('Privacy Policy')}
                            </Text>
                        </Pressable>
                        <Text style={styles.legalDot}>/</Text>
                        <Pressable
                            onPress={() =>
                                navigation.navigate('Legal', {
                                    document: 'imprint',
                                })
                            }
                        >
                            <Text style={styles.legalLink}>{t('Imprint')}</Text>
                        </Pressable>
                        <Text style={styles.legalDot}>/</Text>
                        <Pressable
                            onPress={() =>
                                navigation.navigate('Legal', {
                                    document: 'terms',
                                })
                            }
                        >
                            <Text style={styles.legalLink}>{t('Terms')}</Text>
                        </Pressable>
                    </View>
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
        paddingHorizontal: 22,
        paddingTop: 34,
        paddingBottom: 28,
        justifyContent: 'center',
    },
    hero: {
        marginBottom: 28,
    },
    logoMark: {
        width: 58,
        height: 58,
        borderRadius: 20,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 18,
        ...softShadow,
    },
    eyebrow: {
        color: theme.colors.primary,
        fontSize: 13,
        fontWeight: '900',
        letterSpacing: 0.7,
        textTransform: 'uppercase',
        marginBottom: 8,
    },
    title: {
        fontSize: 34,
        lineHeight: 40,
        fontWeight: '900',
        color: theme.colors.text,
    },
    subtitle: {
        color: theme.colors.textMuted,
        lineHeight: 21,
        marginTop: 10,
        maxWidth: 310,
        fontWeight: '600',
    },
    form: {
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 24,
        padding: 14,
        gap: 12,
        ...softShadow,
    },
    inputWrap: {
        minHeight: 54,
        borderRadius: 17,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    input: {
        flex: 1,
        paddingHorizontal: 12,
        paddingVertical: Platform.select({ ios: 12, android: 8 }),
        color: theme.colors.text,
        fontSize: 16,
    },
    primaryButton: {
        minHeight: 54,
        borderRadius: 17,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 9,
        marginTop: 2,
        ...softShadow,
    },
    primaryButtonText: {
        color: theme.colors.white,
        fontSize: 16,
        fontWeight: '900',
    },
    disabled: {
        opacity: 0.7,
    },
    footer: {
        marginTop: 22,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        flexWrap: 'wrap',
    },
    footerText: {
        color: theme.colors.textMuted,
        fontSize: 15,
        fontWeight: '700',
    },
    forgotWrap: {
        alignItems: 'center',
        paddingVertical: 4,
    },
    link: {
        color: theme.colors.primary,
        fontWeight: '900',
        fontSize: 14,
    },
    linkStrong: {
        color: theme.colors.primary,
        fontSize: 15,
        fontWeight: '900',
    },
    legalFooter: {
        marginTop: 18,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 8,
    },
    legalLink: {
        color: theme.colors.textMuted,
        fontSize: 12,
        fontWeight: '800',
    },
    legalDot: {
        color: theme.colors.textSoft,
        fontSize: 12,
        fontWeight: '800',
    },
});
