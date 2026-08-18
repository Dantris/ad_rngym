import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import AmbientScreenBackground from '../../components/common/AmbientScreenBackground';
import { useI18n, type AppLanguage } from '../../i18n/LanguageProvider';
import { useAppTheme, type AppTheme } from '../../theme/appTheme';

type LegalRoute = RouteProp<
    {
        Legal: { document: 'privacy' | 'imprint' | 'terms' };
    },
    'Legal'
>;

const LEGAL_UPDATED_AT = '2026-05-28';

type LegalDocument = LegalRoute['params']['document'];

type LegalSection = {
    title: string;
    body: string;
};

type LegalContent = {
    updatedLabel: string;
    sections: LegalSection[];
};

const providerBlockDe =
    'Aurillia\nAdrian Dever\nZiegelhof 6\n96049 Bamberg\nDeutschland\nE-Mail: info@aurillia.de';

const providerBlockEn =
    'Aurillia\nAdrian Dever\nZiegelhof 6\n96049 Bamberg\nGermany\nEmail: info@aurillia.de';

function getLegalContent(document: LegalDocument, language: AppLanguage): LegalContent {
    const isGerman = language === 'de';

    if (document === 'imprint') {
        return {
            updatedLabel: isGerman ? 'Stand' : 'Last updated',
            sections: isGerman
                ? [
                    {
                        title: 'Angaben gemaess § 5 DDG',
                        body: providerBlockDe,
                    },
                    {
                        title: 'Kontakt',
                        body: 'E-Mail: info@aurillia.de\n\nBitte nutze diese Adresse auch fuer rechtliche Hinweise, Datenschutzanfragen und Support rund um FitPartner.',
                    },
                    {
                        title: 'Verantwortlich fuer den Inhalt',
                        body: 'Adrian Dever\nZiegelhof 6\n96049 Bamberg\nDeutschland',
                    },
                    {
                        title: 'Verbraucherstreitbeilegung',
                        body: 'Wir sind nicht verpflichtet und nicht bereit, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.',
                    },
                ]
                : [
                    {
                        title: 'Provider information under § 5 DDG',
                        body: providerBlockEn,
                    },
                    {
                        title: 'Contact',
                        body: 'Email: info@aurillia.de\n\nPlease also use this address for legal notices, privacy requests, and FitPartner support.',
                    },
                    {
                        title: 'Responsible for content',
                        body: 'Adrian Dever\nZiegelhof 6\n96049 Bamberg\nGermany',
                    },
                    {
                        title: 'Consumer dispute resolution',
                        body: 'We are not obliged and not willing to participate in dispute resolution proceedings before a consumer arbitration board.',
                    },
                ],
        };
    }

    if (document === 'terms') {
        return {
            updatedLabel: isGerman ? 'Stand' : 'Last updated',
            sections: isGerman
                ? [
                    {
                        title: 'Zweck von FitPartner',
                        body: 'FitPartner dient dazu, echte Trainingssessions, Gym-Partner, Spotter, Laufpartner und kleine Trainingsgruppen zu finden oder zu organisieren. Die App ist kein Dating-Dienst und nicht fuer randomisierte Kontaktaufnahme ohne Trainingsbezug gedacht.',
                    },
                    {
                        title: 'Mindestalter',
                        body: 'Die Nutzung von FitPartner ist nur fuer Personen ab 18 Jahren erlaubt. Mit der Registrierung bestaetigst du, dass deine Angaben richtig sind und du mindestens 18 Jahre alt bist.',
                    },
                    {
                        title: 'Sichere Nutzung',
                        body: 'Treffe dich nach Moeglichkeit an oeffentlichen, bekannten Trainingsorten. Informiere bei neuen Kontakten eine vertraute Person, pruefe Profil- und Sessionangaben selbst und brich ein Treffen ab, wenn du dich unsicher fuehlst. FitPartner ersetzt keine medizinische, sportwissenschaftliche oder sicherheitsbezogene Beratung.',
                    },
                    {
                        title: 'Regeln fuer Nutzer',
                        body: 'Nicht erlaubt sind Belaestigung, sexuelle oder unangemessene Nachrichten, Spam, Fake-Profile, betruegerisches Verhalten, Hassrede, Bedrohungen, unsicheres Training, Druck zu gefaehrlichen Uebungen oder die Nutzung der App ohne echten Sessionbezug.',
                    },
                    {
                        title: 'Sessions, Interessen und Chat',
                        body: 'Interessen und Chat sollen sich auf konkrete Trainingssessions beziehen. Chat kann eingeschraenkt oder deaktiviert werden, wenn kein akzeptierter Session-Kontext besteht oder Sicherheitsgruende dagegen sprechen.',
                    },
                    {
                        title: 'Moderation, Meldungen und Sperren',
                        body: 'Nutzer koennen andere Nutzer melden oder blockieren. Wir koennen Inhalte, Sessions, Interessen, Nachrichten oder Konten pruefen, einschraenken, entfernen oder sperren, wenn dies zum Schutz der Community, zur Missbrauchsvermeidung oder zur Durchsetzung dieser Regeln erforderlich ist.',
                    },
                    {
                        title: 'No-Shows und Zuverlaessigkeit',
                        body: 'FitPartner kann abgeschlossene Sessions, Absagen, No-Shows, Bewertungen und "Wuerde wieder trainieren"-Feedback nutzen, um Zuverlaessigkeit im Produkt sichtbar zu machen. Diese Signale sollen Trainingsplanung verbessern und duerfen nicht missbraucht werden.',
                    },
                    {
                        title: 'Aenderungen und Kontakt',
                        body: 'Diese Regeln koennen angepasst werden, wenn sich FitPartner, rechtliche Anforderungen oder Sicherheitsanforderungen aendern. Fragen und Hinweise bitte an info@aurillia.de.',
                    },
                ]
                : [
                    {
                        title: 'Purpose of FitPartner',
                        body: 'FitPartner helps people find or organize real training sessions, gym partners, spotters, running partners, and small training groups. The app is not a dating service and is not intended for random contact without training context.',
                    },
                    {
                        title: 'Minimum age',
                        body: 'FitPartner may only be used by people who are at least 18 years old. By registering, you confirm that your information is accurate and that you are at least 18.',
                    },
                    {
                        title: 'Safe use',
                        body: 'Meet at public, known training locations whenever possible. Tell someone you trust when meeting a new contact, check profile and session details yourself, and leave if something feels unsafe. FitPartner does not replace medical, sports, or safety advice.',
                    },
                    {
                        title: 'User rules',
                        body: 'Harassment, sexual or inappropriate messages, spam, fake profiles, fraud, hate speech, threats, unsafe training, pressure to perform dangerous exercises, and use without real session context are not allowed.',
                    },
                    {
                        title: 'Sessions, interests, and chat',
                        body: 'Interests and chat should relate to concrete training sessions. Chat may be limited or disabled where there is no accepted session context or where safety reasons require it.',
                    },
                    {
                        title: 'Moderation, reports, and blocking',
                        body: 'Users can report or block other users. We may review, restrict, remove, or block content, sessions, interests, messages, or accounts where this is needed to protect the community, prevent abuse, or enforce these rules.',
                    },
                    {
                        title: 'No-shows and reliability',
                        body: 'FitPartner may use completed sessions, cancellations, no-shows, reviews, and "would train again" feedback to make reliability visible in the product. These signals are intended to improve training planning and must not be misused.',
                    },
                    {
                        title: 'Changes and contact',
                        body: 'These rules may be updated when FitPartner, legal requirements, or safety requirements change. Questions and notices can be sent to info@aurillia.de.',
                    },
                ],
        };
    }

    return {
        updatedLabel: isGerman ? 'Stand' : 'Last updated',
        sections: isGerman
            ? [
                {
                    title: 'Verantwortlicher',
                    body: `${providerBlockDe}\n\nVerantwortlich fuer die Verarbeitung personenbezogener Daten in FitPartner ist Aurillia, Adrian Dever. Kontakt: info@aurillia.de.`,
                },
                {
                    title: 'Welche Daten verarbeitet werden',
                    body: 'Je nach Nutzung verarbeitet FitPartner Kontodaten, Login- und Auth-Session-Daten, Profilangaben, Geburtsdatum, Trainingslevel, Trainingsziele, bevorzugte Trainingsarten, Profilfotos, ungefaehre Standort- oder Gebietsdaten, erstellte Sessions, Interessen an Sessions, Annahmen/Ablehnungen, Chatnachrichten, Push-Tokens, Geraete-/Build-Informationen, Sicherheitsmeldungen, Blockierungen, Bewertungen, No-Show- und Zuverlaessigkeitssignale sowie Supportnachrichten.',
                },
                {
                    title: 'Zwecke und Rechtsgrundlagen',
                    body: 'Wir verarbeiten Daten, um Konten bereitzustellen, echte Trainingssessions auffindbar zu machen, Interessen und akzeptierte Sessions zu koordinieren, Chat und Push-Benachrichtigungen auszuliefern, Profil- und Vertrauenssignale anzuzeigen, Missbrauch zu verhindern, Sicherheitsmeldungen zu bearbeiten, Support zu leisten und den Dienst stabil zu betreiben. Rechtsgrundlagen sind je nach Vorgang Art. 6 Abs. 1 lit. b DSGVO (Vertrag bzw. vorvertragliche Massnahmen), Art. 6 Abs. 1 lit. a DSGVO (Einwilligung, z. B. fuer optionale Berechtigungen), Art. 6 Abs. 1 lit. f DSGVO (berechtigte Interessen an Sicherheit, Missbrauchsvermeidung und Betrieb) sowie Art. 6 Abs. 1 lit. c DSGVO, soweit gesetzliche Pflichten bestehen.',
                },
                {
                    title: 'Standort, Fotos und optionale Angaben',
                    body: 'Standort- oder Gebietsdaten werden genutzt, um Sessions in deiner Naehe anzuzeigen. Profilfotos und Trainingsangaben sind dazu gedacht, Vertrauen und Trainingsfit zu verbessern. Du solltest keine sensiblen Gesundheitsdaten, Diagnosen, Passwoerter oder vertraulichen Informationen in Profilen, Sessions oder Chats teilen.',
                },
                {
                    title: 'Sessions, Interessen und Nachrichten',
                    body: 'Wenn du Sessions erstellst, Interesse sendest oder Nachrichten schreibst, werden die dafuer erforderlichen Inhalte gespeichert und den beteiligten Nutzern angezeigt. Chat soll nur in einem klaren Session-Kontext stattfinden, insbesondere nach akzeptiertem Interesse bzw. gemeinsamem Session-Bezug.',
                },
                {
                    title: 'Sicherheit, Meldungen und Blockierungen',
                    body: 'Meldungen, Blockierungen und Moderationsinformationen werden verarbeitet, um andere Nutzer zu schuetzen, Missbrauch zu untersuchen, Chat oder Sichtbarkeit einzuschraenken und Regeln durchzusetzen. Meldungen koennen betroffene Inhalte, Nutzerbezug, Sessionbezug, Zeitpunkt und Bearbeitungsstatus enthalten.',
                },
                {
                    title: 'Dienstleister und Empfaenger',
                    body: 'Fuer Betrieb und Bereitstellung koennen Hosting-, Datenbank-, Speicher-, E-Mail-, Push-Benachrichtigungs-, Crash-Reporting-/Analyse- und Supportdienstleister eingesetzt werden. Nach aktueller technischer Planung gehoeren dazu insbesondere Supabase fuer Datenbank/Speicher, Resend fuer E-Mail, Expo fuer Push-Benachrichtigungen und Sentry fuer Fehleranalyse, soweit diese Dienste aktiviert sind. Mit Dienstleistern werden geeignete Datenschutzvereinbarungen bzw. Auftragsverarbeitungsbedingungen genutzt.',
                },
                {
                    title: 'Drittlanduebermittlungen',
                    body: 'Je nach eingesetzten Dienstleistern kann eine Verarbeitung ausserhalb der EU/des EWR nicht vollstaendig ausgeschlossen werden. In diesen Faellen achten wir auf geeignete Garantien, etwa EU-Standardvertragsklauseln und weitere vertragliche oder technische Schutzmassnahmen, soweit erforderlich.',
                },
                {
                    title: 'Speicherung und Loeschung',
                    body: 'Personenbezogene Daten werden nur so lange gespeichert, wie sie fuer Accountbetrieb, Sessions, Kommunikation, Sicherheit, Missbrauchsvermeidung, Support oder gesetzliche Pflichten erforderlich sind. Nach Kontoloeschung werden aktive Zugriffe beendet und personenbezogene Inhalte geloescht oder anonymisiert, soweit keine Sicherheits-, Nachweis- oder gesetzlichen Aufbewahrungsgruende entgegenstehen. Backups und technische Logs koennen fuer begrenzte Zeit weiterbestehen.',
                },
                {
                    title: 'Deine Rechte',
                    body: 'Du hast nach Massgabe der DSGVO Rechte auf Auskunft, Berichtigung, Loeschung, Einschraenkung der Verarbeitung, Datenuebertragbarkeit und Widerspruch. Einwilligungen kannst du mit Wirkung fuer die Zukunft widerrufen. Datenschutzanfragen bitte an info@aurillia.de. Du hast ausserdem das Recht, dich bei einer Datenschutzaufsichtsbehoerde zu beschweren, insbesondere beim Bayerischen Landesamt fuer Datenschutzaufsicht.',
                },
                {
                    title: 'Aenderungen',
                    body: 'Diese Datenschutzerklaerung kann angepasst werden, wenn sich Funktionen, Dienstleister oder rechtliche Anforderungen aendern.',
                },
            ]
            : [
                {
                    title: 'Controller',
                    body: `${providerBlockEn}\n\nThe controller responsible for processing personal data in FitPartner is Aurillia, Adrian Dever. Contact: info@aurillia.de.`,
                },
                {
                    title: 'Data we process',
                    body: 'Depending on your use, FitPartner processes account data, login and auth session data, profile details, date of birth, training level, training goals, preferred training types, profile photos, approximate location or area data, created sessions, interests in sessions, accepts/declines, chat messages, push tokens, device/build information, safety reports, blocks, reviews, no-show and reliability signals, and support messages.',
                },
                {
                    title: 'Purposes and legal bases',
                    body: 'We process data to provide accounts, make real training sessions discoverable, coordinate interests and accepted sessions, deliver chat and push notifications, show profile and trust signals, prevent abuse, handle safety reports, provide support, and operate the service reliably. Depending on the processing, legal bases include Art. 6(1)(b) GDPR (contract or pre-contractual steps), Art. 6(1)(a) GDPR (consent, e.g. optional permissions), Art. 6(1)(f) GDPR (legitimate interests in safety, abuse prevention, and operation), and Art. 6(1)(c) GDPR where legal obligations apply.',
                },
                {
                    title: 'Location, photos, and optional details',
                    body: 'Location or area data is used to show sessions near you. Profile photos and training details are intended to improve trust and training fit. Do not share sensitive health data, diagnoses, passwords, or confidential information in profiles, sessions, or chats.',
                },
                {
                    title: 'Sessions, interests, and messages',
                    body: 'When you create sessions, send interest, or write messages, the required content is stored and shown to involved users. Chat should only happen in clear session context, especially after accepted interest or shared session involvement.',
                },
                {
                    title: 'Safety, reports, and blocking',
                    body: 'Reports, blocks, and moderation information are processed to protect users, investigate abuse, restrict chat or visibility, and enforce rules. Reports may include affected content, user context, session context, time, and review status.',
                },
                {
                    title: 'Processors and recipients',
                    body: 'Hosting, database, storage, email, push notification, crash reporting/analytics, and support providers may be used to operate and provide the service. The current technical setup may include Supabase for database/storage, Resend for email, Expo for push notifications, and Sentry for error analysis where these services are enabled. Appropriate data processing terms or processor agreements are used with providers.',
                },
                {
                    title: 'International transfers',
                    body: 'Depending on the providers used, processing outside the EU/EEA cannot be fully excluded. Where required, we rely on appropriate safeguards such as EU Standard Contractual Clauses and additional contractual or technical protections.',
                },
                {
                    title: 'Retention and deletion',
                    body: 'Personal data is stored only as long as needed for account operation, sessions, communication, safety, abuse prevention, support, or legal obligations. After account deletion, active access is ended and personal content is deleted or anonymized unless safety, evidence, or legal retention reasons apply. Backups and technical logs may continue to exist for a limited period.',
                },
                {
                    title: 'Your rights',
                    body: 'Subject to the GDPR, you have rights of access, rectification, deletion, restriction of processing, data portability, and objection. Consent can be withdrawn with future effect. Privacy requests can be sent to info@aurillia.de. You also have the right to lodge a complaint with a data protection supervisory authority, in particular the Bavarian Data Protection Supervisory Authority.',
                },
                {
                    title: 'Changes',
                    body: 'This privacy policy may be updated when functions, providers, or legal requirements change.',
                },
            ],
    };
}

function getTitle(document: LegalRoute['params']['document'], t: (text: string) => string) {
    if (document === 'privacy') return t('Privacy Policy');
    if (document === 'imprint') return t('Imprint');
    return t('Terms');
}

export default function LegalScreen() {
    const navigation = useNavigation();
    const route = useRoute<LegalRoute>();
    const { language, t } = useI18n();
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const document = route.params.document;
    const content = useMemo(
        () => getLegalContent(document, language),
        [document, language],
    );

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
                        <Text style={styles.title}>{getTitle(document, t)}</Text>
                        <Text style={styles.updated}>
                            {content.updatedLabel}: {LEGAL_UPDATED_AT}
                        </Text>
                    </View>
                </View>

                {content.sections.map((section) => (
                    <Section
                        key={section.title}
                        title={section.title}
                        body={section.body}
                    />
                ))}
            </ScrollView>
        </View>
    );
}

function Section({ title, body }: { title: string; body: string }) {
    const theme = useAppTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);

    return (
        <View style={styles.section}>
            <Text style={styles.sectionTitle}>{title}</Text>
            <Text style={styles.sectionBody}>{body}</Text>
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
        alignItems: 'center',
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
    title: {
        color: theme.colors.text,
        fontSize: 25,
        fontWeight: '900',
    },
    updated: {
        color: theme.colors.textMuted,
        marginTop: 4,
        fontWeight: '700',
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
