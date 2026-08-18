// src/screens/auth/RegisterScreen.tsx
import React, { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import DateTimePicker, {
    DateTimePickerAndroid,
    type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/AuthNavigator';
import { useAuth } from '../../store/AuthProvider';
import { useI18n } from '../../i18n/LanguageProvider';
import {
    softShadow,
    useAppTheme,
    type AppTheme,
} from '../../theme/appTheme';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import { formatPublicName } from '../../utils/displayName';
import Avatar from '../../components/common/Avatar';
import { pickProfilePhoto } from '../../utils/profilePhoto';
import { updateMe, uploadMyProfilePicture } from '../../api/userApi';
import {
    resolveCitySuggestion,
    searchCitySuggestions,
    type CitySuggestion,
} from '../../api/locationApi';
import {
    getResolvedLocationLabel,
    resolveCurrentProfileLocation,
    resolveProfileLocationFromCity,
    type ResolvedProfileLocation,
} from '../../utils/profileLocation';
import { DISCOVERY_RADIUS_OPTIONS } from '../../constants/discovery';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

type GenderValue = 'FEMALE' | 'MALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
type StepId = 'name' | 'basics' | 'area' | 'photo' | 'login' | 'preview';

const steps: StepId[] = ['name', 'basics', 'area', 'photo', 'login', 'preview'];
const countryOptions = [
    { code: 'DE', nameEn: 'Germany', nameDe: 'Deutschland' },
    { code: 'AT', nameEn: 'Austria', nameDe: 'Österreich' },
    { code: 'CH', nameEn: 'Switzerland', nameDe: 'Schweiz' },
    { code: 'NL', nameEn: 'Netherlands', nameDe: 'Niederlande' },
    { code: 'BE', nameEn: 'Belgium', nameDe: 'Belgien' },
    { code: 'LU', nameEn: 'Luxembourg', nameDe: 'Luxemburg' },
    { code: 'FR', nameEn: 'France', nameDe: 'Frankreich' },
    { code: 'DK', nameEn: 'Denmark', nameDe: 'Dänemark' },
    { code: 'PL', nameEn: 'Poland', nameDe: 'Polen' },
    { code: 'CZ', nameEn: 'Czechia', nameDe: 'Tschechien' },
    { code: 'IT', nameEn: 'Italy', nameDe: 'Italien' },
    { code: 'ES', nameEn: 'Spain', nameDe: 'Spanien' },
    { code: 'PT', nameEn: 'Portugal', nameDe: 'Portugal' },
    { code: 'GB', nameEn: 'United Kingdom', nameDe: 'Vereinigtes Königreich' },
    { code: 'IE', nameEn: 'Ireland', nameDe: 'Irland' },
    { code: 'SE', nameEn: 'Sweden', nameDe: 'Schweden' },
    { code: 'NO', nameEn: 'Norway', nameDe: 'Norwegen' },
    { code: 'FI', nameEn: 'Finland', nameDe: 'Finnland' },
    { code: 'US', nameEn: 'United States', nameDe: 'Vereinigte Staaten' },
    { code: 'CA', nameEn: 'Canada', nameDe: 'Kanada' },
];

function getDefaultBirthday() {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 25);
    return date;
}

function getMaximumBirthday() {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 18);
    return date;
}

function getMinimumBirthday() {
    return new Date(1920, 0, 1);
}

function toDateIso(date: Date) {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatBirthday(date: Date) {
    return new Intl.DateTimeFormat(undefined, {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
    }).format(date);
}

function getAge(dateIso: string) {
    const dob = new Date(dateIso);
    if (Number.isNaN(dob.getTime())) return null;

    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const birthdayPassed =
        today.getMonth() > dob.getMonth() ||
        (today.getMonth() === dob.getMonth() &&
            today.getDate() >= dob.getDate());

    if (!birthdayPassed) age -= 1;
    return age;
}

function isStrongEnough(password: string) {
    return (
        password.length >= 8 &&
        /[a-z]/.test(password) &&
        /[A-Z]/.test(password) &&
        /\d/.test(password) &&
        /[^\w\s]/.test(password)
    );
}

function isValidEmail(value: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function getCountryOption(country: string) {
    const normalizedCountry = country.trim().toLowerCase();
    return countryOptions.find(
        (option) =>
            option.nameEn.toLowerCase() === normalizedCountry ||
            option.nameDe.toLowerCase() === normalizedCountry ||
            option.code.toLowerCase() === normalizedCountry,
    );
}

export default function RegisterScreen({ navigation }: Props) {
    const { register, updateCurrentUser } = useAuth();
    const { language, t } = useI18n();
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);

    const [stepIndex, setStepIndex] = useState(0);
    const step = steps[stepIndex];
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [birthday, setBirthday] = useState<Date | null>(null);
    const [showIosBirthdayPicker, setShowIosBirthdayPicker] = useState(false);
    const [gender, setGender] = useState<GenderValue>('OTHER');
    const [loading, setLoading] = useState(false);
    const [pickingPhoto, setPickingPhoto] = useState(false);
    const [profilePicture, setProfilePicture] = useState<string | null>(null);
    const [city, setCity] = useState('');
    const [country, setCountry] = useState('');
    const [showCountryPicker, setShowCountryPicker] = useState(false);
    const [citySuggestions, setCitySuggestions] = useState<CitySuggestion[]>([]);
    const [searchingCities, setSearchingCities] = useState(false);
    const [citySearchUnavailable, setCitySearchUnavailable] = useState(false);
    const [resolvedLocation, setResolvedLocation] =
        useState<ResolvedProfileLocation | null>(null);
    const [locationMessage, setLocationMessage] = useState<string | null>(null);
    const [resolvingLocation, setResolvingLocation] = useState(false);
    const [discoveryRadiusKm, setDiscoveryRadiusKm] = useState(25);
    const dateOfBirth = birthday ? toDateIso(birthday) : '';
    const publicNamePreview =
        firstName.trim() || lastName.trim()
            ? formatPublicName({ firstName, lastName })
            : t('First name L.');
    const selectedCountry = getCountryOption(country);
    const countryLabel = selectedCountry
        ? language === 'de'
            ? selectedCountry.nameDe
            : selectedCountry.nameEn
        : country;

    useEffect(() => {
        if (step !== 'area') {
            return;
        }

        const query = city.trim();
        const resolvedCity = resolvedLocation?.city?.trim().toLowerCase();

        if (query.length < 2 || query.toLowerCase() === resolvedCity) {
            setCitySuggestions([]);
            setSearchingCities(false);
            return;
        }

        let cancelled = false;
        setSearchingCities(true);

        const timeout = setTimeout(() => {
            void (async () => {
                try {
                    const suggestions = await searchCitySuggestions({
                        query,
                        countryCode: selectedCountry?.code,
                    });

                    if (!cancelled) {
                        setCitySuggestions(suggestions);
                        setCitySearchUnavailable(false);
                    }
                } catch {
                    if (!cancelled) {
                        setCitySuggestions([]);
                        setCitySearchUnavailable(true);
                    }
                } finally {
                    if (!cancelled) {
                        setSearchingCities(false);
                    }
                }
            })();
        }, 350);

        return () => {
            cancelled = true;
            clearTimeout(timeout);
        };
    }, [city, resolvedLocation?.city, selectedCountry?.code, step]);

    const genderOptions: Array<{ value: GenderValue; label: string }> = [
        { value: 'FEMALE', label: t('Woman') },
        { value: 'MALE', label: t('Man') },
        { value: 'OTHER', label: t('Non-binary') },
        { value: 'PREFER_NOT_TO_SAY', label: t('Prefer not to say') },
    ];

    const validateStep = (targetStep = step) => {
        if (targetStep === 'name') {
            if (!firstName.trim() || !lastName.trim()) {
                Alert.alert(
                    t('Missing name'),
                    t('Add your first and last name so training partners know who they are meeting.'),
                );
                return false;
            }
            return true;
        }

        if (targetStep === 'basics') {
            const age = getAge(dateOfBirth);
            if (!age || age < 18) {
                Alert.alert(
                    t('Check your birthday'),
                    t('FitPartner is for adults 18+. Choose your date of birth to continue.'),
                );
                return false;
            }
            return true;
        }

        if (targetStep === 'area') {
            if (!resolvedLocation && !city.trim()) {
                Alert.alert(
                    t('Add your training area'),
                    t('Use your current location or type your city so nearby discovery works properly.'),
                );
                return false;
            }
            return true;
        }

        if (targetStep === 'photo') {
            if (!profilePicture) {
                Alert.alert(
                    t('Add a profile photo'),
                    t('A clear photo makes real training meetups feel safer and more trustworthy.'),
                );
                return false;
            }
            return true;
        }

        if (targetStep === 'login' && (!email.trim() || !password)) {
            Alert.alert(
                t('Missing login details'),
                t('Add your email and a password to finish your account.'),
            );
            return false;
        }

        if (targetStep === 'login' && !isValidEmail(email)) {
            Alert.alert(
                t('Check your email address'),
                t('Enter a valid email address, like name@example.com.'),
            );
            return false;
        }

        if (targetStep === 'login' && !isStrongEnough(password)) {
            Alert.alert(
                t('Password needs one more rep'),
                t('Use at least 8 characters with uppercase, lowercase, a number, and a special character.'),
            );
            return false;
        }

        return true;
    };

    const goNext = async () => {
        if (!validateStep()) return;

        if (step === 'area' && !resolvedLocation && city.trim()) {
            const didResolve = await handleUseTypedCity();
            if (!didResolve) {
                return;
            }
        }

        setStepIndex((current) => Math.min(current + 1, steps.length - 1));
    };

    const goBack = () => {
        if (stepIndex === 0) {
            navigation.goBack();
            return;
        }

        setStepIndex((current) => Math.max(current - 1, 0));
    };

    const handleBirthdayChange = (
        event: DateTimePickerEvent,
        selectedDate?: Date,
    ) => {
        if (event.type === 'dismissed' || !selectedDate) {
            return;
        }

        setBirthday(selectedDate);

        if (Platform.OS === 'android') {
            setShowIosBirthdayPicker(false);
        }
    };

    const openBirthdayPicker = () => {
        const value = birthday ?? getDefaultBirthday();

        if (Platform.OS === 'android') {
            DateTimePickerAndroid.open({
                value,
                mode: 'date',
                maximumDate: getMaximumBirthday(),
                minimumDate: getMinimumBirthday(),
                onChange: handleBirthdayChange,
            });
            return;
        }

        setShowIosBirthdayPicker((current) => !current);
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

    const markManualLocationAsDirty = (
        nextCity: string,
        nextCountry: string,
    ) => {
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

    const handleSelectCountry = (nextCountry: string) => {
        markManualLocationAsDirty(city, nextCountry);
        setCountry(nextCountry);
        setCitySuggestions([]);
        setShowCountryPicker(false);
    };

    const handleSelectCitySuggestion = async (suggestion: CitySuggestion) => {
        setResolvingLocation(true);
        try {
            const nextLocation = await resolveCitySuggestion(suggestion.placeId);
            setResolvedLocation(nextLocation);
            setCity(nextLocation.city || suggestion.mainText);
            setCountry(nextLocation.country || suggestion.country || country);
            setLocationMessage(t('City matched and ready for discovery.'));
            setCitySuggestions([]);
            setCitySearchUnavailable(false);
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
                return false;
            }

            setResolvedLocation(nextLocation);
            setCity(nextLocation.city || city.trim());
            setCountry(nextLocation.country || country.trim());
            setLocationMessage(t('City matched and ready for discovery.'));
            return true;
        } catch (e: any) {
            Alert.alert(
                t('Could not use this city'),
                e?.message ||
                    t('Try a more specific city, or use your current location.'),
            );
            return false;
        } finally {
            setResolvingLocation(false);
        }
    };

    const onSubmit = async () => {
        if (
            !validateStep('name') ||
            !validateStep('basics') ||
            !validateStep('area') ||
            !validateStep('photo') ||
            !validateStep('login')
        ) {
            return;
        }

        setLoading(true);
        try {
            const registration = await register({
                email: email.trim(),
                password,
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                dateOfBirth,
                gender,
            });
            let nextUser = registration.user;

            if (resolvedLocation) {
                nextUser = await updateMe({
                    location: resolvedLocation,
                    discoveryRadiusKm,
                });
            }

            if (profilePicture?.startsWith('data:image/')) {
                try {
                    nextUser = await uploadMyProfilePicture(profilePicture);
                } catch (photoError: any) {
                    Alert.alert(
                        t('Account created'),
                        photoError?.message ||
                            t('Your account is ready, but we could not upload the photo yet. You can add it from profile setup.'),
                    );
                    return;
                }
            }
            await updateCurrentUser(nextUser);

            Alert.alert(
                t('Account created'),
                registration.verificationEmailSent
                    ? t(
                          'We sent a verification email. If the link feels awkward on mobile, the email also includes a verification code you can paste in the app while finishing your profile setup.',
                      )
                    : t(
                          'Your account was created, but the verification email could not be delivered. Please use resend after the email sender has been fixed.',
                      ),
            );
        } catch (e: any) {
            Alert.alert(
                t('Registration failed'),
                e?.message || t('Please check your details and try again.'),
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
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.container}
                >
                    <View style={styles.topBar}>
                        <Pressable style={styles.backBtn} onPress={goBack}>
                            <Feather
                                name="chevron-left"
                                size={22}
                                color={theme.colors.text}
                            />
                        </Pressable>
                        <View style={styles.progressWrap}>
                            {steps.map((item, index) => (
                                <View
                                    key={item}
                                    style={[
                                        styles.progressDot,
                                        index <= stepIndex && styles.progressDotActive,
                                    ]}
                                />
                            ))}
                        </View>
                    </View>

                    <View style={styles.hero}>
                        <Text style={styles.eyebrow}>{t('Create account')}</Text>
                        <Text style={styles.title}>
                            {step === 'name'
                                ? t('What should training partners call you?')
                                : step === 'basics'
                                  ? t('A few basics for trust')
                                  : step === 'area'
                                    ? t('Where do you want to train?')
                                    : step === 'photo'
                                      ? t('Add a face to the session')
                                      : step === 'login'
                                        ? t('Lock in your login')
                                        : t('Preview your profile')}
                        </Text>
                        <Text style={styles.subtitle}>
                            {step === 'name'
                                ? t('Use your real first name for trust. Your last name helps account safety, but public screens only show your last initial.')
                                : step === 'basics'
                                  ? t('Your birthday keeps FitPartner 18+. Gender helps us address your profile respectfully.')
                                  : step === 'area'
                                    ? t('Nearby sessions only work when we know your training area and how far you are willing to travel.')
                                    : step === 'photo'
                                      ? t('A real photo helps hosts and training partners feel confident before meeting.')
                                      : step === 'login'
                                        ? t('We use email for sign-in, verification, password recovery, and safety messages.')
                                        : t('This is the public version people see before they decide to train with you.')}
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.card,
                            step === 'preview' && styles.previewShell,
                        ]}
                    >
                        {step === 'name' ? (
                            <>
                                <InputRow
                                    icon="user"
                                    value={firstName}
                                    onChangeText={setFirstName}
                                    placeholder={t('First name')}
                                    autoCapitalize="words"
                                    styles={styles}
                                    theme={theme}
                                />
                                <InputRow
                                    icon="users"
                                    value={lastName}
                                    onChangeText={setLastName}
                                    placeholder={t('Last name')}
                                    autoCapitalize="words"
                                    styles={styles}
                                    theme={theme}
                                />
                                <View style={styles.tipBox}>
                                    <Feather
                                        name="shield"
                                        size={16}
                                        color={theme.colors.primary}
                                    />
                                    <Text style={styles.tipText}>
                                        {t(
                                            'For privacy, training partners see your first name and last initial, like {name}.',
                                            { name: publicNamePreview },
                                        )}
                                    </Text>
                                </View>
                            </>
                        ) : step === 'basics' ? (
                            <>
                                <Pressable
                                    style={styles.birthdayButton}
                                    onPress={openBirthdayPicker}
                                >
                                    <View style={styles.birthdayIcon}>
                                        <Feather
                                            name="calendar"
                                            size={18}
                                            color={theme.colors.primary}
                                        />
                                    </View>
                                    <View style={styles.birthdayCopy}>
                                        <Text style={styles.birthdayLabel}>
                                            {t('Date of birth')}
                                        </Text>
                                        <Text
                                            style={[
                                                styles.birthdayValue,
                                                !birthday && styles.birthdayPlaceholder,
                                            ]}
                                        >
                                            {birthday
                                                ? formatBirthday(birthday)
                                                : t('Choose your birthday')}
                                        </Text>
                                    </View>
                                    <Feather
                                        name={
                                            showIosBirthdayPicker
                                                ? 'chevron-up'
                                                : 'chevron-down'
                                        }
                                        size={18}
                                        color={theme.colors.textSoft}
                                    />
                                </Pressable>
                                {Platform.OS === 'ios' &&
                                showIosBirthdayPicker ? (
                                    <View style={styles.iosPickerWrap}>
                                        <DateTimePicker
                                            value={
                                                birthday ?? getDefaultBirthday()
                                            }
                                            mode="date"
                                            display="spinner"
                                            themeVariant="dark"
                                            textColor={theme.colors.white}
                                            accentColor={theme.colors.primary}
                                            maximumDate={getMaximumBirthday()}
                                            minimumDate={getMinimumBirthday()}
                                            onChange={handleBirthdayChange}
                                        />
                                        <Pressable
                                            style={styles.doneButton}
                                            onPress={() =>
                                                setShowIosBirthdayPicker(false)
                                            }
                                        >
                                            <Text style={styles.doneButtonText}>
                                                {t('Done')}
                                            </Text>
                                        </Pressable>
                                    </View>
                                ) : null}
                                <Text style={styles.fieldHint}>
                                    {t('Your birth date is used for age eligibility and is not shown as your full birthday.')}
                                </Text>
                                <Text style={styles.sectionLabel}>
                                    {t('Gender')}
                                </Text>
                                <View style={styles.chipGrid}>
                                    {genderOptions.map((option) => {
                                        const active = option.value === gender;
                                        return (
                                            <Pressable
                                                key={option.value}
                                                style={[
                                                    styles.genderChip,
                                                    active && styles.genderChipActive,
                                                ]}
                                                onPress={() => setGender(option.value)}
                                            >
                                                <Text
                                                    style={[
                                                        styles.genderChipText,
                                                        active && styles.genderChipTextActive,
                                                    ]}
                                                >
                                                    {option.label}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            </>
                        ) : step === 'area' ? (
                            <>
                                <View style={styles.areaGuide}>
                                    <View style={styles.areaGuideIcon}>
                                        <Feather
                                            name="map-pin"
                                            size={17}
                                            color={theme.colors.primary}
                                        />
                                    </View>
                                    <Text style={styles.areaGuideText}>
                                        {t(
                                            'Type your city, or use your current area. We will confirm the city when you continue.',
                                        )}
                                    </Text>
                                </View>
                                <InputRow
                                    icon="map-pin"
                                    value={city}
                                    onChangeText={(nextCity) => {
                                        markManualLocationAsDirty(
                                            nextCity,
                                            country,
                                        );
                                        setCity(nextCity);
                                    }}
                                    placeholder={t('Search city')}
                                    autoCapitalize="words"
                                    styles={styles}
                                    theme={theme}
                                />
                                {searchingCities ? (
                                    <View style={styles.citySearchStatus}>
                                        <ActivityIndicator
                                            size="small"
                                            color={theme.colors.primary}
                                        />
                                        <Text style={styles.citySearchText}>
                                            {t('Searching cities...')}
                                        </Text>
                                    </View>
                                ) : citySuggestions.length > 0 ? (
                                    <View style={styles.citySuggestionList}>
                                        {citySuggestions.map((suggestion) => (
                                            <Pressable
                                                key={suggestion.placeId}
                                                style={styles.citySuggestion}
                                                onPress={() =>
                                                    handleSelectCitySuggestion(
                                                        suggestion,
                                                    )
                                                }
                                            >
                                                <View
                                                    style={
                                                        styles.citySuggestionIcon
                                                    }
                                                >
                                                    <Feather
                                                        name="map-pin"
                                                        size={14}
                                                        color={
                                                            theme.colors.primary
                                                        }
                                                    />
                                                </View>
                                                <View
                                                    style={
                                                        styles.citySuggestionCopy
                                                    }
                                                >
                                                    <Text
                                                        style={
                                                            styles.citySuggestionTitle
                                                        }
                                                    >
                                                        {suggestion.mainText}
                                                    </Text>
                                                    {suggestion.secondaryText ? (
                                                        <Text
                                                            style={
                                                                styles.citySuggestionSubtitle
                                                            }
                                                        >
                                                            {
                                                                suggestion.secondaryText
                                                            }
                                                        </Text>
                                                    ) : null}
                                                </View>
                                            </Pressable>
                                        ))}
                                    </View>
                                ) : citySearchUnavailable &&
                                  city.trim().length >= 2 ? (
                                    <Text style={styles.areaInlineHint}>
                                        {t(
                                            'City search is unavailable, but you can still continue with this city.',
                                        )}
                                    </Text>
                                ) : null}
                                <Pressable
                                    style={styles.countrySelect}
                                    onPress={() => setShowCountryPicker(true)}
                                >
                                    <Feather
                                        name="globe"
                                        size={18}
                                        color={theme.colors.textSoft}
                                    />
                                    <Text
                                        style={[
                                            styles.countrySelectText,
                                            !countryLabel &&
                                                styles.countrySelectPlaceholder,
                                        ]}
                                    >
                                        {countryLabel || t('Select country')}
                                    </Text>
                                    <Feather
                                        name="chevron-down"
                                        size={18}
                                        color={theme.colors.textSoft}
                                    />
                                </Pressable>
                                <Pressable
                                    style={[
                                        styles.locationButton,
                                        resolvingLocation &&
                                            styles.locationButtonDisabled,
                                    ]}
                                    onPress={handleUseCurrentLocation}
                                    disabled={resolvingLocation}
                                >
                                    <Feather
                                        name="navigation"
                                        size={16}
                                        color={theme.colors.white}
                                    />
                                    <Text style={styles.locationButtonText}>
                                        {resolvingLocation
                                            ? t('Finding your area...')
                                            : t('Use current area instead')}
                                    </Text>
                                </Pressable>
                                <Text style={styles.areaInlineHint}>
                                    {resolvedLocation
                                        ? t('Area confirmed')
                                        : city.trim()
                                          ? t('We will confirm this city when you continue.')
                                          : t('Type a city, or use your current area.')}
                                </Text>
                                {resolvedLocation ? (
                                    <View style={styles.locationPreview}>
                                        <Feather
                                            name="check-circle"
                                            size={16}
                                            color={theme.colors.primary}
                                        />
                                        <View style={{ flex: 1 }}>
                                            <Text
                                                style={
                                                    styles.locationPreviewTitle
                                                }
                                            >
                                                {getResolvedLocationLabel(
                                                    resolvedLocation,
                                                )}
                                            </Text>
                                            <Text
                                                style={
                                                    styles.locationPreviewText
                                                }
                                            >
                                                {locationMessage ||
                                                    t(
                                                        'Sessions will stay local to this training area.',
                                                    )}
                                            </Text>
                                        </View>
                                    </View>
                                ) : null}
                                <View style={styles.radiusHeaderRow}>
                                    <Text style={styles.sectionLabel}>
                                        {t('Preferred radius')}
                                    </Text>
                                    <Text style={styles.radiusValue}>
                                        {t('{distance} km', {
                                            distance: discoveryRadiusKm,
                                        })}
                                    </Text>
                                </View>
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={styles.radiusRail}
                                >
                                    {DISCOVERY_RADIUS_OPTIONS.map((option) => {
                                        const active =
                                            discoveryRadiusKm === option;
                                        return (
                                            <Pressable
                                                key={option}
                                                style={[
                                                    styles.radiusChip,
                                                    active &&
                                                        styles.radiusChipActive,
                                                ]}
                                                onPress={() =>
                                                    setDiscoveryRadiusKm(option)
                                                }
                                            >
                                                <Text
                                                    style={[
                                                        styles.radiusChipText,
                                                        active &&
                                                            styles.radiusChipTextActive,
                                                    ]}
                                                >
                                                    {t('{distance} km', {
                                                        distance: option,
                                                    })}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </ScrollView>
                                <View style={styles.radiusHintBox}>
                                    <Feather
                                        name="sliders"
                                        size={15}
                                        color={theme.colors.primary}
                                    />
                                    <Text style={styles.radiusHintText}>
                                        {t(
                                            'You can change this anytime from your profile.',
                                        )}
                                    </Text>
                                </View>
                            </>
                        ) : step === 'photo' ? (
                            <View style={styles.photoStep}>
                                <Avatar
                                    uri={profilePicture}
                                    name={publicNamePreview}
                                    size={132}
                                />
                                <Text style={styles.photoTitle}>
                                    {profilePicture
                                        ? t('Photo added')
                                        : t('Choose a clear profile photo')}
                                </Text>
                                <Text style={styles.photoBody}>
                                    {t(
                                        'People do not need your full name, but they should be able to recognize who they are meeting at the gym, studio, or running spot.',
                                    )}
                                </Text>
                                <Pressable
                                    style={styles.photoButton}
                                    onPress={handlePickPhoto}
                                    disabled={pickingPhoto}
                                >
                                    <Feather
                                        name="image"
                                        size={17}
                                        color={theme.colors.primary}
                                    />
                                    <Text style={styles.photoButtonText}>
                                        {pickingPhoto
                                            ? t('Opening photos...')
                                            : profilePicture
                                              ? t('Change photo')
                                              : t('Choose photo')}
                                    </Text>
                                </Pressable>
                            </View>
                        ) : step === 'preview' ? (
                            <View style={styles.previewWrap}>
                                <LinearGradient
                                    colors={
                                        theme.mode === 'dark'
                                            ? ['#13233A', '#0D1526', '#06111F']
                                            : ['#F8FBFF', '#EEF6FF', '#E3F0FF']
                                    }
                                    style={styles.previewCard}
                                >
                                    <View style={styles.previewMedia}>
                                        {profilePicture ? (
                                            <Image
                                                source={{ uri: profilePicture }}
                                                style={styles.previewMediaImage}
                                                resizeMode="cover"
                                            />
                                        ) : (
                                            <Avatar
                                                uri={profilePicture}
                                                name={publicNamePreview}
                                                size={128}
                                            />
                                        )}
                                    </View>
                                    <View style={styles.previewInfo}>
                                        <Text style={styles.previewName}>
                                            {publicNamePreview}
                                            {dateOfBirth
                                                ? `, ${getAge(dateOfBirth) || ''}`
                                                : ''}
                                        </Text>
                                        <Text style={styles.previewMeta}>
                                            {resolvedLocation
                                                ? getResolvedLocationLabel(
                                                      resolvedLocation,
                                                  )
                                                : t('Training partner')}{' '}
                                            •{' '}
                                            {t('{distance} km', {
                                                distance: discoveryRadiusKm,
                                            })}
                                        </Text>
                                        <Text style={styles.previewNote}>
                                            {t(
                                                'Add training goals and a short bio after account creation.',
                                            )}
                                        </Text>
                                    </View>
                                </LinearGradient>
                                <View style={styles.previewEditRow}>
                                    <Pressable
                                        style={styles.previewEditLink}
                                        onPress={() => setStepIndex(3)}
                                    >
                                        <Feather
                                            name="camera"
                                            size={15}
                                            color={theme.colors.primary}
                                        />
                                        <Text style={styles.secondaryEditText}>
                                            {t('Change photo')}
                                        </Text>
                                    </Pressable>
                                    <Pressable
                                        style={styles.previewEditLink}
                                        onPress={() => setStepIndex(2)}
                                    >
                                        <Feather
                                            name="map-pin"
                                            size={15}
                                            color={theme.colors.primary}
                                        />
                                        <Text style={styles.secondaryEditText}>
                                            {t('Change area')}
                                        </Text>
                                    </Pressable>
                                </View>
                            </View>
                        ) : (
                            <>
                                <InputRow
                                    icon="mail"
                                    value={email}
                                    onChangeText={setEmail}
                                    placeholder={t('Email')}
                                    autoCapitalize="none"
                                    keyboardType="email-address"
                                    autoComplete="email"
                                    styles={styles}
                                    theme={theme}
                                />
                                <InputRow
                                    icon="lock"
                                    value={password}
                                    onChangeText={setPassword}
                                    placeholder={t('Password')}
                                    secureTextEntry
                                    autoComplete="password-new"
                                    styles={styles}
                                    theme={theme}
                                />
                                <View style={styles.passwordChecklist}>
                                    <CheckItem
                                        label={t('8+ characters')}
                                        done={password.length >= 8}
                                        styles={styles}
                                        theme={theme}
                                    />
                                    <CheckItem
                                        label={t('Uppercase, lowercase, number, symbol')}
                                        done={isStrongEnough(password)}
                                        styles={styles}
                                        theme={theme}
                                    />
                                </View>
                                <Text style={styles.legalText}>
                                    {t('By creating an account, you agree to our ')}
                                    <Text
                                        style={styles.link}
                                        onPress={() =>
                                            navigation.navigate('Legal', {
                                                document: 'terms',
                                            })
                                        }
                                    >
                                        {t('Terms')}
                                    </Text>
                                    {t(' and acknowledge our ')}
                                    <Text
                                        style={styles.link}
                                        onPress={() =>
                                            navigation.navigate('Legal', {
                                                document: 'privacy',
                                            })
                                        }
                                    >
                                        {t('Privacy Policy')}
                                    </Text>
                                    {t('.')}
                                </Text>
                            </>
                        )}
                    </View>

                    <Pressable
                        style={[
                            styles.primaryButton,
                            loading && styles.disabled,
                        ]}
                        onPress={step === 'preview' ? onSubmit : goNext}
                        disabled={loading}
                    >
                        <LinearGradient
                            colors={theme.gradients.primary}
                            style={StyleSheet.absoluteFill}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        />
                        {loading ? (
                            <ActivityIndicator color={theme.colors.white} />
                        ) : (
                            <>
                                <Text style={styles.primaryButtonText}>
                                    {step === 'login'
                                        ? t('Preview profile')
                                        : step === 'preview'
                                        ? t('Create account')
                                        : t('Continue')}
                                </Text>
                                <Feather
                                    name="arrow-right"
                                    size={18}
                                    color={theme.colors.white}
                                />
                            </>
                        )}
                    </Pressable>

                    <View style={styles.footerRow}>
                        <Text style={styles.footerText}>
                            {t('Already have an account? ')}
                        </Text>
                        <Pressable onPress={() => navigation.replace('Login')}>
                            <Text style={styles.linkStrong}>{t('Log in')}</Text>
                        </Pressable>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
            <Modal
                visible={showCountryPicker}
                transparent
                animationType="fade"
                onRequestClose={() => setShowCountryPicker(false)}
            >
                <Pressable
                    style={styles.modalBackdrop}
                    onPress={() => setShowCountryPicker(false)}
                >
                    <Pressable style={styles.countrySheet}>
                        <View style={styles.sheetHeader}>
                            <Text style={styles.sheetTitle}>
                                {t('Select country')}
                            </Text>
                            <Pressable
                                style={styles.sheetClose}
                                onPress={() => setShowCountryPicker(false)}
                            >
                                <Feather
                                    name="x"
                                    size={20}
                                    color={theme.colors.text}
                                />
                            </Pressable>
                        </View>
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.countryList}
                        >
                            {countryOptions.map((option) => {
                                const label =
                                    language === 'de'
                                        ? option.nameDe
                                        : option.nameEn;
                                const active =
                                    selectedCountry?.code === option.code;

                                return (
                                    <Pressable
                                        key={option.code}
                                        style={[
                                            styles.countryOption,
                                            active &&
                                                styles.countryOptionActive,
                                        ]}
                                        onPress={() =>
                                            handleSelectCountry(option.nameEn)
                                        }
                                    >
                                        <Text
                                            style={[
                                                styles.countryOptionText,
                                                active &&
                                                    styles.countryOptionTextActive,
                                            ]}
                                        >
                                            {label}
                                        </Text>
                                        {active ? (
                                            <Feather
                                                name="check"
                                                size={18}
                                                color={theme.colors.primary}
                                            />
                                        ) : null}
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    </Pressable>
                </Pressable>
            </Modal>
        </SafeAreaView>
    );
}

function InputRow({
    icon,
    styles,
    theme,
    ...inputProps
}: React.ComponentProps<typeof TextInput> & {
    icon: React.ComponentProps<typeof Feather>['name'];
    styles: ReturnType<typeof createStyles>;
    theme: AppTheme;
}) {
    return (
        <View style={styles.inputWrap}>
            <Feather name={icon} size={18} color={theme.colors.textSoft} />
            <TextInput
                {...inputProps}
                style={styles.input}
                placeholderTextColor={theme.colors.textSoft}
            />
        </View>
    );
}

function CheckItem({
    label,
    done,
    styles,
    theme,
}: {
    label: string;
    done: boolean;
    styles: ReturnType<typeof createStyles>;
    theme: AppTheme;
}) {
    return (
        <View style={styles.checkRow}>
            <Feather
                name={done ? 'check-circle' : 'circle'}
                size={15}
                color={done ? theme.colors.primary : theme.colors.textSoft}
            />
            <Text style={styles.checkText}>{label}</Text>
        </View>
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
        paddingTop: 12,
        paddingBottom: 28,
        justifyContent: 'center',
    },
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 28,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
    },
    progressWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
    },
    progressDot: {
        width: 28,
        height: 5,
        borderRadius: 999,
        backgroundColor: theme.colors.border,
    },
    progressDotActive: {
        backgroundColor: theme.colors.primary,
    },
    hero: {
        marginBottom: 22,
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
        color: theme.colors.text,
        fontSize: 32,
        lineHeight: 38,
        fontWeight: '900',
    },
    subtitle: {
        color: theme.colors.textMuted,
        lineHeight: 21,
        marginTop: 10,
        fontWeight: '700',
    },
    card: {
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 24,
        padding: 14,
        gap: 12,
        ...softShadow,
    },
    inputWrap: {
        minHeight: 56,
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
        paddingHorizontal: 10,
        paddingVertical: Platform.select({ ios: 12, android: 8 }),
        color: theme.colors.text,
        fontSize: 16,
        fontWeight: '700',
    },
    countrySelect: {
        minHeight: 56,
        borderRadius: 17,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    countrySelectText: {
        flex: 1,
        paddingHorizontal: 10,
        color: theme.colors.text,
        fontSize: 16,
        fontWeight: '800',
    },
    countrySelectPlaceholder: {
        color: theme.colors.textSoft,
    },
    citySearchStatus: {
        minHeight: 42,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        paddingHorizontal: 12,
    },
    citySearchText: {
        color: theme.colors.textMuted,
        fontWeight: '800',
    },
    citySuggestionList: {
        borderRadius: 17,
        borderWidth: 1,
        borderColor:
            theme.mode === 'dark'
                ? 'rgba(74,205,255,0.18)'
                : theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        padding: 6,
        gap: 4,
    },
    citySuggestion: {
        minHeight: 54,
        borderRadius: 13,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 10,
        paddingVertical: 8,
    },
    citySuggestionIcon: {
        width: 32,
        height: 32,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(74,205,255,0.1)'
                : theme.colors.primarySoft,
    },
    citySuggestionCopy: {
        flex: 1,
    },
    citySuggestionTitle: {
        color: theme.colors.text,
        fontWeight: '900',
    },
    citySuggestionSubtitle: {
        color: theme.colors.textMuted,
        fontSize: 12,
        fontWeight: '700',
        marginTop: 2,
    },
    tipBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        borderRadius: 16,
        backgroundColor: theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 13,
    },
    tipText: {
        flex: 1,
        color: theme.colors.textMuted,
        lineHeight: 19,
        fontWeight: '700',
    },
    fieldHint: {
        color: theme.colors.textMuted,
        lineHeight: 19,
        fontWeight: '700',
        paddingHorizontal: 2,
    },
    birthdayButton: {
        minHeight: 68,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    birthdayIcon: {
        width: 38,
        height: 38,
        borderRadius: 14,
        backgroundColor: theme.colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
    },
    birthdayCopy: {
        flex: 1,
    },
    birthdayLabel: {
        color: theme.colors.textSoft,
        fontSize: 12,
        fontWeight: '900',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: 4,
    },
    birthdayValue: {
        color: theme.colors.text,
        fontSize: 17,
        fontWeight: '900',
    },
    birthdayPlaceholder: {
        color: theme.colors.textSoft,
    },
    iosPickerWrap: {
        borderRadius: 18,
        borderWidth: 1,
        borderColor:
            theme.mode === 'dark'
                ? 'rgba(74,205,255,0.24)'
                : theme.colors.border,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(8,18,35,0.96)'
                : theme.colors.surfaceAlt,
        overflow: 'hidden',
    },
    doneButton: {
        alignSelf: 'flex-end',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    doneButtonText: {
        color: theme.colors.primary,
        fontWeight: '900',
    },
    locationButton: {
        minHeight: 48,
        borderRadius: 16,
        backgroundColor: theme.colors.primary,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 12,
        ...softShadow,
    },
    locationButtonText: {
        color: theme.colors.white,
        fontWeight: '900',
        textAlign: 'center',
    },
    locationButtonDisabled: {
        opacity: 0.6,
    },
    areaGuide: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        borderRadius: 16,
        borderWidth: 1,
        borderColor:
            theme.mode === 'dark'
                ? 'rgba(74,205,255,0.18)'
                : theme.colors.border,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(74,205,255,0.07)'
                : theme.colors.primarySoft,
        padding: 12,
    },
    areaGuideIcon: {
        width: 34,
        height: 34,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(74,205,255,0.12)'
                : theme.colors.surface,
    },
    areaGuideText: {
        flex: 1,
        color: theme.colors.textMuted,
        lineHeight: 19,
        fontWeight: '800',
    },
    areaInlineHint: {
        color: theme.colors.textMuted,
        fontWeight: '800',
        lineHeight: 19,
        paddingHorizontal: 2,
    },
    locationPreview: {
        borderRadius: 16,
        borderWidth: 1,
        borderColor:
            theme.mode === 'dark'
                ? 'rgba(74,205,255,0.22)'
                : theme.colors.border,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(74,205,255,0.08)'
                : theme.colors.surfaceAlt,
        padding: 12,
        flexDirection: 'row',
        gap: 10,
        alignItems: 'flex-start',
    },
    locationPreviewTitle: {
        color: theme.colors.text,
        fontWeight: '900',
        marginBottom: 3,
    },
    locationPreviewText: {
        color: theme.colors.textMuted,
        lineHeight: 19,
        fontWeight: '700',
    },
    radiusHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        marginTop: 2,
    },
    radiusValue: {
        color: theme.colors.primary,
        fontWeight: '900',
    },
    radiusRail: {
        gap: 9,
        paddingRight: 2,
        paddingBottom: 2,
    },
    radiusChip: {
        minWidth: 76,
        minHeight: 40,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        paddingHorizontal: 14,
    },
    radiusChipActive: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    radiusChipText: {
        color: theme.colors.text,
        fontWeight: '900',
        textAlign: 'center',
    },
    radiusChipTextActive: {
        color: theme.colors.white,
    },
    radiusHintBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        borderRadius: 14,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(74,205,255,0.08)'
                : theme.colors.primarySoft,
        padding: 11,
    },
    radiusHintText: {
        flex: 1,
        color: theme.colors.textMuted,
        lineHeight: 18,
        fontWeight: '700',
    },
    sectionLabel: {
        color: theme.colors.text,
        fontWeight: '900',
        marginTop: 2,
        paddingHorizontal: 2,
    },
    chipGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    genderChip: {
        flexGrow: 1,
        flexBasis: '47%',
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        paddingHorizontal: 10,
    },
    genderChipActive: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    genderChipText: {
        color: theme.colors.text,
        fontWeight: '900',
        textAlign: 'center',
    },
    genderChipTextActive: {
        color: theme.colors.white,
    },
    passwordChecklist: {
        gap: 8,
        paddingHorizontal: 2,
    },
    photoStep: {
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
    },
    photoTitle: {
        color: theme.colors.text,
        fontSize: 21,
        fontWeight: '900',
        textAlign: 'center',
        marginTop: 4,
    },
    photoBody: {
        color: theme.colors.textMuted,
        lineHeight: 20,
        fontWeight: '700',
        textAlign: 'center',
        paddingHorizontal: 4,
    },
    photoButton: {
        minHeight: 48,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        alignSelf: 'stretch',
    },
    photoButtonText: {
        color: theme.colors.text,
        fontWeight: '900',
    },
    previewWrap: {
        gap: 14,
    },
    previewShell: {
        backgroundColor: 'transparent',
        borderColor: 'transparent',
        padding: 0,
        shadowOpacity: 0,
        elevation: 0,
    },
    previewCard: {
        borderRadius: 26,
        padding: 0,
        overflow: 'hidden',
        ...softShadow,
    },
    previewMedia: {
        height: 252,
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(74,205,255,0.08)'
                : theme.colors.primarySoft,
    },
    previewMediaImage: {
        width: '100%',
        height: '100%',
    },
    previewInfo: {
        width: '100%',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 18,
        paddingTop: 18,
        paddingBottom: 20,
    },
    previewName: {
        color: theme.colors.text,
        fontSize: 27,
        lineHeight: 32,
        fontWeight: '900',
        textAlign: 'center',
    },
    previewMeta: {
        color: theme.colors.textMuted,
        fontWeight: '800',
        textAlign: 'center',
    },
    previewNote: {
        color: theme.colors.textMuted,
        lineHeight: 20,
        fontWeight: '700',
        textAlign: 'center',
    },
    previewEditRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 10,
    },
    previewEditLink: {
        minHeight: 38,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 7,
        paddingHorizontal: 8,
    },
    secondaryEditText: {
        color: theme.colors.primary,
        fontWeight: '900',
        textAlign: 'center',
    },
    checkRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    checkText: {
        color: theme.colors.textMuted,
        fontWeight: '700',
        flex: 1,
    },
    legalText: {
        color: theme.colors.textMuted,
        lineHeight: 20,
        textAlign: 'center',
        paddingHorizontal: 4,
    },
    link: {
        color: theme.colors.primary,
        fontWeight: '900',
    },
    primaryButton: {
        minHeight: 56,
        borderRadius: 18,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 9,
        marginTop: 18,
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
    footerRow: {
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
    linkStrong: {
        color: theme.colors.primary,
        fontSize: 15,
        fontWeight: '900',
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(0,0,0,0.62)'
                : 'rgba(9,18,32,0.38)',
        justifyContent: 'flex-end',
        padding: 18,
    },
    countrySheet: {
        maxHeight: '72%',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        padding: 14,
        ...softShadow,
    },
    sheetHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 8,
    },
    sheetTitle: {
        color: theme.colors.text,
        fontSize: 18,
        fontWeight: '900',
    },
    sheetClose: {
        width: 38,
        height: 38,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
    },
    countryList: {
        gap: 8,
        paddingBottom: 4,
    },
    countryOption: {
        minHeight: 48,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceAlt,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    countryOptionActive: {
        borderColor: theme.colors.primary,
        backgroundColor:
            theme.mode === 'dark'
                ? 'rgba(74,205,255,0.1)'
                : theme.colors.primarySoft,
    },
    countryOptionText: {
        flex: 1,
        color: theme.colors.text,
        fontWeight: '800',
    },
    countryOptionTextActive: {
        color: theme.colors.primary,
        fontWeight: '900',
    },
});
