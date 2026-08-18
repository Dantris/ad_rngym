import React, { useEffect, useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { getActivityById } from '../../api/activityApi';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import { useI18n } from '../../i18n/LanguageProvider';
import type { MatchesStackParamList } from '../../navigation/MatchesNavigator';
import { useAppTheme, type AppTheme } from '../../theme/appTheme';

type Props = NativeStackScreenProps<MatchesStackParamList, 'ActivityPushResolver'>;

export default function ActivityPushResolverScreen({ navigation, route }: Props) {
    const { activityId, target } = route.params;
    const { t } = useI18n();
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);

    const {
        data,
        isLoading,
        isError,
        refetch,
    } = useQuery({
        queryKey: ['activityById', activityId],
        queryFn: () => getActivityById(activityId),
        enabled: !!activityId,
        retry: 1,
    });

    useEffect(() => {
        if (!data?.activity) {
            return;
        }

        if (target === 'candidates' && data.role === 'Created') {
            navigation.replace('CandidateSwipe', {
                activity: data.activity,
                initialMode: 'interested',
            });
            return;
        }

        navigation.replace('MatchDetail', {
            activity: data.activity,
            role: data.role,
        });
    }, [data, navigation, target]);

    return (
        <View style={styles.screen}>
            <AmbientScreenBackground variant="matches" />
            <View style={styles.card}>
                {isLoading ? (
                    <ActivityIndicator color={theme.colors.primary} />
                ) : (
                    <Feather
                        name="alert-circle"
                        size={24}
                        color={theme.colors.primary}
                    />
                )}
                <Text style={styles.title}>
                    {isError
                        ? t('Could not open this session')
                        : t('Opening session')}
                </Text>
                <Text style={styles.body}>
                    {isError
                        ? t('This session may have changed or is no longer available.')
                        : t('Pulling together the latest session details.')}
                </Text>
                {isError ? (
                    <View style={styles.row}>
                        <Pressable
                            style={styles.secondaryBtn}
                            onPress={() => navigation.replace('MatchesHome')}
                        >
                            <Text style={styles.secondaryText}>
                                {t('Go to sessions')}
                            </Text>
                        </Pressable>
                        <Pressable
                            style={styles.primaryBtn}
                            onPress={() => {
                                void refetch();
                            }}
                        >
                            <Text style={styles.primaryText}>{t('Try again')}</Text>
                        </Pressable>
                    </View>
                ) : null}
            </View>
        </View>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    screen: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 22,
        backgroundColor: theme.colors.background,
    },
    card: {
        width: '100%',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        padding: 20,
        alignItems: 'center',
        gap: 12,
    },
    title: {
        color: theme.colors.text,
        fontSize: 20,
        fontWeight: '900',
        textAlign: 'center',
    },
    body: {
        color: theme.colors.textMuted,
        lineHeight: 21,
        textAlign: 'center',
        fontWeight: '600',
    },
    row: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 4,
    },
    primaryBtn: {
        borderRadius: 8,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 16,
        paddingVertical: 11,
    },
    primaryText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
    secondaryBtn: {
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingHorizontal: 16,
        paddingVertical: 11,
    },
    secondaryText: {
        color: theme.colors.text,
        fontWeight: '900',
    },
});
