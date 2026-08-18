import React, { useMemo, useState } from 'react';
import {
    SafeAreaView,
    ScrollView,
    View,
    Text,
    StyleSheet,
    Pressable,
    TextInput,
    Alert,
    ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation } from '@tanstack/react-query';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { reportUser } from '../../api/safetyApi';
import { useI18n } from '../../i18n/LanguageProvider';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import type {
    ReportUserRouteParams,
    SafetyReportReason,
} from '../../types/safety';

const REPORT_REASON_OPTIONS: Array<{
    value: SafetyReportReason;
    label: string;
    description: string;
}> = [
    {
        value: 'INAPPROPRIATE_FLIRTING_OR_SEXUAL_MESSAGE',
        label: 'Inappropriate flirting or sexual message',
        description: 'Sexual, romantic, or boundary-crossing messages in a training context.',
    },
    {
        value: 'SPAM',
        label: 'Spam',
        description: 'Pushy, irrelevant, or clearly not here to train.',
    },
    {
        value: 'HARASSMENT',
        label: 'Harassment',
        description: 'Rude, abusive, or repeatedly crossing boundaries.',
    },
    {
        value: 'FAKE_PROFILE',
        label: 'Fake profile',
        description: 'Profile feels misleading or clearly not real.',
    },
    {
        value: 'NO_SHOW',
        label: 'No-show',
        description: 'Did not turn up or disappeared after confirming.',
    },
    {
        value: 'UNSAFE_BEHAVIOR',
        label: 'Unsafe behavior',
        description: 'Made the meetup or conversation feel unsafe.',
    },
    {
        value: 'OTHER',
        label: 'Other',
        description: 'Anything else you think we should look at.',
    },
];

type ReportRoute = RouteProp<
    {
        ReportUser: ReportUserRouteParams;
    },
    'ReportUser'
>;

export default function ReportUserScreen() {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const navigation = useNavigation<any>();
    const route = useRoute<ReportRoute>();
    const insets = useSafeAreaInsets();
    const { t } = useI18n();
    const [reason, setReason] = useState<SafetyReportReason>('UNSAFE_BEHAVIOR');
    const [details, setDetails] = useState('');
    const { targetUserId, targetName, activityId, originLabel } = route.params;

    const reportMutation = useMutation({
        mutationFn: () =>
            reportUser({
                targetUserId,
                ...(activityId ? { activityId } : {}),
                reason,
                ...(details.trim() ? { details: details.trim() } : {}),
            }),
        onSuccess: () => {
            Alert.alert(
                t('Report submitted'),
                t('Thanks. We saved your report for follow-up.'),
                [
                    {
                        text: t('Done'),
                        onPress: () => navigation.goBack(),
                    },
                ],
            );
        },
        onError: (error: Error) => {
            Alert.alert(
                t('Could not submit report'),
                error.message || t('Please try again in a moment.'),
            );
        },
    });

    return (
        <SafeAreaView style={styles.safe}>
            <ScrollView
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
                    <Text style={styles.topLabel}>{t('Report User')}</Text>
                    <View style={styles.iconSpacer} />
                </View>

                <View style={styles.card}>
                    <Text style={styles.eyebrow}>{t('Safety')}</Text>
                    <Text style={styles.title}>{targetName}</Text>
                    <Text style={styles.body}>
                        {originLabel
                            ? t('Reporting from {originLabel}.', {
                                  originLabel,
                              })
                            : t(
                                  'Tell us what went wrong so the safety history is preserved.',
                              )}
                    </Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>
                        {t('What happened?')}
                    </Text>
                    <View style={styles.reasonList}>
                        {REPORT_REASON_OPTIONS.map((option) => (
                            <Pressable
                                key={option.value}
                                style={[
                                    styles.reasonOption,
                                    reason === option.value &&
                                        styles.reasonOptionActive,
                                ]}
                                onPress={() => setReason(option.value)}
                            >
                                <View style={styles.reasonHeader}>
                                    <Text
                                        style={[
                                            styles.reasonLabel,
                                            reason === option.value &&
                                                styles.reasonLabelActive,
                                        ]}
                                    >
                                        {t(option.label)}
                                    </Text>
                                    {reason === option.value ? (
                                        <Feather
                                            name="check-circle"
                                            size={16}
                                            color={theme.colors.primary}
                                        />
                                    ) : null}
                                </View>
                                <Text style={styles.reasonDescription}>
                                    {t(option.description)}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                </View>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>
                        {t('Extra context')}
                    </Text>
                    <Text style={styles.body}>
                        {t(
                            'Optional, but helpful if you want to explain what happened in more detail.',
                        )}
                    </Text>
                    <TextInput
                        style={styles.textArea}
                        multiline
                        textAlignVertical="top"
                        value={details}
                        onChangeText={setDetails}
                        placeholder={t('Add anything we should know...')}
                        placeholderTextColor={theme.colors.textSoft}
                    />
                    <Pressable
                        style={[
                            styles.primaryBtn,
                            reportMutation.isPending &&
                                styles.primaryBtnDisabled,
                        ]}
                        disabled={reportMutation.isPending}
                        onPress={() => reportMutation.mutate()}
                    >
                        {reportMutation.isPending ? (
                            <ActivityIndicator color={theme.colors.white} />
                        ) : (
                            <Text style={styles.primaryBtnText}>
                                {t('Submit Report')}
                            </Text>
                        )}
                    </Pressable>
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
    iconSpacer: {
        width: 36,
        height: 36,
    },
    topLabel: {
        color: theme.colors.text,
        fontSize: 16,
        fontWeight: '800',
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
    eyebrow: {
        color: theme.colors.primary,
        fontWeight: '900',
        fontSize: 12,
        letterSpacing: 0.8,
        textTransform: 'uppercase',
    },
    title: {
        color: theme.colors.text,
        fontSize: 22,
        fontWeight: '900',
        marginTop: 8,
    },
    body: {
        color: theme.colors.textMuted,
        lineHeight: 20,
        marginTop: 8,
    },
    sectionTitle: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 16,
        marginBottom: 8,
    },
    reasonList: {
        gap: 10,
    },
    reasonOption: {
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        padding: 14,
    },
    reasonOptionActive: {
        borderColor: theme.colors.primary,
        backgroundColor: theme.colors.primarySoft,
    },
    reasonHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 6,
    },
    reasonLabel: {
        color: theme.colors.text,
        fontWeight: '800',
    },
    reasonLabelActive: {
        color: theme.colors.primary,
    },
    reasonDescription: {
        color: theme.colors.textMuted,
        lineHeight: 18,
        fontSize: 12,
    },
    textArea: {
        minHeight: 120,
        marginTop: 10,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        padding: 14,
        color: theme.colors.text,
    },
    primaryBtn: {
        marginTop: 14,
        borderRadius: 16,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
    },
    primaryBtnDisabled: {
        opacity: 0.65,
    },
    primaryBtnText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
});
