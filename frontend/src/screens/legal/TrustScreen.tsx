import React, { useMemo } from 'react';
import {
    Alert,
    Linking,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import { useI18n, type AppLanguage } from '../../i18n/LanguageProvider';
import { useAppTheme, type AppTheme } from '../../theme/appTheme';

type TrustDocument = 'support' | 'feedback' | 'rules' | 'safety';

type TrustRoute = RouteProp<
    {
        Trust: { document: TrustDocument };
    },
    'Trust'
>;

type TrustSection = {
    title: string;
    body: string;
};

type TrustContent = {
    title: string;
    subtitle: string;
    icon: React.ComponentProps<typeof Feather>['name'];
    sections: TrustSection[];
    primaryAction?: {
        label: string;
        subject: string;
        body: string;
    };
};

const SUPPORT_EMAIL = 'info@aurillia.de';

function getTrustContent(document: TrustDocument, language: AppLanguage): TrustContent {
    const de = language === 'de';

    if (document === 'feedback') {
        return de
            ? {
                title: 'Beta-Feedback',
                subtitle: 'Sag uns, was kaputt, verwirrend oder unsicher wirkt.',
                icon: 'message-square',
                sections: [
                    {
                        title: 'Was hilft',
                        body: 'Screenshots, Geraet, App-Version, Uhrzeit, betroffene Session und eine kurze Beschreibung, was du erwartet hast und was passiert ist.',
                    },
                    {
                        title: 'Beta-Hinweis',
                        body: 'FitPartner ist vor dem oeffentlichen Launch noch in der Beta. Fehler, Push-Probleme, UI-Kanten und unklare Texte koennen vorkommen. Bitte melde besonders alles, was Sicherheit oder Vertrauen betrifft.',
                    },
                ],
                primaryAction: {
                    label: 'Feedback senden',
                    subject: 'FitPartner Beta-Feedback',
                    body: 'Hi FitPartner Team,\n\nFeedback:\n\nGeraet/App-Version:\n\nWas ist passiert:\n\nWas haette ich erwartet:\n',
                },
            }
            : {
                title: 'Beta Feedback',
                subtitle: 'Tell us what feels broken, confusing, or unsafe.',
                icon: 'message-square',
                sections: [
                    {
                        title: 'What helps',
                        body: 'Screenshots, device, app version, time, affected session, and a short description of what you expected and what happened.',
                    },
                    {
                        title: 'Beta note',
                        body: 'FitPartner is still in beta before public launch. Bugs, push issues, UI rough edges, and unclear copy may happen. Please report anything that affects safety or trust especially quickly.',
                    },
                ],
                primaryAction: {
                    label: 'Send feedback',
                    subject: 'FitPartner Beta Feedback',
                    body: 'Hi FitPartner team,\n\nFeedback:\n\nDevice/app version:\n\nWhat happened:\n\nWhat I expected:\n',
                },
            };
    }

    if (document === 'rules') {
        return de
            ? {
                title: 'Community-Regeln',
                subtitle: 'Trainingsfokus, Respekt und echte Sessions zuerst.',
                icon: 'check-square',
                sections: [
                    {
                        title: 'Erlaubt und erwuenscht',
                        body: 'Echte Trainingssessions erstellen, respektvoll Interesse senden, klare Treffpunkte vereinbaren, rechtzeitig absagen, ehrliches Feedback geben und andere beim sicheren Training unterstuetzen.',
                    },
                    {
                        title: 'Nicht erlaubt',
                        body: 'Dating-Nutzung, sexuelle oder unangemessene Nachrichten, Belaestigung, Spam, Fake-Profile, Drohungen, Hassrede, Betrug, Druck zu unsicheren Uebungen, Missbrauch von Fotos oder Kontaktaufnahme ohne Trainingsbezug.',
                    },
                    {
                        title: 'Durchsetzung',
                        body: 'Wir koennen Inhalte, Sessions, Interessen, Nachrichten oder Konten pruefen, einschraenken oder entfernen. Wiederholte No-Shows, Sicherheitsmeldungen oder Regelverstoesse koennen zu Sperren fuehren.',
                    },
                ],
            }
            : {
                title: 'Community Rules',
                subtitle: 'Training context, respect, and real sessions first.',
                icon: 'check-square',
                sections: [
                    {
                        title: 'Allowed and encouraged',
                        body: 'Create real training sessions, send respectful interest, agree on clear meeting points, cancel in time, give honest feedback, and help others train safely.',
                    },
                    {
                        title: 'Not allowed',
                        body: 'Dating use, sexual or inappropriate messages, harassment, spam, fake profiles, threats, hate speech, scams, pressure to do unsafe exercises, misuse of photos, or contact without training context.',
                    },
                    {
                        title: 'Enforcement',
                        body: 'We may review, restrict, or remove content, sessions, interests, messages, or accounts. Repeated no-shows, safety reports, or rule violations may lead to restrictions or bans.',
                    },
                ],
            };
    }

    if (document === 'safety') {
        return de
            ? {
                title: 'Sicherheitstipps',
                subtitle: 'Ein paar klare Regeln fuer neue Trainingskontakte.',
                icon: 'alert-triangle',
                sections: [
                    {
                        title: 'Treffen',
                        body: 'Triff dich beim ersten Mal an bekannten, oeffentlichen Trainingsorten wie Gym-Eingang, Studio-Lobby, Laufgruppe oder gut besuchtem Park. Teile keine Privatadresse, wenn du dich damit nicht wohl fuehlst.',
                    },
                    {
                        title: 'Vor dem Training',
                        body: 'Pruefe Sessiondetails, Trainingslevel, Treffpunkt und Erwartungen. Sage ab, wenn etwas nicht passt. Informiere eine vertraute Person, wenn du dich mit jemand Neuem triffst.',
                    },
                    {
                        title: 'Training und Gesundheit',
                        body: 'Du bist selbst fuer dein Training verantwortlich. Waehle Gewichte, Tempo und Uebungen passend zu deinem Koennen. FitPartner ersetzt keine medizinische Beratung, keine Trainerbetreuung und keine Notfallhilfe.',
                    },
                    {
                        title: 'Wenn etwas unsicher ist',
                        body: 'Beende die Session, entferne dich aus der Situation und kontaktiere bei akuter Gefahr lokale Notdienste. Nutze danach Blockieren oder Melden in der App.',
                    },
                ],
            }
            : {
                title: 'Safety Tips',
                subtitle: 'A few clear rules for new training contacts.',
                icon: 'alert-triangle',
                sections: [
                    {
                        title: 'Meeting',
                        body: 'For first meetups, use known public training locations like a gym entrance, studio lobby, running group, or busy park. Do not share a private address unless you are comfortable.',
                    },
                    {
                        title: 'Before training',
                        body: 'Check session details, training level, meeting point, and expectations. Cancel if something does not fit. Tell someone you trust when meeting a new person.',
                    },
                    {
                        title: 'Training and health',
                        body: 'You are responsible for your own training. Choose weight, pace, and exercises that fit your ability. FitPartner does not replace medical advice, coaching, or emergency support.',
                    },
                    {
                        title: 'If something feels unsafe',
                        body: 'End the session, leave the situation, and contact local emergency services if there is immediate danger. Afterwards, use block or report in the app.',
                    },
                ],
            };
    }

    return de
        ? {
            title: 'Support kontaktieren',
            subtitle: 'Hilfe bei Konto, Sicherheit, Datenschutz oder Beta-Problemen.',
            icon: 'life-buoy',
            sections: [
                {
                    title: 'Kontakt',
                    body: `E-Mail: ${SUPPORT_EMAIL}\n\nBitte sende keine Passwoerter oder sensiblen Gesundheitsdaten per E-Mail.`,
                },
                {
                    title: 'Sicherheits- und Datenschutzanfragen',
                    body: 'Melde Belaestigung, Fake-Profile, unsicheres Verhalten, No-Shows oder Datenschutzanfragen moeglichst mit Kontext: beteiligte Person, Session, Datum/Uhrzeit und was passiert ist.',
                },
                {
                    title: 'Notfall',
                    body: 'FitPartner ist kein Notfalldienst. Wenn du dich akut bedroht fuehlst oder medizinische Hilfe brauchst, kontaktiere lokale Notdienste.',
                },
            ],
            primaryAction: {
                label: 'Support mailen',
                subject: 'FitPartner Support',
                body: 'Hi FitPartner Team,\n\nIch brauche Hilfe mit:\n\nKonto/E-Mail:\n\nBeschreibung:\n',
            },
        }
        : {
            title: 'Contact Support',
            subtitle: 'Help with account, safety, privacy, or beta issues.',
            icon: 'life-buoy',
            sections: [
                {
                    title: 'Contact',
                    body: `Email: ${SUPPORT_EMAIL}\n\nPlease do not send passwords or sensitive health data by email.`,
                },
                {
                    title: 'Safety and privacy requests',
                    body: 'Report harassment, fake profiles, unsafe behavior, no-shows, or privacy requests with as much context as possible: involved person, session, date/time, and what happened.',
                },
                {
                    title: 'Emergency',
                    body: 'FitPartner is not an emergency service. If you are in immediate danger or need medical help, contact local emergency services.',
                },
            ],
            primaryAction: {
                label: 'Email support',
                subject: 'FitPartner Support',
                body: 'Hi FitPartner team,\n\nI need help with:\n\nAccount/email:\n\nDescription:\n',
            },
        };
}

export default function TrustScreen() {
    const navigation = useNavigation();
    const route = useRoute<TrustRoute>();
    const { language, t } = useI18n();
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const content = useMemo(
        () => getTrustContent(route.params.document, language),
        [language, route.params.document],
    );

    const openMail = async () => {
        if (!content.primaryAction) return;

        const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
            content.primaryAction.subject,
        )}&body=${encodeURIComponent(content.primaryAction.body)}`;

        const canOpen = await Linking.canOpenURL(url);
        if (!canOpen) {
            Alert.alert(
                t('Could not open email'),
                `${SUPPORT_EMAIL}`,
            );
            return;
        }

        await Linking.openURL(url);
    };

    return (
        <View style={styles.screen}>
            <AmbientScreenBackground variant="settings" />
            <ScrollView contentContainerStyle={styles.content}>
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
                    <View style={styles.headerCopy}>
                        <View style={styles.titleRow}>
                            <Feather
                                name={content.icon}
                                size={22}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.title}>{content.title}</Text>
                        </View>
                        <Text style={styles.subtitle}>{content.subtitle}</Text>
                    </View>
                </View>

                {content.primaryAction ? (
                    <Pressable style={styles.primaryButton} onPress={openMail}>
                        <Feather
                            name="mail"
                            size={17}
                            color={theme.colors.white}
                        />
                        <Text style={styles.primaryText}>
                            {content.primaryAction.label}
                        </Text>
                    </Pressable>
                ) : null}

                {content.sections.map((section) => (
                    <View style={styles.section} key={section.title}>
                        <Text style={styles.sectionTitle}>{section.title}</Text>
                        <Text style={styles.sectionBody}>{section.body}</Text>
                    </View>
                ))}
            </ScrollView>
        </View>
    );
}

const createStyles = (theme: AppTheme) => StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    content: {
        padding: 18,
        paddingBottom: 34,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        marginBottom: 18,
    },
    iconBtn: {
        width: 38,
        height: 38,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerCopy: {
        flex: 1,
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    title: {
        flex: 1,
        color: theme.colors.text,
        fontSize: 25,
        fontWeight: '900',
    },
    subtitle: {
        color: theme.colors.textMuted,
        marginTop: 6,
        lineHeight: 20,
        fontWeight: '700',
    },
    primaryButton: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderRadius: 999,
        paddingHorizontal: 16,
        paddingVertical: 13,
        backgroundColor: theme.colors.primary,
        marginBottom: 16,
    },
    primaryText: {
        color: theme.colors.white,
        fontWeight: '900',
    },
    section: {
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        padding: 16,
        marginBottom: 12,
    },
    sectionTitle: {
        color: theme.colors.text,
        fontSize: 17,
        fontWeight: '900',
        marginBottom: 8,
    },
    sectionBody: {
        color: theme.colors.textMuted,
        lineHeight: 21,
        fontWeight: '600',
    },
});
