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
    Platform,
} from 'react-native';
import DateTimePicker, {
    DateTimePickerAndroid,
    type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useI18n } from '../../i18n/LanguageProvider';
import { useAuth } from '../../store/AuthProvider';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import {
    ACTIVITY_TYPES,
    DISCOVERY_RADIUS_OPTIONS,
    formatActivityTypeLabel,
    getNormalizedRadiusKm,
} from '../../constants/discovery';
import {
    formatPickerDate,
    formatPickerTime,
} from '../../utils/activityTime';
import {
    createActivity,
    updateActivity,
    type CreateActivityInput,
    type UpdateActivityInput,
} from '../../api/activityApi';
import type { MatchesStackParamList } from '../../navigation/MatchesNavigator';
import { useAppTheme, type AppTheme } from '../../theme/appTheme';

type Props = NativeStackScreenProps<MatchesStackParamList, 'CreateActivity'>;

type ScheduleMode = 'FLEXIBLE' | 'SCHEDULED';
type PickerMode = 'date' | 'time' | null;

const INTENSITIES = ['LOW', 'MEDIUM', 'HIGH'] as const;

function buildDefaultStartsAt() {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    date.setHours(18, 0, 0, 0);
    return date;
}

function buildInitialStartsAt(value?: string) {
    if (!value) {
        return buildDefaultStartsAt();
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return buildDefaultStartsAt();
    }

    return parsed;
}

function mergeDatePart(current: Date, selected: Date) {
    const next = new Date(current);
    next.setFullYear(
        selected.getFullYear(),
        selected.getMonth(),
        selected.getDate(),
    );
    return next;
}

function mergeTimePart(current: Date, selected: Date) {
    const next = new Date(current);
    next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    return next;
}

function buildStartsAtIso(startsAt: Date, mode: ScheduleMode) {
    const nextStartsAt = new Date(startsAt);
    if (mode === 'FLEXIBLE') {
        nextStartsAt.setHours(18, 0, 0, 0);
    }

    const startsAtValue = nextStartsAt.getTime();
    if (Number.isNaN(startsAtValue)) {
        throw new Error('Enter a valid date and time.');
    }

    if (startsAtValue <= Date.now()) {
        throw new Error('Choose a future date for your post.');
    }

    return nextStartsAt.toISOString();
}

export default function CreateActivityScreen({ navigation, route }: Props) {
    const insets = useSafeAreaInsets();
    const queryClient = useQueryClient();
    const { t } = useI18n();
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const { user } = useAuth();
    const activityToEdit = route.params?.activity;
    const isEditing = !!activityToEdit;
    const initialType = useMemo(
        () =>
            ACTIVITY_TYPES.includes(
                activityToEdit?.type as (typeof ACTIVITY_TYPES)[number],
            )
                ? (activityToEdit?.type as (typeof ACTIVITY_TYPES)[number])
                : 'GYM',
        [activityToEdit?.type],
    );
    const initialIntensity = useMemo(
        () =>
            INTENSITIES.includes(
                activityToEdit?.intensity as (typeof INTENSITIES)[number],
            )
                ? (activityToEdit?.intensity as (typeof INTENSITIES)[number])
                : 'MEDIUM',
        [activityToEdit?.intensity],
    );

    const [type, setType] = useState<(typeof ACTIVITY_TYPES)[number]>(
        initialType,
    );
    const [title, setTitle] = useState(activityToEdit?.title || '');
    const [notes, setNotes] = useState(activityToEdit?.notes || '');
    const [durationMin, setDurationMin] = useState(
        activityToEdit ? String(activityToEdit.durationMin) : '60',
    );
    const [maxParticipants, setMaxParticipants] = useState(
        activityToEdit?.maxParticipants
            ? String(activityToEdit.maxParticipants)
            : '1',
    );
    const [intensity, setIntensity] =
        useState<(typeof INTENSITIES)[number]>(initialIntensity);
    const [scheduleMode, setScheduleMode] = useState<ScheduleMode>(
        activityToEdit?.isFlexibleSchedule ? 'FLEXIBLE' : 'SCHEDULED',
    );
    const [startsAt, setStartsAt] = useState(() =>
        buildInitialStartsAt(activityToEdit?.startsAt),
    );
    const [visibilityRadiusKm, setVisibilityRadiusKm] = useState(() =>
        getNormalizedRadiusKm(
            activityToEdit?.visibilityRadiusKm ?? user?.discoveryRadiusKm ?? 25,
        ),
    );
    const [activePickerMode, setActivePickerMode] = useState<PickerMode>(null);

    const saveMutation = useMutation({
        mutationFn: (input: CreateActivityInput | UpdateActivityInput) => {
            if (isEditing && activityToEdit) {
                return updateActivity(activityToEdit.id, input);
            }

            return createActivity(input as CreateActivityInput);
        },
        onSuccess: (activity) => {
            queryClient.invalidateQueries({ queryKey: ['upcomingActivities'] });
            queryClient.invalidateQueries({ queryKey: ['matchSuggestions'] });

            if (isEditing) {
                navigation.replace('MatchDetail', {
                    role: 'Created',
                    activity,
                    flashMessage:
                        t(
                            'Post updated. Keep browsing when you are ready to choose your partner.',
                        ),
                });
                return;
            }

            navigation.replace('MatchDetail', {
                role: 'Created',
                activity,
                flashMessage:
                    t(
                        'Your request is live now. Let people show interest first, then review them and choose who you want for the session.',
                    ),
            });
        },
        onError: (error: Error) => {
            Alert.alert(
                isEditing
                    ? t('Could not save changes')
                    : t('Could not post request'),
                error.message || t('Please try again in a moment.'),
            );
        },
    });

    const handlePickerValue = (
        mode: Exclude<PickerMode, null>,
        event: DateTimePickerEvent,
        selectedDate?: Date,
    ) => {
        if (event.type === 'dismissed' || !selectedDate) {
            return;
        }

        setStartsAt((current) =>
            mode === 'date'
                ? mergeDatePart(current, selectedDate)
                : mergeTimePart(current, selectedDate),
        );
    };

    const openNativePicker = (mode: Exclude<PickerMode, null>) => {
        if (Platform.OS === 'android') {
            DateTimePickerAndroid.open({
                value: startsAt,
                mode,
                is24Hour: true,
                onChange: (event, selectedDate) =>
                    handlePickerValue(mode, event, selectedDate),
            });
            return;
        }

        setActivePickerMode((current) => (current === mode ? null : mode));
    };

    const selectScheduleMode = (mode: ScheduleMode) => {
        setScheduleMode(mode);
        setActivePickerMode(null);

        if (mode === 'FLEXIBLE') {
            setStartsAt((current) => {
                const next = new Date(current);
                next.setHours(18, 0, 0, 0);
                return next;
            });
        }
    };

    const submit = () => {
        try {
            const trimmedTitle = title.trim();
            if (!trimmedTitle) {
                throw new Error(t('Add a short title for your partner post.'));
            }

            const parsedDuration = Number(durationMin.trim());
            if (!Number.isFinite(parsedDuration) || parsedDuration <= 0) {
                throw new Error(
                    t('Duration must be a positive number of minutes.'),
                );
            }
            const parsedMaxParticipants = Number(maxParticipants.trim());
            if (
                !Number.isFinite(parsedMaxParticipants) ||
                parsedMaxParticipants < 1 ||
                parsedMaxParticipants > 8
            ) {
                throw new Error(
                    t('Choose between 1 and 8 participant spots.'),
                );
            }

            const startsAtValue = buildStartsAtIso(startsAt, scheduleMode);

            const payload: CreateActivityInput = {
                type,
                title: trimmedTitle,
                ...(notes.trim() ? { notes: notes.trim() } : {}),
                startsAt: startsAtValue,
                visibilityRadiusKm,
                isFlexibleSchedule: scheduleMode === 'FLEXIBLE',
                durationMin: parsedDuration,
                maxParticipants: parsedMaxParticipants,
                intensity,
            };

            saveMutation.mutate(payload);
        } catch (error) {
            Alert.alert(
                t('Check your post'),
                error instanceof Error
                    ? error.message
                    : t('Please review the form and try again.'),
            );
        }
    };

    return (
        <SafeAreaView style={styles.safe}>
            <AmbientScreenBackground variant="create" />
            <ScrollView
                keyboardShouldPersistTaps="handled"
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
                    <Text style={styles.topLabel}>
                        {isEditing
                            ? t('Edit Partner Post')
                            : t('Post Partner Request')}
                    </Text>
                    <View style={styles.iconSpacer} />
                </View>

                <LinearGradient
                    colors={theme.gradients.hero}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.hero}
                >
                    <Text style={styles.heroEyebrow}>
                        {t('LOOKING FOR A PARTNER')}
                    </Text>
                    <Text style={styles.heroTitle}>
                        {isEditing
                            ? t('Adjust your post before you choose')
                            : t('Create the session you want')}
                    </Text>
                    <Text style={styles.heroBody}>
                        {isEditing
                            ? t(
                                  'Update the timing, vibe, or notes so the right match stands out.',
                              )
                            : t(
                                  'Post a flexible training request or lock in a specific session time, then choose the person you want to train with.',
                              )}
                    </Text>
                </LinearGradient>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>{t('Activity Type')}</Text>
                    <View style={styles.chipWrap}>
                        {ACTIVITY_TYPES.map((option) => (
                            <Pressable
                                key={option}
                                style={[
                                    styles.chip,
                                    type === option && styles.chipActive,
                                ]}
                                onPress={() => setType(option)}
                            >
                                <Text
                                    style={[
                                        styles.chipText,
                                        type === option &&
                                            styles.chipTextActive,
                                    ]}
                                >
                                    {t(formatActivityTypeLabel(option))}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                </View>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>{t('Headline')}</Text>
                    <TextInput
                        value={title}
                        onChangeText={setTitle}
                        placeholder={t(
                            'Example: Looking for a gym buddy near Mitte',
                        )}
                        placeholderTextColor={theme.colors.textSoft}
                        style={styles.input}
                    />
                    <Text style={styles.helperText}>
                        {t(
                            'Keep it short and specific so the right people stand out.',
                        )}
                    </Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>{t('Schedule')}</Text>
                    <View style={styles.modeRow}>
                        {([
                            {
                                id: 'FLEXIBLE' as const,
                                label: t('General'),
                                copy: t(
                                    'I am open and can figure out the exact time in chat.',
                                ),
                            },
                            {
                                id: 'SCHEDULED' as const,
                                label: t('Set Time'),
                                copy: t(
                                    'I want a partner for a specific session slot.',
                                ),
                            },
                        ]).map((option) => (
                            <Pressable
                                key={option.id}
                                style={[
                                    styles.modeCard,
                                    scheduleMode === option.id &&
                                        styles.modeCardActive,
                                ]}
                                onPress={() => selectScheduleMode(option.id)}
                            >
                                <Text style={styles.modeTitle}>
                                    {option.label}
                                </Text>
                                <Text style={styles.modeBody}>
                                    {option.copy}
                                </Text>
                            </Pressable>
                        ))}
                    </View>

                    <View style={styles.row}>
                        <View style={styles.halfField}>
                            <Text style={styles.fieldLabel}>
                                {scheduleMode === 'FLEXIBLE'
                                    ? t('Preferred day')
                                    : t('Session date')}
                            </Text>
                            <Pressable
                                style={styles.pickerButton}
                                onPress={() => openNativePicker('date')}
                            >
                                <Text style={styles.pickerButtonText}>
                                    {formatPickerDate(startsAt)}
                                </Text>
                                <Feather
                                    name="calendar"
                                    size={16}
                                    color={theme.colors.primary}
                                />
                            </Pressable>
                        </View>
                        <View style={styles.halfField}>
                            <Text style={styles.fieldLabel}>
                                {scheduleMode === 'FLEXIBLE'
                                    ? t('Duration')
                                    : t('Session time')}
                            </Text>
                            {scheduleMode === 'FLEXIBLE' ? (
                                <TextInput
                                    value={durationMin}
                                    onChangeText={setDurationMin}
                                    placeholder={t('60')}
                                    placeholderTextColor={theme.colors.textSoft}
                                    style={styles.input}
                                    keyboardType="number-pad"
                                />
                            ) : (
                                <Pressable
                                    style={styles.pickerButton}
                                    onPress={() => openNativePicker('time')}
                                >
                                    <Text style={styles.pickerButtonText}>
                                        {formatPickerTime(startsAt)}
                                    </Text>
                                    <Feather
                                        name="clock"
                                        size={16}
                                        color={theme.colors.primary}
                                    />
                                </Pressable>
                            )}
                        </View>
                    </View>

                    {Platform.OS === 'ios' &&
                    activePickerMode &&
                    (scheduleMode === 'SCHEDULED' ||
                        activePickerMode === 'date') ? (
                        <View style={styles.iosPickerWrap}>
                            <DateTimePicker
                                value={startsAt}
                                mode={activePickerMode}
                                display={
                                    activePickerMode === 'date'
                                        ? 'inline'
                                        : 'spinner'
                                }
                                is24Hour
                                onChange={(event, selectedDate) =>
                                    handlePickerValue(
                                        activePickerMode,
                                        event,
                                        selectedDate,
                                    )
                                }
                            />
                            <Pressable
                                style={styles.iosPickerDoneBtn}
                                onPress={() => setActivePickerMode(null)}
                            >
                                <Text style={styles.iosPickerDoneText}>
                                    {t('Done')}
                                </Text>
                            </Pressable>
                        </View>
                    ) : null}

                    {scheduleMode === 'SCHEDULED' ? (
                        <View style={styles.singleField}>
                            <Text style={styles.fieldLabel}>
                                {t('Duration')}
                            </Text>
                            <TextInput
                                value={durationMin}
                                onChangeText={setDurationMin}
                                placeholder={t('60')}
                                placeholderTextColor={theme.colors.textSoft}
                                style={styles.input}
                                keyboardType="number-pad"
                            />
                        </View>
                    ) : null}

                    <Text style={styles.helperText}>
                        {t(
                            'Flexible posts still keep a rough day on the card so people know when you want to train.',
                        )}
                    </Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>
                        {t('Who can see this request?')}
                    </Text>
                    <Text style={styles.helperTextTopless}>
                        {t(
                            'Only people inside this distance can discover and send interest for this post.',
                        )}
                    </Text>
                    <View style={styles.chipWrap}>
                        {DISCOVERY_RADIUS_OPTIONS.map((option) => (
                            <Pressable
                                key={option}
                                style={[
                                    styles.chip,
                                    visibilityRadiusKm === option &&
                                        styles.chipActive,
                                ]}
                                onPress={() => setVisibilityRadiusKm(option)}
                            >
                                <Text
                                    style={[
                                        styles.chipText,
                                        visibilityRadiusKm === option &&
                                            styles.chipTextActive,
                                    ]}
                                >
                                    {t('{distance} km', { distance: option })}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                    <Text style={styles.helperText}>
                        {t(
                            'Someone in another city will not see this unless you choose a wider radius here.',
                        )}
                    </Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>{t('Intensity')}</Text>
                    <View style={styles.chipWrap}>
                        {INTENSITIES.map((option) => (
                            <Pressable
                                key={option}
                                style={[
                                    styles.chip,
                                    intensity === option &&
                                        styles.chipActive,
                                ]}
                                onPress={() => setIntensity(option)}
                            >
                                <Text
                                    style={[
                                        styles.chipText,
                                        intensity === option &&
                                            styles.chipTextActive,
                                    ]}
                                >
                                    {t(option)}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                </View>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>{t('Group size')}</Text>
                    <TextInput
                        value={maxParticipants}
                        onChangeText={setMaxParticipants}
                        placeholder={t('1')}
                        placeholderTextColor={theme.colors.textSoft}
                        style={styles.input}
                        keyboardType="number-pad"
                    />
                    <Text style={styles.helperText}>
                        {t(
                            'Use 1 for a classic partner session, or open a few spots for a small training group.',
                        )}
                    </Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>{t('Extra Notes')}</Text>
                    <TextInput
                        value={notes}
                        onChangeText={setNotes}
                        placeholder={t(
                            'Goals, location specifics, pace, what kind of partner you want...',
                        )}
                        placeholderTextColor={theme.colors.textSoft}
                        style={[styles.input, styles.textArea]}
                        multiline
                        textAlignVertical="top"
                    />
                </View>

                <Pressable
                    style={[
                        styles.primaryBtn,
                        saveMutation.isPending && styles.primaryBtnDisabled,
                    ]}
                    onPress={submit}
                    disabled={saveMutation.isPending}
                >
                    <Text style={styles.primaryBtnText}>
                        {saveMutation.isPending
                            ? isEditing
                                ? t('Saving...')
                                : t('Posting...')
                            : isEditing
                                ? t('Save Changes')
                                : t('Post And Find Partner')}
                    </Text>
                </Pressable>
            </ScrollView>
        </SafeAreaView>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.colors.background },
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
    },
    topLabel: { color: theme.colors.text, fontSize: 16, fontWeight: '800' },
    iconSpacer: { width: 36, height: 36 },
    hero: {
        borderRadius: 24,
        padding: 18,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: theme.colors.borderStrong,
    },
    heroEyebrow: {
        color: theme.mode === 'dark' ? '#D8F7FF' : theme.colors.primary,
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 1,
        marginBottom: 10,
    },
    heroTitle: {
        color: theme.mode === 'dark' ? theme.colors.white : theme.colors.text,
        fontSize: 26,
        fontWeight: '900',
        marginBottom: 8,
    },
    heroBody: {
        color: theme.mode === 'dark' ? '#DCEBFF' : theme.colors.textMuted,
        lineHeight: 20,
    },
    card: {
        backgroundColor: theme.colors.surface,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
        marginBottom: 12,
    },
    sectionTitle: {
        color: theme.colors.text,
        fontSize: 16,
        fontWeight: '900',
        marginBottom: 10,
    },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 999,
        backgroundColor: theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    chipActive: {
        backgroundColor: theme.colors.primarySoft,
        borderColor: theme.colors.primary,
    },
    chipText: { color: theme.colors.textMuted, fontWeight: '700' },
    chipTextActive: { color: theme.colors.primary },
    input: {
        backgroundColor: theme.colors.surfaceAlt,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingHorizontal: 14,
        paddingVertical: 12,
        color: theme.colors.text,
    },
    pickerButton: {
        backgroundColor: theme.colors.surfaceAlt,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingHorizontal: 14,
        paddingVertical: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    pickerButtonText: {
        color: theme.colors.text,
        fontWeight: '700',
    },
    iosPickerWrap: {
        marginTop: 12,
        borderRadius: 18,
        overflow: 'hidden',
        backgroundColor: theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    iosPickerDoneBtn: {
        alignSelf: 'flex-end',
        margin: 12,
        marginTop: 4,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: theme.colors.primary,
    },
    iosPickerDoneText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
    helperText: {
        color: theme.colors.textSoft,
        fontSize: 13,
        lineHeight: 18,
        marginTop: 10,
    },
    helperTextTopless: {
        color: theme.colors.textSoft,
        fontSize: 13,
        lineHeight: 18,
        marginBottom: 12,
    },
    modeRow: { gap: 10, marginBottom: 14 },
    modeCard: {
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        padding: 14,
    },
    modeCardActive: {
        borderColor: theme.colors.primary,
        backgroundColor: theme.colors.primarySoft,
    },
    modeTitle: { color: theme.colors.text, fontWeight: '800', marginBottom: 6 },
    modeBody: { color: theme.colors.textMuted, lineHeight: 18 },
    row: { flexDirection: 'row', gap: 10 },
    halfField: { flex: 1 },
    singleField: { marginTop: 10 },
    fieldLabel: {
        color: theme.colors.textMuted,
        fontSize: 13,
        fontWeight: '700',
        marginBottom: 8,
    },
    textArea: {
        minHeight: 110,
        paddingTop: 14,
    },
    primaryBtn: {
        marginTop: 8,
        paddingVertical: 15,
        borderRadius: 16,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
    },
    primaryBtnDisabled: { opacity: 0.7 },
    primaryBtnText: {
        color: theme.colors.white,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
});
