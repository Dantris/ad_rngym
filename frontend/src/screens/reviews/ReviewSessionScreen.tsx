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
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { createOrUpdateReview } from '../../api/reviewApi';
import { useI18n } from '../../i18n/LanguageProvider';
import type { MatchesStackParamList } from '../../navigation/MatchesNavigator';
import { formatActivityDateTime } from '../../utils/activityTime';
import { softShadow, useAppTheme, type AppTheme } from '../../theme/appTheme';
import { formatTrustMeta, formatTrustRating } from '../../utils/trust';
import { formatPublicName } from '../../utils/displayName';

type Props = NativeStackScreenProps<MatchesStackParamList, 'ReviewSession'>;

export default function ReviewSessionScreen({ navigation, route }: Props) {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const insets = useSafeAreaInsets();
    const queryClient = useQueryClient();
    const { t } = useI18n();
    const { pendingReview } = route.params;
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState('');

    const reviewMutation = useMutation({
        mutationFn: () =>
            createOrUpdateReview({
                activityId: pendingReview.activityId,
                rating,
                ...(comment.trim() ? { comment: comment.trim() } : {}),
            }),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['pendingReviews'] }),
                queryClient.invalidateQueries({ queryKey: ['myReviewSummary'] }),
                queryClient.invalidateQueries({ queryKey: ['upcomingActivities'] }),
                queryClient.invalidateQueries({ queryKey: ['pastActivities'] }),
            ]);

            Alert.alert(
                t('Review saved'),
                t('Your feedback is now part of their trust profile.'),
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
                t('Could not save review'),
                error.message || t('Please try again in a moment.'),
            );
        },
    });

    return (
        <SafeAreaView
            style={{ flex: 1, backgroundColor: theme.colors.background }}
        >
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
                    <Text style={styles.topLabel}>{t('Rate Your Partner')}</Text>
                    <View style={styles.iconSpacer} />
                </View>

                <View style={styles.card}>
                    <Text style={styles.eyebrow}>{t('Completed Session')}</Text>
                    <Text style={styles.title}>{pendingReview.title}</Text>
                    <Text style={styles.meta}>
                        {formatActivityDateTime(
                            pendingReview.confirmedStartsAt ||
                                pendingReview.startsAt,
                        )}{' '}
                        •{' '}
                        {pendingReview.durationMin} min
                    </Text>
                    <Text style={styles.partnerLine}>
                        {formatPublicName(pendingReview.partner)} •{' '}
                        {pendingReview.partner.fitnessLevel}
                    </Text>
                    <Text style={styles.trustLine}>
                        {formatTrustRating(pendingReview.partner.trust)} •{' '}
                        {formatTrustMeta(pendingReview.partner.trust)}
                    </Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>
                        {t('How did the meetup go?')}
                    </Text>
                    <Text style={styles.sectionBody}>
                        {t(
                            'Keep it honest and lightweight. This helps future partners decide whether to trust the match.',
                        )}
                    </Text>

                    <View style={styles.starRow}>
                        {[1, 2, 3, 4, 5].map((value) => (
                            <Pressable
                                key={value}
                                style={[
                                    styles.starBtn,
                                    rating === value && styles.starBtnActive,
                                ]}
                                onPress={() => setRating(value)}
                            >
                                <Feather
                                    name="star"
                                    size={20}
                                    color={
                                        rating >= value
                                            ? theme.colors.warning
                                            : theme.colors.textSoft
                                    }
                                />
                                <Text style={styles.starText}>{value}</Text>
                            </Pressable>
                        ))}
                    </View>

                    <TextInput
                        style={[styles.input, styles.textArea]}
                        placeholder={t(
                            'Optional note about reliability, vibe, communication, or whether you would train together again...',
                        )}
                        placeholderTextColor={theme.colors.textSoft}
                        multiline
                        value={comment}
                        onChangeText={setComment}
                    />

                    <Pressable
                        style={[
                            styles.primaryBtn,
                            reviewMutation.isPending && styles.primaryBtnDisabled,
                        ]}
                        disabled={reviewMutation.isPending}
                        onPress={() => reviewMutation.mutate()}
                    >
                        {reviewMutation.isPending ? (
                            <ActivityIndicator color={theme.colors.white} />
                        ) : (
                            <Text style={styles.primaryBtnText}>
                                {t('Submit Review')}
                            </Text>
                        )}
                    </Pressable>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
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
    iconSpacer: { width: 36, height: 36 },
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
    meta: {
        color: theme.colors.textMuted,
        marginTop: 8,
        lineHeight: 20,
    },
    partnerLine: {
        color: theme.colors.text,
        fontWeight: '700',
        marginTop: 10,
    },
    trustLine: {
        color: theme.colors.textSoft,
        fontWeight: '700',
        marginTop: 6,
    },
    sectionTitle: {
        color: theme.colors.text,
        fontWeight: '900',
        fontSize: 16,
        marginBottom: 8,
    },
    sectionBody: {
        color: theme.colors.textMuted,
        lineHeight: 20,
    },
    starRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 8,
        marginTop: 16,
        marginBottom: 16,
    },
    starBtn: {
        flex: 1,
        minHeight: 56,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    starBtnActive: {
        borderColor: '#F1D2A1',
        backgroundColor: theme.colors.warningSoft,
    },
    starText: {
        color: theme.colors.text,
        fontWeight: '800',
        fontSize: 12,
    },
    input: {
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 10,
        color: theme.colors.text,
        backgroundColor: theme.colors.surfaceAlt,
    },
    textArea: {
        minHeight: 112,
        textAlignVertical: 'top',
    },
    primaryBtn: {
        marginTop: 16,
        minHeight: 52,
        borderRadius: 16,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    primaryBtnDisabled: {
        opacity: 0.6,
    },
    primaryBtnText: {
        color: theme.colors.white,
        fontWeight: '900',
        fontSize: 15,
    },
});
