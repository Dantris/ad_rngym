import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
    createContext,
    ReactNode,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';
import { NativeModules, Platform } from 'react-native';

export type AppLanguage = 'en' | 'de';

const STORAGE_KEY = 'fp_language';

const localeByLanguage: Record<AppLanguage, string> = {
    en: 'en-US',
    de: 'de-DE',
};

let currentLanguage: AppLanguage = 'en';

function normalizeLanguage(value?: string | null): AppLanguage | null {
    if (!value) {
        return null;
    }

    const languageCode = value.toLowerCase().split(/[-_]/)[0];
    if (languageCode === 'de') {
        return 'de';
    }

    if (languageCode === 'en') {
        return 'en';
    }

    return null;
}

function getDeviceLocale() {
    const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
    if (intlLocale) {
        return intlLocale;
    }

    if (Platform.OS === 'ios') {
        const settings = NativeModules.SettingsManager?.settings;
        const appleLocale = settings?.AppleLocale;
        if (appleLocale) {
            return appleLocale;
        }

        const appleLanguages = settings?.AppleLanguages;
        if (Array.isArray(appleLanguages) && appleLanguages[0]) {
            return appleLanguages[0];
        }
    }

    return NativeModules.I18nManager?.localeIdentifier ?? 'en-US';
}

function getDefaultLanguage(): AppLanguage {
    return normalizeLanguage(getDeviceLocale()) ?? 'en';
}

const de: Record<string, string> = {
    'Sign in': 'Anmelden',
    'Create account': 'Konto erstellen',
    'Reset password': 'Passwort zurücksetzen',
    'Enter reset code': 'Reset-Code eingeben',
    'Discover': 'Entdecken',
    'Matches': 'Matches',
    'Profile': 'Profil',
    'Settings': 'Einstellungen',
    'Account': 'Konto',
    'English': 'Englisch',
    'German': 'Deutsch',
    'Language': 'Sprache',
    'Choose how the app reads for you.': 'Wähle, wie die App für dich angezeigt wird.',
    'Quiet control over your account, notifications, and security.':
        'Ruhige Kontrolle über dein Konto, Benachrichtigungen und deine Sicherheit.',
    'No email found': 'Keine E-Mail gefunden',
    'Missing info': 'Fehlende Angaben',
    'Enter your email and password.': 'Gib deine E-Mail und dein Passwort ein.',
    'Login failed': 'Anmeldung fehlgeschlagen',
    'Check your credentials and try again.':
        'Prüfe deine Zugangsdaten und versuche es erneut.',
    'Find your next training partner':
        'Finde deinen nächsten Trainingspartner',
    'Sign in to browse nearby sessions, chat with matches, and keep your plans moving.':
        'Melde dich an, um Sessions in deiner Nähe zu entdecken, mit Matches zu chatten und deine Pläne voranzubringen.',
    'Email': 'E-Mail',
    'Push': 'Push',
    'Build': 'Build',
    'Password': 'Passwort',
    'Signing in...': 'Anmeldung...',
    'Forgot password?': 'Passwort vergessen?',
    'New here? ': 'Neu hier? ',
    'Create an account': 'Konto erstellen',
    'Missing fields': 'Fehlende Felder',
    'Please fill in all required fields.':
        'Bitte fülle alle Pflichtfelder aus.',
    'Account created': 'Konto erstellt',
    'We sent a verification email. If the link feels awkward on mobile, the email also includes a verification code you can paste in the app while finishing your profile setup.':
        'Wir haben dir eine Bestätigungs-E-Mail gesendet. Falls sich der Link auf dem Handy umständlich anfühlt, enthält die E-Mail auch einen Bestätigungscode, den du in der App einfügen kannst, während du dein Profil fertig einrichtest.',
    'Your account was created, but the verification email could not be delivered. Please use resend after the email sender has been fixed.':
        'Dein Konto wurde erstellt, aber die Bestätigungs-E-Mail konnte nicht zugestellt werden. Nutze „Erneut senden“, sobald der E-Mail-Absender korrigiert wurde.',
    'Registration failed': 'Registrierung fehlgeschlagen',
    'Please check your details and try again.':
        'Bitte prüfe deine Angaben und versuche es erneut.',
    'Create your FitPartner account': 'Erstelle dein FitPartner-Konto',
    'What should training partners call you?':
        'Wie sollen Trainingspartner dich nennen?',
    'A few basics for trust': 'Ein paar Basics für Vertrauen',
    'Add a face to the session': 'Gib der Session ein Gesicht',
    'Preview your profile': 'Profilvorschau',
    'Lock in your login': 'Sichere deinen Login',
    'Use your real name so accepted sessions feel safer and more reliable.':
        'Nutze deinen echten Namen, damit akzeptierte Sessions sicherer und verlässlicher wirken.',
    'Use your real first name for trust. Your last name helps account safety, but public screens only show your last initial.':
        'Nutze deinen echten Vornamen für Vertrauen. Dein Nachname hilft bei der Kontosicherheit, aber öffentliche Ansichten zeigen nur den Initial deines Nachnamens.',
    'Your birthday keeps FitPartner 18+. Gender helps us address your profile respectfully.':
        'Dein Geburtstag hält FitPartner ab 18. Das Geschlecht hilft uns, dein Profil respektvoll anzusprechen.',
    'Where do you want to train?': 'Wo möchtest du trainieren?',
    'Nearby sessions only work when we know your training area and how far you are willing to travel.':
        'Sessions in der Nähe funktionieren nur, wenn wir deinen Trainingsbereich und deinen Reise-Radius kennen.',
    'A real photo helps hosts and training partners feel confident before meeting.':
        'Ein echtes Foto hilft Hosts und Trainingspartnern, sich vor dem Treffen sicherer zu fühlen.',
    'This is the public version people see before they decide to train with you.':
        'Das ist die öffentliche Version, die andere sehen, bevor sie mit dir trainieren möchten.',
    'We use email for sign-in, verification, password recovery, and safety messages.':
        'Wir nutzen E-Mail für Anmeldung, Verifizierung, Passwort-Wiederherstellung und Sicherheitsnachrichten.',
    'Missing name': 'Name fehlt',
    'Add your first and last name so training partners know who they are meeting.':
        'Füge Vor- und Nachnamen hinzu, damit Trainingspartner wissen, wen sie treffen.',
    'Check your birthday': 'Prüfe deinen Geburtstag',
    'FitPartner is for adults 18+. Enter your date of birth as YYYY-MM-DD.':
        'FitPartner ist für Erwachsene ab 18. Gib dein Geburtsdatum als JJJJ-MM-TT ein.',
    'FitPartner is for adults 18+. Choose your date of birth to continue.':
        'FitPartner ist für Erwachsene ab 18. Wähle dein Geburtsdatum, um fortzufahren.',
    'Missing login details': 'Login-Daten fehlen',
    'Add your email and a password to finish your account.':
        'Füge deine E-Mail und ein Passwort hinzu, um dein Konto fertigzustellen.',
    'Check your email address': 'Prüfe deine E-Mail-Adresse',
    'Enter a valid email address, like name@example.com.':
        'Gib eine gültige E-Mail-Adresse ein, zum Beispiel name@example.com.',
    'Password needs one more rep': 'Dein Passwort braucht noch eine Wiederholung',
    'Use at least 8 characters with uppercase, lowercase, a number, and a special character.':
        'Nutze mindestens 8 Zeichen mit Großbuchstaben, Kleinbuchstaben, Zahl und Sonderzeichen.',
    'Add a profile photo': 'Profilfoto hinzufügen',
    'A clear photo makes real training meetups feel safer and more trustworthy.':
        'Ein klares Foto macht echte Trainingstreffen sicherer und vertrauenswürdiger.',
    'Photo added': 'Foto hinzugefügt',
    'Choose a clear profile photo': 'Wähle ein klares Profilfoto',
    'People do not need your full name, but they should be able to recognize who they are meeting at the gym, studio, or running spot.':
        'Menschen brauchen nicht deinen vollen Namen, sollten aber erkennen können, wen sie im Gym, Studio oder am Laufpunkt treffen.',
    'Change photo': 'Foto ändern',
    'Preview profile': 'Profil ansehen',
    'Your account is ready, but we could not upload the photo yet. You can add it from profile setup.':
        'Dein Konto ist bereit, aber wir konnten das Foto noch nicht hochladen. Du kannst es später im Profilsetup hinzufügen.',
    'Your profile is training-first. Photos help trust, but sessions are the main thing here.':
        'Dein Profil ist trainingsfokussiert. Fotos helfen beim Vertrauen, aber Sessions stehen hier im Mittelpunkt.',
    'For privacy, training partners see your first name and last initial, like {name}.':
        'Zum Schutz deiner Privatsphäre sehen Trainingspartner deinen Vornamen und den Initial deines Nachnamens, z. B. {name}.',
    'First name L.': 'Vorname N.',
    'YYYY-MM-DD': 'JJJJ-MM-TT',
    'Date of birth': 'Geburtsdatum',
    'Choose your birthday': 'Geburtstag auswählen',
    'Done': 'Fertig',
    'Your birth date is used for age eligibility and is not shown as your full birthday.':
        'Dein Geburtsdatum wird für die Altersprüfung genutzt und nicht als vollständiger Geburtstag angezeigt.',
    'Gender': 'Geschlecht',
    'Woman': 'Frau',
    'Man': 'Mann',
    'Non-binary': 'Nicht-binär',
    'Prefer not to say': 'Keine Angabe',
    '8+ characters': '8+ Zeichen',
    'Uppercase, lowercase, number, symbol':
        'Großbuchstabe, Kleinbuchstabe, Zahl, Symbol',
    'First name + initial': 'Vorname + Initial',
    'Training-first': 'Trainingsfokus',
    'Local sessions': 'Lokale Sessions',
    'Training partner': 'Trainingspartner',
    'Your profile starts simple. You can add training goals, location, photos, and bio after account creation.':
        'Dein Profil startet einfach. Trainingsziele, Standort, weitere Fotos und Bio kannst du nach dem Erstellen ergänzen.',
    'You can add goals, preferred workouts, more photos, and a bio after account creation.':
        'Trainingsziele, bevorzugte Workouts, weitere Fotos und Bio kannst du nach dem Erstellen ergänzen.',
    'Public name': 'Öffentlicher Name',
    'Training area': 'Trainingsbereich',
    'Local discovery': 'Lokale Entdeckung',
    'Change area': 'Bereich ändern',
    'Add training goals and a short bio after account creation.':
        'Trainingsziele und eine kurze Bio kannst du nach dem Erstellen ergänzen.',
    'Continue': 'Weiter',
    'By creating an account, you agree to our ':
        'Mit dem Erstellen eines Kontos akzeptierst du unsere ',
    ' and acknowledge our ': ' und bestätigst unsere ',
    '.': '.',
    'First name': 'Vorname',
    'Last name': 'Nachname',
    'Search city': 'Stadt suchen',
    'Searching cities...': 'Städte werden gesucht...',
    'City search is unavailable, but you can still continue with this city.':
        'Die Stadtsuche ist gerade nicht verfügbar, aber du kannst mit dieser Stadt fortfahren.',
    'Date of birth (YYYY-MM-DD)': 'Geburtsdatum (JJJJ-MM-TT)',
    'Gender (FEMALE/MALE/OTHER)': 'Geschlecht (WEIBLICH/MÄNNLICH/ANDERS)',
    'Creating...': 'Wird erstellt...',
    'Already have an account? ': 'Hast du schon ein Konto? ',
    'Log in': 'Einloggen',
    'Missing email': 'E-Mail fehlt',
    'Enter the email on your account.':
        'Gib die E-Mail deines Kontos ein.',
    'Check your email': 'Prüfe deine E-Mails',
    'If that account exists, we sent a reset link and a pasteable reset code.':
        'Falls dieses Konto existiert, haben wir einen Reset-Link und einen einfügbaren Reset-Code gesendet.',
    'Could not send reset email': 'Reset-E-Mail konnte nicht gesendet werden',
    'Please try again in a moment.':
        'Bitte versuche es gleich noch einmal.',
    'Reset your password': 'Setze dein Passwort zurück',
    'Enter your email and we will send a reset link plus a code you can paste back into the app.':
        'Gib deine E-Mail ein und wir senden dir einen Reset-Link sowie einen Code, den du wieder in die App einfügen kannst.',
    'Next step': 'Nächster Schritt',
    'Look for the email we sent to {email}. If the deep link feels awkward on mobile, just copy the reset code and paste it into the next screen.':
        'Suche nach der E-Mail, die wir an {email} gesendet haben. Falls sich der Deep Link auf dem Handy umständlich anfühlt, kopiere einfach den Reset-Code und füge ihn im nächsten Bildschirm ein.',
    'Sending…': 'Wird gesendet…',
    'Sending test push...': 'Test-Push wird gesendet...',
    'Send reset email': 'Reset-E-Mail senden',
    'I already have a code': 'Ich habe bereits einen Code',
    'Missing code': 'Code fehlt',
    'Paste the reset code from your email.':
        'Füge den Reset-Code aus deiner E-Mail ein.',
    'Password too short': 'Passwort zu kurz',
    'Use at least 8 characters for the new password.':
        'Verwende mindestens 8 Zeichen für das neue Passwort.',
    'Passwords do not match': 'Passwörter stimmen nicht überein',
    'Re-enter the same password twice.':
        'Gib dasselbe Passwort zweimal ein.',
    'Password updated': 'Passwort aktualisiert',
    'You can sign in now with your new password.':
        'Du kannst dich jetzt mit deinem neuen Passwort anmelden.',
    'Could not reset password': 'Passwort konnte nicht zurückgesetzt werden',
    'Please check the code and try again.':
        'Bitte prüfe den Code und versuche es erneut.',
    'Enter your reset code': 'Gib deinen Reset-Code ein',
    'Paste the reset code from your email, then choose a new password.':
        'Füge den Reset-Code aus deiner E-Mail ein und wähle dann ein neues Passwort.',
    ' We sent it to {email}.': ' Wir haben ihn an {email} gesendet.',
    'If the link did not open': 'Falls der Link nicht geöffnet wurde',
    'That is okay. The code in the email works the same way. Paste it below and finish the reset in-app.':
        'Das ist okay. Der Code in der E-Mail funktioniert genauso. Füge ihn unten ein und beende das Zurücksetzen in der App.',
    'Reset code': 'Reset-Code',
    'New password': 'Neues Passwort',
    'Confirm new password': 'Neues Passwort bestätigen',
    'Updating…': 'Wird aktualisiert…',
    'Update password': 'Passwort aktualisieren',
    'Send another reset email': 'Weitere Reset-E-Mail senden',
    'Account setup': 'Kontoeinrichtung',
    'Let’s make your profile feel real': 'Lass dein Profil echt wirken',
    'A strong first profile gets better matches and makes strangers more comfortable saying yes.':
        'Ein starkes erstes Profil bringt bessere Matches und macht es Fremden leichter, Ja zu sagen.',
    '{completed}/{total} trust signals ready':
        '{completed}/{total} Vertrauenssignale bereit',
    'Profile photo': 'Profilfoto',
    'Optional for now, but highly recommended. People trust real profiles much more quickly.':
        'Im Moment optional, aber sehr empfohlen. Echte Profile schaffen deutlich schneller Vertrauen.',
    'Could not choose photo': 'Foto konnte nicht ausgewählt werden',
    'Please try another image.': 'Bitte versuche ein anderes Bild.',
    'Opening photos...': 'Fotos werden geöffnet...',
    'Choose photo': 'Foto auswählen',
    'Remove photo': 'Foto entfernen',
    'Trust unlocked': 'Vertrauen freigeschaltet',
    'One step left': 'Ein Schritt fehlt noch',
    'Email verified': 'E-Mail bestätigt',
    'Verify your email': 'Bestätige deine E-Mail',
    'Trust signals are stronger and discovery is fully unlocked.':
        'Vertrauenssignale sind stärker und die Entdeckung ist vollständig freigeschaltet.',
    'We emailed you a verification link and code. You can resend it here and paste the code if needed.':
        'Wir haben dir einen Bestätigungslink und einen Code geschickt. Du kannst ihn hier erneut senden und den Code bei Bedarf einfügen.',
    'Enter verification code': 'Bestätigungscode eingeben',
    'Paste the code from your email first.':
        'Füge zuerst den Code aus deiner E-Mail ein.',
    'Email verified. Discovery and trust signals are fully unlocked now.':
        'E-Mail bestätigt. Entdecken und Vertrauenssignale sind jetzt vollständig freigeschaltet.',
    'Your account is now verified and ready for live discovery.':
        'Dein Konto ist jetzt bestätigt und bereit für die echte Entdeckung.',
    'Could not verify email': 'E-Mail konnte nicht bestätigt werden',
    'Another verification email is on the way. If you do not see it, check spam or copy the code from the message body.':
        'Eine weitere Bestätigungs-E-Mail ist unterwegs. Falls du sie nicht siehst, prüfe deinen Spam-Ordner oder kopiere den Code aus der Nachricht.',
    'Verification email sent': 'Bestätigungs-E-Mail gesendet',
    'Check your inbox. If the link is awkward on mobile, you can copy the code into the field below.':
        'Prüfe deinen Posteingang. Falls sich der Link auf dem Handy umständlich anfühlt, kannst du den Code unten einfügen.',
    'Could not resend email': 'E-Mail konnte nicht erneut gesendet werden',
    'Paste verification code': 'Bestätigungscode einfügen',
    'Verify': 'Bestätigen',
    'Resend': 'Erneut senden',
    'Training level': 'Trainingsniveau',
    'Could not use current location': 'Aktueller Standort konnte nicht verwendet werden',
    'Please try again, or enter your city manually instead.':
        'Bitte versuche es erneut oder gib stattdessen deine Stadt manuell ein.',
    'Current area locked in for discovery.':
        'Aktueller Bereich für die Entdeckung übernommen.',
    'Could not use this city': 'Diese Stadt konnte nicht verwendet werden',
    'Try a more specific city, or use your current location.':
        'Versuche eine genauere Stadtangabe oder nutze deinen aktuellen Standort.',
    'City matched and ready for discovery.':
        'Stadt erkannt und für die Entdeckung bereit.',
    'Type your city, or use your current area. We will confirm the city when you continue.':
        'Gib deine Stadt ein oder nutze deinen aktuellen Bereich. Wir bestätigen die Stadt, wenn du fortfährst.',
    'We will confirm this city when you continue.':
        'Wir bestätigen diese Stadt, wenn du fortfährst.',
    'Type a city, or use your current area.':
        'Gib eine Stadt ein oder nutze deinen aktuellen Bereich.',
    'Use current area instead': 'Aktuellen Bereich nutzen',
    'Area confirmed': 'Bereich bestätigt',
    'Sessions will stay local to this training area.':
        'Sessions bleiben lokal in diesem Trainingsbereich.',
    'Training area not set yet': 'Trainingsbereich noch nicht festgelegt',
    'Set a city or current area so sessions stay local.':
        'Lege eine Stadt oder deinen aktuellen Bereich fest, damit Sessions lokal bleiben.',
    'You can change this anytime from your profile.':
        'Du kannst das jederzeit in deinem Profil ändern.',
    'Finding your area...': 'Bereich wird gesucht...',
    'Not logged in': 'Nicht eingeloggt',
    'Please log in again.': 'Bitte logge dich erneut ein.',
    'Add a short bio': 'Füge eine kurze Bio hinzu',
    'Tell people a little about what kind of training partner you are looking for.':
        'Erzähle kurz, nach welcher Art Trainingspartner du suchst.',
    'Add your training area': 'Füge deinen Trainingsbereich hinzu',
    'Use your current location or confirm your city so nearby discovery works properly.':
        'Nutze deinen aktuellen Standort oder bestätige deine Stadt, damit die Entdeckung in der Nähe richtig funktioniert.',
    'Could not save setup': 'Einrichtung konnte nicht gespeichert werden',
    'Bio': 'Bio',
    'City': 'Stadt',
    'Country or region (optional)': 'Land oder Region (optional)',
    'Select country': 'Land auswählen',
    'Area': 'Bereich',
    'or': 'oder',
    'Short bio': 'Kurze Bio',
    'Keep it simple. What do you like training, and what kind of partner are you hoping to meet?':
        'Halte es einfach. Was trainierst du gern und welche Art Partner möchtest du kennenlernen?',
    'Looking for someone consistent for strength sessions after work...':
        'Suche jemanden, der regelmäßig nach der Arbeit Krafttraining macht...',
    'Aim for at least 12 characters so people know who they are meeting.':
        'Nutze mindestens 12 Zeichen, damit Menschen wissen, wen sie treffen.',
    'Where do you train?': 'Wo trainierst du?',
    'Use your current area for the best results, or set your city manually.':
        'Nutze für die besten Ergebnisse deinen aktuellen Bereich oder lege deine Stadt manuell fest.',
    'Use current location': 'Aktuellen Standort verwenden',
    'Use my current location': 'Meinen aktuellen Standort verwenden',
    'Use this city': 'Diese Stadt verwenden',
    'Saved area ready for discovery.':
        'Gespeicherter Bereich ist für die Entdeckung bereit.',
    'Current area ready for discovery.':
        'Aktueller Bereich ist für die Entdeckung bereit.',
    'Use your current area, or just type your city and we will turn it into a nearby discovery area automatically.':
        'Nutze deinen aktuellen Bereich oder gib einfach deine Stadt ein, und wir machen automatisch einen Entdeckungsbereich in deiner Nähe daraus.',
    'Location ready for nearby discovery.':
        'Standort ist für Entdeckungen in der Nähe bereit.',
    'Area ready for nearby discovery.':
        'Bereich ist für Entdeckungen in der Nähe bereit.',
    'Discovery works best once your area is confirmed.':
        'Entdecken funktioniert am besten, sobald dein Bereich bestätigt ist.',
    'Saving your setup...': 'Deine Einrichtung wird gespeichert...',
    'Finish setup': 'Einrichtung abschließen',
    'You can also leave this blank for now and come back later.':
        'Du kannst das vorerst auch leer lassen und später zurückkommen.',
    'Saving...': 'Wird gespeichert...',
    'Save profile': 'Profil speichern',
    'Save Changes': 'Änderungen speichern',
    'Profile preview': 'Profilvorschau',
    'How people see you': 'Wie andere dich sehen',
    'Close': 'Schließen',
    'Edit': 'Bearbeiten',
    'Verified': 'Bestätigt',
    'Unverified': 'Unbestätigt',
    'Nearby ready': 'In der Nähe bereit',
    'Needs location': 'Standort fehlt',
    'Readiness': 'Bereitschaft',
    'Your profile feels complete enough to build trust quickly.':
        'Dein Profil wirkt vollständig genug, um schnell Vertrauen aufzubauen.',
    'A better photo, stronger bio, verified email, and clear area all make people more comfortable meeting you.':
        'Ein besseres Foto, eine stärkere Bio, eine bestätigte E-Mail und ein klarer Bereich machen es Menschen leichter, dich zu treffen.',
    'Photo': 'Foto',
    'Strong': 'Stark',
    'Missing': 'Fehlt',
    'Ready': 'Bereit',
    'Thin': 'Zu kurz',
    'Pending': 'Ausstehend',
    'Live': 'Aktiv',
    'Needs setup': 'Einrichtung fehlt',
    'Trust': 'Vertrauen',
    'Why people say yes': 'Warum Menschen Ja sagen',
    'This is the signal other people will see when deciding whether to train with you.':
        'Das ist das Signal, das andere sehen, wenn sie entscheiden, ob sie mit dir trainieren möchten.',
    'Complete sessions and leave partner reviews to build your public trust profile.':
        'Schließe Sessions ab und hinterlasse Bewertungen, um dein öffentliches Vertrauensprofil aufzubauen.',
    'About you': 'Über dich',
    'Your vibe': 'Dein Vibe',
    'Complete your profile to stand out and attract the right training partner.':
        'Vervollständige dein Profil, um aufzufallen und den richtigen Trainingspartner anzuziehen.',
    'Controls': 'Steuerung',
    'App & account': 'App & Konto',
    'Verification, notifications, sign out, password changes, and account removal all live there now.':
        'Bestätigung, Benachrichtigungen, Abmelden, Passwortänderungen und das Entfernen des Kontos sind jetzt dort gebündelt.',
    'Open': 'Öffnen',
    'Email verification and account safety':
        'E-Mail-Bestätigung und Kontosicherheit',
    'Push notification checks and app controls':
        'Push-Benachrichtigungen und App-Steuerung',
    'Password changes and account deletion':
        'Passwortänderungen und Kontolöschung',
    'Decision moment': 'Entscheidungsmoment',
    'What people feel first': 'Was Menschen zuerst fühlen',
    'A strong photo, a calm bio, a clear location, and a real trust trail do more than extra features ever will. This is the page that makes someone feel safe saying yes.':
        'Ein starkes Foto, eine ruhige Bio, ein klarer Standort und echte Vertrauenssignale bewirken mehr als zusätzliche Features. Diese Seite sorgt dafür, dass sich jemand sicher fühlt, Ja zu sagen.',
    'Shape your first impression': 'Forme deinen ersten Eindruck',
    'Choose a better photo': 'Wähle ein besseres Foto',
    'Use current area': 'Aktuellen Bereich verwenden',
    'Edit Profile': 'Profil bearbeiten',
    'This is the version of you people feel before they say yes to a workout.':
        'Das ist die Version von dir, die Menschen fühlen, bevor sie Ja zu einem Workout sagen.',
    'Ready for discovery': 'Bereit für Entdecken',
    'Almost ready': 'Fast bereit',
    'Everything private lives here': 'Alles rund um dein Konto an einem Ort',
    Theme: 'Design',
    Appearance: 'Ansicht',
    'Choose the brighter app look or switch into the darker late-night style.':
        'Wähle den helleren Look oder wechsle in den dunkleren Night-Mode.',
    Light: 'Hell',
    Dark: 'Dunkel',
    'Verification, push, password, and account actions live here.':
        'Bestätigung, Push, Passwort und Kontoaktionen findest du hier.',
    'Public view': 'Öffentliche Ansicht',
    'Preview': 'Vorschau',
    'View profile': 'Profil ansehen',
    'Discovery preferences': 'Entdeckungspräferenzen',
    'What you want to see': 'Was du sehen möchtest',
    'Open to any session within {distance} km.':
        'Offen für alle Sessions innerhalb von {distance} km.',
    'Looking for {types} within {distance} km.':
        'Suche nach {types} innerhalb von {distance} km.',
    'Choose what you want to see in discovery, and how far you are willing to travel.':
        'Wähle, was du in Entdecken sehen möchtest und wie weit du für eine Session fahren würdest.',
    'Open to any activity': 'Offen für jede Aktivität',
    'Preferred radius': 'Bevorzugter Radius',
    'Discovery will stay inside this distance, and people outside that radius will not appear for you.':
        'Entdecken bleibt innerhalb dieser Entfernung und Menschen außerhalb dieses Radius werden dir nicht angezeigt.',
    'Based on your profile': 'Basierend auf deinem Profil',
    'Showing {types} within {distance} km.':
        'Zeige {types} innerhalb von {distance} km.',
    'Showing all nearby sessions within {distance} km.':
        'Zeige alle Sessions in der Nähe innerhalb von {distance} km.',
    'Photos': 'Fotos',
    'Up to 5 photos. The first one becomes your main photo.':
        'Bis zu 5 Fotos. Das erste wird dein Hauptfoto.',
    'Add photo': 'Foto hinzufügen',
    'Main photo': 'Hauptfoto',
    'Photo {count}': 'Foto {count}',
    'Remove': 'Entfernen',
    'Who can see this request?': 'Wer kann diese Anfrage sehen?',
    'Only people inside this distance can discover and send interest for this post.':
        'Nur Menschen innerhalb dieser Entfernung können diese Anfrage entdecken und Interesse senden.',
    'Someone in another city will not see this unless you choose a wider radius here.':
        'Jemand in einer anderen Stadt sieht das nicht, außer du wählst hier einen größeren Radius.',
    '{distance} km': '{distance} km',
    'Group size': 'Gruppengröße',
    'Choose between 1 and 8 participant spots.':
        'Wähle zwischen 1 und 8 Teilnehmerplätzen.',
    'Use 1 for a classic partner session, or open a few spots for a small training group.':
        'Nutze 1 für eine klassische Partner-Session oder öffne ein paar Plätze für eine kleine Trainingsgruppe.',
    '{count} spots': '{count} Plätze',
    'People': 'Personen',
    'Keep every meetup with the same person under one hood.':
        'Halte alle Treffen mit derselben Person an einem Ort.',
    '{count} people': '{count} Personen',
    'No people yet': 'Noch keine Personen',
    'Once you match with someone, their active chat and older sessions stay together here.':
        'Sobald du mit jemandem matchst, bleiben aktiver Chat und ältere Sessions hier zusammen.',
    'Open latest': 'Neueste öffnen',
    'All sessions': 'Alle Sessions',
    'Hide sessions': 'Sessions ausblenden',
    '{count} active session': '{count} aktive Session',
    '{count} active sessions': '{count} aktive Sessions',
    '{count} past session': '{count} vergangene Session',
    '{count} past sessions': '{count} vergangene Sessions',
    'See your profile as other people do':
        'Sieh dein Profil so, wie andere Menschen es sehen',
    'Open a clean preview of the version people react to before they send interest.':
        'Öffne eine klare Vorschau der Version, auf die Menschen reagieren, bevor sie Interesse senden.',
    'Account control': 'Kontosteuerung',
    'Signed in as': 'Angemeldet als',
    'Limited': 'Begrenzt',
    'Notifications': 'Benachrichtigungen',
    'Push keeps matches, chat, and last-minute session changes feeling alive.':
        'Push sorgt dafür, dass Matches, Chat und kurzfristige Session-Änderungen lebendig bleiben.',
    'Push needs a physical device': 'Push benötigt ein echtes Gerät',
    'iOS Simulator and Android emulators can help with layout, but real remote push testing needs a physical phone.':
        'iOS-Simulator und Android-Emulatoren helfen beim Layout, aber echte Remote-Push-Tests brauchen ein physisches Telefon.',
    'Use an internal build for push': 'Nutze einen internen Build für Push',
    'Expo Go is fine for quick UI checks, but closed-beta push testing is more reliable in a development or preview build installed on your device.':
        'Expo Go ist okay für schnelle UI-Checks, aber Push-Tests für eine Closed Beta sind in einem auf deinem Gerät installierten Development- oder Preview-Build zuverlässiger.',
    'Project ID missing': 'Projekt-ID fehlt',
    'This build is missing the Expo project ID, so push registration cannot complete yet.':
        'Diesem Build fehlt die Expo-Projekt-ID, daher kann die Push-Registrierung noch nicht abgeschlossen werden.',
    'Push testing is ready': 'Push-Tests sind bereit',
    'This device/build can test real notification delivery for messages, matches, and plan updates.':
        'Dieses Gerät bzw. dieser Build kann echte Benachrichtigungen für Nachrichten, Matches und Plan-Updates testen.',
    'FitPartner test push': 'FitPartner Test-Push',
    'If you received this, your device is registered and ready for live session updates.':
        'Wenn du das erhalten hast, ist dein Gerät registriert und bereit für Live-Updates zu Sessions.',
    'Test push sent': 'Test-Push gesendet',
    'Check this device for the notification. On Android, remote push requires a development build instead of Expo Go.':
        'Prüfe dieses Gerät auf die Benachrichtigung. Auf Android erfordern Remote-Pushes einen Development-Build statt Expo Go.',
    'Could not send test push': 'Test-Push konnte nicht gesendet werden',
    'Send test push': 'Test-Push senden',
    'Security': 'Sicherheit',
    'Change Password': 'Passwort ändern',
    'Current password': 'Aktuelles Passwort',
    'Keep your account secure if you reuse this app across devices or testers.':
        'Halte dein Konto sicher, wenn du diese App auf mehreren Geräten oder mit Testern verwendest.',
    'Missing details': 'Fehlende Angaben',
    'Fill out your current password and the new password twice.':
        'Fülle dein aktuelles Passwort und das neue Passwort zweimal aus.',
    'Re-enter the same new password twice.':
        'Gib dasselbe neue Passwort zweimal ein.',
    'Your password has been changed successfully.':
        'Dein Passwort wurde erfolgreich geändert.',
    'Could not change password': 'Passwort konnte nicht geändert werden',
    'Updating password...': 'Passwort wird aktualisiert...',
    'Change password': 'Passwort ändern',
    'App controls': 'App-Steuerung',
    'App Controls': 'App-Steuerung',
    'Quick actions for this install and your signed-in account.':
        'Schnelle Aktionen für diese Installation und dein angemeldetes Konto.',
    'Refresh profile': 'Profil aktualisieren',
    'Sign out': 'Abmelden',
    'Sign out everywhere?': 'Überall abmelden?',
    'This signs your account out on every phone and device, including this one.':
        'Dadurch wird dein Konto auf jedem Telefon und Gerät abgemeldet, auch auf diesem.',
    Cancel: 'Abbrechen',
    'Sign out everywhere': 'Überall abmelden',
    'Could not sign out everywhere': 'Konnte nicht überall abmelden',
    'Signing out...': 'Wird abgemeldet...',
    'Legal': 'Rechtliches',
    'Legal documents': 'Rechtliche Dokumente',
    'Privacy, provider information, and service rules for FitPartner.':
        'Datenschutz, Anbieterinformationen und Nutzungsregeln für FitPartner.',
    'Trust & safety': 'Vertrauen & Sicherheit',
    'Support and rules': 'Support und Regeln',
    'Get help, send beta feedback, and review the rules that keep FitPartner training-first.':
        'Hole dir Hilfe, sende Beta-Feedback und lies die Regeln, die FitPartner trainingsfokussiert halten.',
    'Contact support': 'Support kontaktieren',
    'Beta feedback': 'Beta-Feedback',
    'Community rules': 'Community-Regeln',
    'Safety tips': 'Sicherheitstipps',
    'Could not open email': 'E-Mail konnte nicht geöffnet werden',
    'Privacy Policy': 'Datenschutzerklärung',
    'Imprint': 'Impressum',
    'Terms': 'Nutzungsbedingungen',
    'Last updated: {date}': 'Zuletzt aktualisiert: {date}',
    'Launch placeholder: replace this with lawyer-reviewed text before public release.':
        'Launch-Platzhalter: Vor öffentlichem Release durch anwaltlich geprüften Text ersetzen.',
    'Controller': 'Verantwortliche Stelle',
    'Add the legal name, address, email address, and privacy contact for the person or company responsible for FitPartner.':
        'Ergänze den rechtlichen Namen, die Anschrift, E-Mail-Adresse und den Datenschutzkontakt der für FitPartner verantwortlichen Person oder Firma.',
    'Data we process': 'Daten, die wir verarbeiten',
    'Account data, profile details, photos, approximate location, training sessions, interests, messages, push tokens, safety reports, blocks, reviews, telemetry, and support messages.':
        'Kontodaten, Profildetails, Fotos, ungefährer Standort, Trainingssessions, Interessen, Nachrichten, Push-Tokens, Sicherheitsmeldungen, Blockierungen, Bewertungen, Telemetrie und Support-Nachrichten.',
    'Why we process it': 'Warum wir sie verarbeiten',
    'To create accounts, show nearby training sessions, coordinate accepted sessions, deliver chat and push notifications, improve safety, prevent abuse, and operate the service.':
        'Um Konten zu erstellen, nahegelegene Trainingssessions anzuzeigen, akzeptierte Sessions zu koordinieren, Chat- und Push-Benachrichtigungen zu liefern, Sicherheit zu verbessern, Missbrauch zu verhindern und den Dienst zu betreiben.',
    'Processors and recipients': 'Auftragsverarbeiter und Empfänger',
    'List hosting, database, storage, email, push notification, analytics/crash reporting, and moderation providers, including any third-country transfers and safeguards.':
        'Liste Hosting-, Datenbank-, Speicher-, E-Mail-, Push-Benachrichtigungs-, Analyse-/Crash-Reporting- und Moderationsanbieter inklusive Drittlandübermittlungen und Garantien auf.',
    'Retention and deletion': 'Speicherung und Löschung',
    'Explain how long account data, messages, reports, photos, and telemetry are kept, and how users can request access, correction, export, deletion, restriction, or objection.':
        'Erkläre, wie lange Kontodaten, Nachrichten, Meldungen, Fotos und Telemetrie gespeichert werden und wie Nutzer Auskunft, Berichtigung, Export, Löschung, Einschränkung oder Widerspruch verlangen können.',
    'Provider information': 'Anbieterinformationen',
    'Add legal name/company name, street address, country, email, and any required company register, VAT, or representative details.':
        'Ergänze rechtlichen Namen/Firmennamen, Anschrift, Land, E-Mail und erforderliche Angaben zu Register, USt-ID oder Vertretungsberechtigten.',
    'Contact': 'Kontakt',
    'Add a reachable email address for legal notices and support. If required, add phone or other fast contact options.':
        'Ergänze eine erreichbare E-Mail-Adresse für rechtliche Hinweise und Support. Falls erforderlich, ergänze Telefon oder andere schnelle Kontaktmöglichkeiten.',
    'Responsible for content': 'Inhaltlich verantwortlich',
    'Add the person responsible for editorial content if this applies to your launch setup.':
        'Ergänze die für redaktionelle Inhalte verantwortliche Person, falls das auf dein Launch-Setup zutrifft.',
    'Service rules': 'Regeln des Dienstes',
    'FitPartner is for arranging real training sessions, not dating, harassment, spam, sexual messaging, unsafe behavior, or fake profiles.':
        'FitPartner dient zur Organisation echter Trainingssessions, nicht für Dating, Belästigung, Spam, sexuelle Nachrichten, unsicheres Verhalten oder Fake-Profile.',
    'User responsibilities': 'Pflichten der Nutzer',
    'Users should provide accurate information, respect other members, meet in safe public places, and only message in accepted session context.':
        'Nutzer sollen richtige Angaben machen, andere Mitglieder respektieren, sich an sicheren öffentlichen Orten treffen und nur im Kontext akzeptierter Sessions schreiben.',
    'Safety enforcement': 'Sicherheitsdurchsetzung',
    'Explain blocking, reporting, moderation review, account restrictions, session cancellation, no-show handling, and removal of abusive content or accounts.':
        'Erkläre Blockieren, Melden, Moderationsprüfung, Kontobeschränkungen, Session-Absagen, No-Show-Behandlung und Entfernung missbräuchlicher Inhalte oder Konten.',
    'Danger zone': 'Gefahrenbereich',
    'Delete Account': 'Konto löschen',
    'Type DELETE': 'DELETE eingeben',
    'This removes your account, active posts, and ongoing access. There is no undo.':
        'Dadurch werden dein Konto, aktive Beiträge und der laufende Zugriff entfernt. Das kann nicht rückgängig gemacht werden.',
    'Missing password': 'Passwort fehlt',
    'Enter your password before deleting your account.':
        'Gib dein Passwort ein, bevor du dein Konto löschst.',
    'Confirm deletion': 'Löschung bestätigen',
    'Type DELETE to confirm that you want to remove the account.':
        'Tippe DELETE ein, um zu bestätigen, dass du das Konto entfernen möchtest.',
    'Delete account forever?': 'Konto endgültig löschen?',
    'This removes your profile, posts, and active account access. This cannot be undone.':
        'Dadurch werden dein Profil, deine Beiträge und der aktive Kontozugang entfernt. Das kann nicht rückgängig gemacht werden.',
    'Keep account': 'Konto behalten',
    'Delete account': 'Konto löschen',
    'Could not delete account': 'Konto konnte nicht gelöscht werden',
    'Deleting account...': 'Konto wird gelöscht...',
    'Delete account forever': 'Konto endgültig löschen',
    'No reviews yet': 'Noch keine Bewertungen',
    'New': 'Neu',
    '{count} completed sessions': '{count} abgeschlossene Sessions',
    '{count} review • {completed} completed':
        '{count} Bewertung • {completed} abgeschlossen',
    '{count} reviews • {completed} completed':
        '{count} Bewertungen • {completed} abgeschlossen',
    'Activity Type': 'Aktivitätstyp',
    'Gym': 'Gym',
    'Running': 'Laufen',
    'Cycling': 'Radfahren',
    'Yoga': 'Yoga',
    'Hiking': 'Wandern',
    'Swimming': 'Schwimmen',
    'Walking': 'Gehen',
    'Other': 'Sonstiges',
    'Edit Partner Post': 'Partner-Post bearbeiten',
    'Post Partner Request': 'Partneranfrage posten',
    'LOOKING FOR A PARTNER': 'SUCHT EINEN PARTNER',
    'Adjust your post before you choose':
        'Passe deinen Post an, bevor du dich entscheidest',
    'Create the session you want': 'Erstelle die Session, die du willst',
    'Update the timing, vibe, or notes so the right match stands out.':
        'Passe Zeit, Vibe oder Notizen an, damit das richtige Match heraussticht.',
    'Post a flexible training request or lock in a specific session time, then choose the person you want to train with.':
        'Erstelle eine flexible Trainingsanfrage oder lege eine konkrete Session-Zeit fest und wähle dann die Person aus, mit der du trainieren möchtest.',
    'Headline': 'Überschrift',
    'Example: Looking for a gym buddy near Mitte':
        'Beispiel: Suche Trainingsbuddy in der Nähe von Mitte',
    'Keep it short and specific so the right people stand out.':
        'Halte es kurz und konkret, damit die richtigen Leute auffallen.',
    'Schedule': 'Zeitplanung',
    'General': 'Allgemein',
    'I am open and can figure out the exact time in chat.':
        'Ich bin offen und kann die genaue Zeit im Chat klären.',
    'Set Time': 'Feste Zeit',
    'I want a partner for a specific session slot.':
        'Ich möchte einen Partner für ein konkretes Zeitfenster.',
    'Preferred day': 'Bevorzugter Tag',
    'Session date': 'Session-Datum',
    'Duration': 'Dauer',
    'Session time': 'Session-Zeit',
    'Flexible posts still keep a rough day on the card so people know when you want to train.':
        'Flexible Posts behalten trotzdem einen ungefähren Tag auf der Karte, damit Leute wissen, wann du trainieren möchtest.',
    'Intensity': 'Intensität',
    'Extra Notes': 'Zusätzliche Notizen',
    'Goals, location specifics, pace, what kind of partner you want...':
        'Ziele, Ortsdetails, Tempo, welche Art Partner du suchst...',
    'Posting...': 'Wird gepostet...',
    'Post And Find Partner': 'Posten und Partner finden',
    'Post updated. Keep browsing when you are ready to choose your partner.':
        'Post aktualisiert. Schau weiter, wenn du bereit bist, deinen Partner auszuwählen.',
    'Your request is live now. Let people show interest first, then review them and choose who you want for the session.':
        'Deine Anfrage ist jetzt live. Lass erst Interesse eingehen, prüfe dann die Personen und wähle aus, mit wem du die Session machen willst.',
    'Could not save changes': 'Änderungen konnten nicht gespeichert werden',
    'Could not post request': 'Anfrage konnte nicht gepostet werden',
    'Add a short title for your partner post.':
        'Füge eine kurze Überschrift für deinen Partner-Post hinzu.',
    'Duration must be a positive number of minutes.':
        'Die Dauer muss eine positive Anzahl an Minuten sein.',
    'Check your post': 'Prüfe deinen Post',
    'Please review the form and try again.':
        'Bitte prüfe das Formular und versuche es erneut.',
    'About': 'Über',
    'Already interested': 'Bereits interessiert',
    'Interest sent': 'Interesse gesendet',
    'You already raised your hand for this request. If they choose you, it will move into Matches.':
        'Du hast bereits Interesse an dieser Anfrage gezeigt. Wenn du ausgewählt wirst, erscheint sie bei deinen Matches.',
    'They can now review your interest from their queue. If they choose you, the session will move into your matches.':
        'Die Person kann dein Interesse jetzt in ihrer Warteschlange sehen. Wenn sie dich auswählt, erscheint die Session bei deinen Matches.',
    'Could not send interest': 'Interesse konnte nicht gesendet werden',
    '{distance} km away': '{distance} km entfernt',
    'Schedule can be coordinated after matching':
        'Die Zeit kann nach dem Match abgestimmt werden',
    'Open request': 'Offene Anfrage',
    'Open training session': 'Offene Trainingssession',
    'Flexible': 'Flexibel',
    'Fixed time': 'Feste Zeit',
    'Looking for someone nearby who wants to train consistently and keep the vibe easy to say yes to.':
        'Suche jemanden in der Nähe, der regelmäßig trainieren möchte und bei dem sich ein Ja leicht anfühlt.',
    'You cannot interact with this request because this person blocked you.':
        'Du kannst mit dieser Anfrage nicht interagieren, weil dich diese Person blockiert hat.',
    'You blocked this person. Unblock them first if you want to interact again.':
        'Du hast diese Person blockiert. Entblocke sie zuerst, wenn du wieder interagieren möchtest.',
    "I'm interested": 'Ich bin interessiert',
    'Optional interest message': 'Optionale Interessensnachricht',
    'Add your training fit, goal, or availability...':
        'Ergänze, warum du passt, dein Ziel oder deine Verfügbarkeit...',
    'View only': 'Nur ansehen',
    'Back': 'Zurück',
    'What happens next': 'So geht es weiter',
    'They will see your interest in their review queue the next time they open the app.':
        'Sie sehen dein Interesse in ihrer Auswahl, wenn sie die App das nächste Mal öffnen.',
    'If they choose you, the request moves into Matches and you can confirm details there.':
        'Wenn sie dich auswählen, wandert die Anfrage zu den Matches und du kannst dort die Details bestätigen.',
    'Meetups': 'Treffen',
    'Focused on staying consistent, keeping plans clear, and making training feel easier to show up for.':
        'Fokussiert auf Konstanz, klare Absprachen und Sessions, zu denen man gerne erscheint.',
    'Why this could work': 'Warum das passen könnte',
    'Nearby and active right now, so the match could turn into a real session quickly.':
        'In der Nähe und gerade aktiv, sodass daraus schnell eine echte Session werden könnte.',
    'Fitness level marked as {level}, which helps set expectations before you coordinate.':
        'Trainingsniveau mit {level} angegeben, was vor der Abstimmung die Erwartungen klärt.',
    'Profile fit and session details are clear enough to start a real conversation.':
        'Profil und Session-Details sind klar genug, um ein echtes Gespräch zu starten.',
    'Trust snapshot: {summary}.': 'Vertrauensausschnitt: {summary}.',
    'Still building trust history, so the first chat matters more than reviews here.':
        'Die Vertrauenshistorie baut sich noch auf, daher zählt hier der erste Chat mehr als Bewertungen.',
    'Blocking hides this person from discovery and stops new interactions. Reporting stores a moderation record for follow-up.':
        'Blockieren blendet diese Person aus der Entdeckung aus und stoppt neue Interaktionen. Eine Meldung speichert einen Moderationsfall zur Nachverfolgung.',
    'Block': 'Blockieren',
    'Unblock': 'Entblocken',
    'Report': 'Melden',
    'Choose Your Partner': 'Wähle deinen Partner',
    'Interested ({count})': 'Interessiert ({count})',
    'Explore ({count})': 'Erkunden ({count})',
    'Queue Ready': 'Warteschlange bereit',
    'INTERESTED QUEUE': 'INTERESSENTEN',
    'BROADER POOL': 'GRÖSSERER POOL',
    'You choose who feels right':
        'Du entscheidest, wer sich richtig anfühlt',
    'Widen the pool if you want more options':
        'Erweitere den Pool, wenn du mehr Optionen möchtest',
    'These people already raised their hand for this session. Swipe through the queue and pick the best fit for tomorrow, not whoever arrived first.':
        'Diese Personen haben bereits Interesse an dieser Session gezeigt. Swipe durch die Warteschlange und wähle die beste Option für morgen aus, nicht einfach die erste Person.',
    'This is your optional wider pool: nearby people who are also actively looking, even if they have not liked this exact post yet.':
        'Das ist dein optionaler größerer Pool: Menschen in der Nähe, die ebenfalls aktiv suchen, auch wenn sie diesen genauen Post noch nicht gelikt haben.',
    'Loading interested people': 'Interessierte Personen werden geladen',
    'Loading broader nearby matches': 'Größerer Pool in der Nähe wird geladen',
    'Pulling together the people who already liked this session.':
        'Die Personen, die diese Session bereits gelikt haben, werden zusammengestellt.',
    'Looking for nearby reciprocal requests you could still choose from.':
        'Es werden passende Anfragen in der Nähe gesucht, aus denen du noch auswählen könntest.',
    'Could not load candidates': 'Kandidaten konnten nicht geladen werden',
    'Try Again': 'Erneut versuchen',
    'Next up': 'Als Nächstes',
    'PASS': 'WEITER',
    'PICK': 'AUSWÄHLEN',
    ACCEPT: 'ANNEHMEN',
    DECLINE: 'ABLEHNEN',
    '1 live request': '1 aktive Anfrage',
    '{count} live requests': '{count} aktive Anfragen',
    'Interested in this session': 'Für diese Session interessiert',
    'Broader nearby match': 'Breiteres Match in der Nähe',
    'Partner selected from your interested queue. Lock in the meetup details right away.':
        'Partner aus deiner Interessentenliste ausgewählt. Lege die Treffdetails direkt fest.',
    'Partner selected from the broader nearby pool. Lock in the meetup details right away.':
        'Partner aus dem größeren Pool in der Nähe ausgewählt. Lege die Treffdetails direkt fest.',
    'Could not select partner': 'Partner konnte nicht ausgewählt werden',
    'Could not decline interest': 'Interesse konnte nicht abgelehnt werden',
    'Why this training fit stands out':
        'Warum diese Trainingspassung auffällt',
    'Live training request': 'Aktive Trainingsanfrage',
    'Interest signal': 'Interessenssignal',
    'Interested in this session and actively posting':
        'Für diese Session interessiert und selbst aktiv am Posten',
    'Real active post': 'Echter aktiver Post',
    'Already interested in this post': 'Bereits an diesem Post interessiert',
    'No live post right now': 'Gerade kein aktiver Post',
    'They already raised their hand for your request, even though they do not have another active post live right now.':
        'Diese Person hat Interesse an deiner Anfrage gezeigt, auch wenn sie gerade keinen weiteren aktiven Post live hat.',
    'This person is nearby and has compatible training context, but they do not have another active partner request live at the moment.':
        'Diese Person ist in der Nähe und hat passenden Trainingskontext, aber gerade keine weitere aktive Partneranfrage live.',
    'Interest message': 'Interessensnachricht',
    'Training style': 'Trainingsstil',
    'Preferred training': 'Bevorzugtes Training',
    'Focused on consistency, good energy, and showing up for the session.':
        'Fokussiert auf Konstanz, gute Energie und zuverlässiges Erscheinen zur Session.',
    'Drag the card to decide, or use the buttons below if you prefer tapping.':
        'Ziehe die Karte zum Entscheiden oder nutze die Buttons unten, wenn du lieber tippst.',
    'No interested people yet': 'Noch keine interessierten Personen',
    'No broader matches right now': 'Gerade keine weiteren Matches',
    'Your post is live, but nobody else has shown interest yet. You can wait for interest to come in or explore a wider nearby pool.':
        'Dein Post ist live, aber noch niemand hat Interesse gezeigt. Du kannst warten oder einen größeren Pool in der Nähe erkunden.',
    'Your post is live, but nobody has shown interest yet. Give it a bit of time and come back when more people show interest.':
        'Dein Post ist live, aber noch niemand hat Interesse gezeigt. Gib ihm etwas Zeit und komm zurück, wenn mehr Menschen Interesse zeigen.',
    'There are no broader nearby matches right now. Your main interested queue will still update as people show interest in the session.':
        'Gerade gibt es keine weiteren Matches in der Nähe. Deine Interessentenliste aktualisiert sich weiter, wenn Menschen Interesse an der Session zeigen.',
    'Back To Post': 'Zurück zum Post',
    'Selected Partner': 'Ausgewählter Partner',
    'Session Host': 'Session-Gastgeber',
    'Match first': 'Erst matchen',
    'Needs confirmation': 'Bestätigung nötig',
    'Session Detail': 'Session-Details',
    'Partner Selected': 'Partner ausgewählt',
    'Review Interested': 'Interessierte prüfen',
    'Waiting For Interest': 'Warte auf Interesse',
    'Chat Disabled': 'Chat deaktiviert',
    'Open Chat': 'Chat öffnen',
    'Waiting For Match': 'Warte auf Match',
    'Partner selected': 'Partner ausgewählt',
    'Confirm session': 'Session bestätigen',
    'Keep it moving in chat': 'Im Chat dranbleiben',
    'Could not cancel session': 'Session konnte nicht abgesagt werden',
    'Plan Updated': 'Plan aktualisiert',
    'Step 3 Complete': 'Schritt 3 abgeschlossen',
    'Your meetup details are updated. Both people now see the latest plan.':
        'Deine Treffdetails sind aktualisiert. Beide sehen jetzt den neuesten Plan.',
    'Your session plan is locked in. Use chat for any last-minute coordination.':
        'Dein Session-Plan steht fest. Nutze den Chat für letzte Abstimmungen.',
    'Could not save session plan': 'Session-Plan konnte nicht gespeichert werden',
    'Session Confirmed': 'Session bestätigt',
    'Outcome Saved': 'Ergebnis gespeichert',
    'Both people marked the session completed. You can review your partner now.':
        'Beide haben die Session als abgeschlossen markiert. Du kannst deinen Partner jetzt bewerten.',
    'Your session outcome is saved and synced with the other person.':
        'Dein Session-Ergebnis ist gespeichert und mit der anderen Person synchronisiert.',
    'Could not save session outcome':
        'Session-Ergebnis konnte nicht gespeichert werden',
    'User Blocked': 'Nutzer blockiert',
    'They will no longer appear in discovery, candidate queues, or chat.':
        'Diese Person erscheint nicht mehr in Entdecken, Kandidatenlisten oder im Chat.',
    'You will not see each other in discovery or new session flows.':
        'Ihr seht euch nicht mehr in Entdecken oder neuen Session-Abläufen.',
    'Blocking...': 'Wird blockiert...',
    'Could not update block': 'Blockierung konnte nicht aktualisiert werden',
    'Cancel this matched session?': 'Diese gematchte Session absagen?',
    'Cancel this post?': 'Diesen Post absagen?',
    'This will cancel the session for both people and remove it from upcoming activities.':
        'Dadurch wird die Session für beide Personen abgesagt und aus den kommenden Aktivitäten entfernt.',
    'This will remove your open partner request from the active list.':
        'Dadurch wird deine offene Partneranfrage aus der aktiven Liste entfernt.',
    'Keep it': 'Behalten',
    'Check your plan details': 'Prüfe deine Plandetails',
    'Please review the plan form and try again.':
        'Bitte prüfe das Planformular und versuche es erneut.',
    'This hides them from discovery and stops new interaction flows, including chat.':
        'Das blendet sie aus Entdecken aus und stoppt neue Interaktionen, einschließlich Chat.',
    'Step 2 Done': 'Schritt 2 erledigt',
    'Step 2 Ready': 'Schritt 2 bereit',
    'Right now': 'Gerade jetzt',
    'You and {name} are matched': 'Du und {name} seid gematcht',
    '{name} is selected': '{name} ist ausgewählt',
    'Your meetup details are locked in. Use chat to confirm the little things and keep the momentum going.':
        'Deine Treffdetails stehen fest. Nutze den Chat, um die Kleinigkeiten zu bestätigen und den Schwung mitzunehmen.',
    'Nice call. Now lock in the exact time and meeting point so you and {name} see the same plan.':
        'Gute Wahl. Legt jetzt die genaue Zeit und den Treffpunkt fest, damit du und {name} denselben Plan seht.',
    'Confirm Meetup Details': 'Treffdetails bestätigen',
    'Choose a partner first. Once matched, both people can confirm the exact time and meeting point here.':
        'Wähle zuerst einen Partner. Sobald ihr gematcht seid, können beide hier die genaue Zeit und den Treffpunkt bestätigen.',
    'Lock in the exact meetup details for both people.':
        'Lege die genauen Treffdetails für beide fest.',
    'Date': 'Datum',
    'Time': 'Uhrzeit',
    'Meeting point': 'Treffpunkt',
    'Gym lobby, park entrance, studio front desk...':
        'Fitnessstudio-Lobby, Parkeingang, Studio-Empfang...',
    'Meetup notes': 'Treffnotizen',
    'What to bring, how to spot you, warmup plan...':
        'Was mitzubringen ist, woran man dich erkennt, Aufwärmplan...',
    'Save Details': 'Details speichern',
    'Finalize the time and place next so this match turns into a real workout.':
        'Lege als Nächstes Zeit und Ort fest, damit aus diesem Match ein echtes Workout wird.',
    'Edit Details': 'Details bearbeiten',
    'Confirm Details': 'Details bestätigen',
    'Session Outcome': 'Session-Ergebnis',
    'Tell the app what actually happened so trust and reviews stay grounded in real life.':
        'Sag der App, was wirklich passiert ist, damit Vertrauen und Bewertungen im echten Leben verankert bleiben.',
    'Your response': 'Deine Rückmeldung',
    'Use this when the meetup really happened, even if it was shorter or different than planned.':
        'Nutze das, wenn das Treffen wirklich stattgefunden hat, auch wenn es kürzer oder anders als geplant war.',
    'Use this if one person never showed up or disappeared before the meetup started.':
        'Nutze das, wenn eine Person nie erschienen ist oder vor dem Treffen verschwunden ist.',
    'Use this when the session was called off after matching, even if it was last minute.':
        'Nutze das, wenn die Session nach dem Match abgesagt wurde, auch wenn es kurzfristig war.',
    'Save Outcome': 'Ergebnis speichern',
    'Your side': 'Deine Seite',
    'Their side': 'Ihre Seite',
    'Confirm Outcome': 'Ergebnis bestätigen',
    'Edit Outcome': 'Ergebnis bearbeiten',
    'Rate Partner': 'Partner bewerten',
    'Status': 'Status',
    'Your post is live and {count} person is already interested. Swipe through that queue and choose who feels like the best fit for this session.':
        'Dein Post ist live und {count} Person ist bereits interessiert. Swipe durch die Liste und wähle aus, wer für diese Session am besten passt.',
    'Your post is live and {count} people are already interested. Swipe through that queue and choose who feels like the best fit for this session.':
        'Dein Post ist live und {count} Personen sind bereits interessiert. Swipe durch die Liste und wähle aus, wer für diese Session am besten passt.',
    'Your post is live. Let people show interest first, then review that queue and decide who you want to train with.':
        'Dein Post ist live. Lass zuerst Interesse eingehen, prüfe dann die Liste und entscheide, mit wem du trainieren möchtest.',
    'This session is now in the past. Confirm what happened here before the review flow unlocks.':
        'Diese Session liegt jetzt in der Vergangenheit. Bestätige hier, was passiert ist, bevor der Bewertungsfluss freigeschaltet wird.',
    'You blocked this user, so chat and new discovery flows are disabled between you.':
        'Du hast diesen Nutzer blockiert, daher sind Chat und neue Entdeckungsflüsse zwischen euch deaktiviert.',
    'This user blocked you, so chat and new interaction flows are unavailable.':
        'Dieser Nutzer hat dich blockiert, daher sind Chat und neue Interaktionen nicht verfügbar.',
    'This session is matched and the meetup details are confirmed.':
        'Diese Session ist gematcht und die Treffdetails sind bestätigt.',
    'This session has an active participant pair. Confirm the meetup details, then keep the rest coordinated in chat.':
        'Diese Session hat bereits ein aktives Teilnehmerpaar. Bestätige die Treffdetails und koordiniere den Rest im Chat.',
    'This session is still waiting for someone to join. Chat will unlock once the activity is accepted.':
        'Diese Session wartet noch darauf, dass jemand beitritt. Der Chat wird freigeschaltet, sobald die Aktivität angenommen wird.',
    'Latest chat: {message}': 'Letzter Chat: {message}',
    'Chat will help you lock in the final details.':
        'Der Chat hilft dir dabei, die letzten Details festzuzurren.',
    'You blocked this person. New chat and discovery flows are disabled.':
        'Du hast diese Person blockiert. Neue Chat- und Entdeckungsflüsse sind deaktiviert.',
    'This person blocked you. Chat and new interaction flows are unavailable.':
        'Diese Person hat dich blockiert. Chat und neue Interaktionen sind nicht verfügbar.',
    'Notes': 'Notizen',
    'No extra notes were added for this session yet.':
        'Für diese Session wurden noch keine zusätzlichen Notizen hinzugefügt.',
    'Timing': 'Zeit',
    'Flexible around {time}': 'Flexibel rund um {time}',
    'Starts {time}': 'Startet {time}',
    'Confirmed meetup {time}': 'Bestätigtes Treffen {time}',
    'Duration {count} minutes': 'Dauer {count} Minuten',
    'Intensity {value}': 'Intensität {value}',
    'Explore Wider Pool': 'Größeren Pool erkunden',
    'Edit Post': 'Post bearbeiten',
    'Cancelling...': 'Wird abgesagt...',
    'Session Chat': 'Session-Chat',
    'Session conversation': 'Session-Gespräch',
    'Training with {name}': 'Training mit {name}',
    'Waiting': 'Warten',
    'Needs plan': 'Plan fehlt',
    'Session details are loading.': 'Session-Details werden geladen.',
    'This session has not been matched yet, so chat details are limited for now.':
        'Diese Session ist noch nicht gematcht, daher sind die Chat-Details im Moment begrenzt.',
    'Final meetup details are not locked in yet. Head back to the session detail screen if you want to confirm the exact time and meeting point.':
        'Die finalen Treffdetails stehen noch nicht fest. Geh zurück zur Session-Detailseite, wenn du die genaue Zeit und den Treffpunkt bestätigen möchtest.',
    'Session details confirmed.': 'Session-Details bestätigt.',
    'Arrived': 'Angekommen',
    'On my way': 'Bin unterwegs',
    'Not checked in': 'Nicht eingecheckt',
    'Could not send': 'Senden fehlgeschlagen',
    'Could not update check-in': 'Check-in konnte nicht aktualisiert werden',
    'No activity selected. Open a session from Matches and try again.':
        'Keine Aktivität ausgewählt. Öffne eine Session aus Matches und versuche es erneut.',
    'Perfect, see you then.': 'Perfekt, bis dann.',
    "I'll be there a few minutes early.": 'Ich bin ein paar Minuten früher da.',
    'All set on my side.': 'Bei mir ist alles bereit.',
    'Unblock this user?': 'Diesen Nutzer entblocken?',
    'Block this user?': 'Diesen Nutzer blockieren?',
    'They can appear in discovery and message flows again after unblocking.':
        'Nach dem Entblocken kann diese Person wieder in Entdecken und Nachrichten auftauchen.',
    'This stops new chat and hides them from discovery and partner selection.':
        'Das stoppt neue Chats und blendet die Person aus Entdecken und der Partnerauswahl aus.',
    'Pinned Session Plan': 'Angehefteter Session-Plan',
    'Original post:': 'Ursprünglicher Post:',
    'You': 'Du',
    'Partner': 'Partner',
    'Quick day-of check-in': 'Kurzer Tages-Check-in',
    'Let your partner know whether you are heading out, running late, or already there.':
        'Lass deinen Partner wissen, ob du losgehst, dich verspätest oder schon da bist.',
    'You blocked this person. Chat is now disabled.':
        'Du hast diese Person blockiert. Der Chat ist jetzt deaktiviert.',
    'This person blocked you. Chat is unavailable.':
        'Diese Person hat dich blockiert. Der Chat ist nicht verfügbar.',
    'Loading conversation': 'Konversation wird geladen',
    'Failed to load messages.': 'Nachrichten konnten nicht geladen werden.',
    'No messages yet. Start with a quick hello and sort out any last details here.':
        'Noch keine Nachrichten. Starte mit einem kurzen Hallo und kläre hier die letzten Details.',
    'Chat disabled because one of you blocked the other':
        'Chat deaktiviert, weil eine Person die andere blockiert hat',
    'Type a message...': 'Nachricht schreiben...',
    'Send': 'Senden',
    'Rate Your Partner': 'Bewerte deinen Partner',
    'Completed Session': 'Abgeschlossene Session',
    'Review saved': 'Bewertung gespeichert',
    'Your feedback is now part of their trust profile.':
        'Dein Feedback ist jetzt Teil ihres Vertrauensprofils.',
    'Could not save review': 'Bewertung konnte nicht gespeichert werden',
    'How did the meetup go?': 'Wie lief das Treffen?',
    'Keep it honest and lightweight. This helps future partners decide whether to trust the match.':
        'Halte es ehrlich und leicht. So können künftige Partner besser entscheiden, ob sie dem Match vertrauen.',
    'Optional note about reliability, vibe, communication, or whether you would train together again...':
        'Optionaler Hinweis zu Zuverlässigkeit, Vibe, Kommunikation oder ob du wieder zusammen trainieren würdest...',
    'Submit Review': 'Bewertung senden',
    'Report User': 'Nutzer melden',
    'Report submitted': 'Meldung gesendet',
    'Thanks. We saved your report for follow-up.':
        'Danke. Wir haben deine Meldung für die Nachverfolgung gespeichert.',
    'Could not submit report': 'Meldung konnte nicht gesendet werden',
    'Safety': 'Sicherheit',
    'Reporting from {originLabel}.': 'Gemeldet aus {originLabel}.',
    'Tell us what went wrong so the safety history is preserved.':
        'Sag uns, was schiefgelaufen ist, damit die Sicherheits-Historie erhalten bleibt.',
    'What happened?': 'Was ist passiert?',
    'Spam': 'Spam',
    'Inappropriate flirting or sexual message':
        'Unangemessenes Flirten oder sexuelle Nachricht',
    'Sexual, romantic, or boundary-crossing messages in a training context.':
        'Sexuelle, romantische oder grenzüberschreitende Nachrichten in einem Trainingskontext.',
    'Pushy, irrelevant, or clearly not here to train.':
        'Aufdringlich, unpassend oder klar nicht hier, um zu trainieren.',
    'Harassment': 'Belästigung',
    'Rude, abusive, or repeatedly crossing boundaries.':
        'Unhöflich, beleidigend oder wiederholt grenzüberschreitend.',
    'Fake profile': 'Fake-Profil',
    'Profile feels misleading or clearly not real.':
        'Das Profil wirkt irreführend oder eindeutig nicht echt.',
    'No-show': 'Nicht erschienen',
    'Did not turn up or disappeared after confirming.':
        'Nicht erschienen oder nach der Bestätigung verschwunden.',
    'Unsafe behavior': 'Unsicheres Verhalten',
    'Made the meetup or conversation feel unsafe.':
        'Das Treffen oder Gespräch hat sich unsicher angefühlt.',
    'Anything else you think we should look at.':
        'Alles andere, das wir uns deiner Meinung nach ansehen sollten.',
    'Extra context': 'Zusätzlicher Kontext',
    'Optional, but helpful if you want to explain what happened in more detail.':
        'Optional, aber hilfreich, wenn du genauer erklären möchtest, was passiert ist.',
    'Add anything we should know...':
        'Füge alles hinzu, was wir wissen sollten...',
    'Submit Report': 'Meldung absenden',
    'Discovery needs a connection': 'Entdecken braucht eine Verbindung',
    'We could not load nearby sessions right now. Please try again.':
        'Nahegelegene Sessions konnten gerade nicht geladen werden. Bitte versuche es erneut.',
    'Refreshing...': 'Wird aktualisiert...',
    'Try again': 'Erneut versuchen',
    'Nothing matched that search': 'Nichts passte zu dieser Suche',
    'Try a different name, activity, or goal, or clear the search to see nearby sessions again.':
        'Versuche einen anderen Namen, eine andere Aktivität oder ein anderes Ziel oder lösche die Suche, um wieder Sessions in deiner Nähe zu sehen.',
    'Clear search': 'Suche löschen',
    'No flexible requests right now': 'Gerade keine flexiblen Anfragen',
    'You are only showing flexible-time sessions at the moment. Switch that off to see every nearby listing again.':
        'Du zeigst gerade nur Sessions mit flexibler Zeit an. Schalte das aus, um wieder alle Einträge in deiner Nähe zu sehen.',
    'Show all timings': 'Alle Zeiten anzeigen',
    'You cleared the current stack': 'Du hast den aktuellen Stapel geleert',
    'Refresh for another pass through nearby sessions, or change your filters for a different mix.':
        'Aktualisiere für einen weiteren Durchgang durch Sessions in der Nähe oder ändere deine Filter für eine andere Mischung.',
    'Refresh suggestions': 'Vorschläge aktualisieren',
    'Open profile': 'Profil öffnen',
    'Clear filters': 'Filter löschen',
    'No more matches right now': 'Gerade keine weiteren Matches',
    'Refresh to check again, or try a different activity filter to widen the mix.':
        'Aktualisiere, um erneut zu prüfen, oder probiere einen anderen Aktivitätsfilter für eine breitere Auswahl.',
    'Discovery is warming up': 'Entdecken startet gerade',
    'Pulling together nearby sessions for you now.':
        'Nahegelegene Sessions werden gerade für dich zusammengestellt.',
    'Hi, {name}': 'Hi, {name}',
    'there': 'du',
    'Browse live training sessions and match with people nearby.':
        'Entdecke Live-Trainingssessions und matche mit Menschen in deiner Nähe.',
    'Try Premium': 'Premium testen',
    'Search activities, people, goals': 'Aktivitäten, Menschen, Ziele suchen',
    'Active partner requests': 'Aktive Partneranfragen',
    '{count} listings to compare': '{count} Einträge zum Vergleichen',
    'Discovery queue': 'Entdecke',
    'Swipe': 'Swipen',
    'Closest': 'Nah',
    'Soonest': 'Bald',
    'Top rated': 'Am besten bewertet',
    'Flexible only': 'Nur flexibel',
    'Loading nearby sessions': 'Sessions in der Nähe werden geladen',
    'Pulling in open activities around you.':
        'Offene Aktivitäten in deiner Nähe werden geladen.',
    'Verify your email to unlock discovery':
        'Bestätige deine E-Mail, um Entdecken freizuschalten',
    'Once your email is verified, we will start showing nearby training partners here.':
        'Sobald deine E-Mail bestätigt ist, zeigen wir dir hier Trainingspartner in deiner Nähe.',
    'Add your location to unlock discovery':
        'Füge deinen Standort hinzu, um Entdecken freizuschalten',
    'We use your area to show open sessions nearby, not sessions across the country.':
        'Wir nutzen deinen Bereich, um offene Sessions in deiner Nähe zu zeigen, nicht Sessions am anderen Ende des Landes.',
    'No {type} sessions nearby yet': 'Noch keine {type}-Sessions in der Nähe',
    'No open sessions nearby yet': 'Noch keine offenen Sessions in der Nähe',
    'We checked up to {distance} km. Clear the filter or try again a bit later.':
        'Wir haben bis zu {distance} km geprüft. Entferne den Filter oder versuche es etwas später noch einmal.',
    'We checked up to {distance} km. Try again later when more people are looking for a partner.':
        'Wir haben bis zu {distance} km geprüft. Versuch es später noch einmal, wenn mehr Menschen nach einem Partner suchen.',
    'Showing a wider discovery area': 'Wir zeigen dir einen größeren Bereich',
    'Nearby sessions ready': 'Sessions in der Nähe sind bereit',
    'Opening session': 'Session wird geöffnet',
    'Could not open this session': 'Diese Session konnte nicht geöffnet werden',
    'This session may have changed or is no longer available.':
        'Diese Session wurde möglicherweise geändert oder ist nicht mehr verfügbar.',
    'Pulling together the latest session details.':
        'Die neuesten Session-Details werden geladen.',
    'Go to sessions': 'Zu den Sessions',
    'Nothing was open within {requestedDistance} km, so we widened the search to {usedDistance} km.':
        'Innerhalb von {requestedDistance} km war nichts offen, deshalb haben wir die Suche auf {usedDistance} km erweitert.',
    'Open sessions are sorted by distance so the closest options show up first.':
        'Offene Sessions sind nach Distanz sortiert, damit die nächsten Optionen zuerst erscheinen.',
    'Browse everything before you decide':
        'Sieh dir alles an, bevor du entscheidest',
    'Sorted by': 'Sortiert nach',
    ' with only flexible-time requests showing.':
        ' mit nur flexiblen Anfragen.',
    '. Compare time, activity type, distance, and vibe without burning through the swipe stack.':
        '. Vergleiche Zeit, Aktivität, Distanz und Vibe, ohne gleich den Swipe-Stapel zu verbrauchen.',
    'Partner Posts': 'Partner-Posts',
    'Chats': 'Chats',
    'Messages': 'Nachrichten',
    'History': 'Verlauf',
    'Nearby': 'In der Nähe',
    'Find your next workout partner nearby':
        'Finde deinen nächsten Trainingspartner in der Nähe',
    'Discovery, matches, chats, and real plans in one calm flow.':
        'Entdecken, Matches, Chats und echte Trainingspläne in einem ruhigen Flow.',
    'Chats & history': 'Chats & Verlauf',
    'Your active conversations live here.':
        'Hier bleiben deine aktiven Gespräche an einem Ort.',
    'Open chats': 'Offene Chats',
    'Unread': 'Ungelesen',
    'Search active chats': 'Aktive Chats suchen',
    'Recent chats': 'Aktuelle Chats',
    'Keep active conversations and old session history in one calm place.':
        'Halte aktive Gespräche und alten Session-Verlauf an einem ruhigen Ort zusammen.',
    'Search chats or people': 'Chats oder Menschen suchen',
    '{count} active': '{count} aktiv',
    '{count} past': '{count} vergangen',
    'Loading conversations': 'Gespräche werden geladen',
    'Pulling together your active chats.':
        'Deine aktiven Chats werden zusammengestellt.',
    'Pulling together active chats and session history.':
        'Aktive Chats und Session-Verlauf werden zusammengestellt.',
    'Could not load conversations': 'Gespräche konnten nicht geladen werden',
    'No open chats yet': 'Noch keine offenen Chats',
    'When a match starts talking, it will show up here. Older meetups live under Matches history.':
        'Sobald ein Match schreibt, erscheint es hier. Ältere Treffen findest du im Verlauf unter Matches.',
    'Say hi and keep this session moving.':
        'Sag Hallo und bring diese Session ins Rollen.',
    'Active chats': 'Aktive Chats',
    'Open now': 'Jetzt offen',
    'No active chats yet': 'Noch keine aktiven Chats',
    'Once a session is matched, the conversation will show up here.':
        'Sobald eine Session gematcht ist, erscheint das Gespräch hier.',
    'Past sessions': 'Vergangene Sessions',
    'Past meetups and older session threads stay here.':
        'Vergangene Treffen und ältere Session-Verläufe bleiben hier.',
    'Search past sessions or people':
        'Vergangene Sessions oder Personen suchen',
    'Pulling together your past sessions.':
        'Deine vergangenen Sessions werden zusammengestellt.',
    'Could not load history': 'Verlauf konnte nicht geladen werden',
    'No history yet': 'Noch kein Verlauf',
    'Completed, canceled, and older meetups will collect here.':
        'Abgeschlossene, abgesagte und ältere Treffen sammeln sich hier.',
    'Your past sessions by person': 'Deine vergangenen Sessions nach Person',
    'Keep older meetups grouped by the person you trained with.':
        'Behalte ältere Treffen gebündelt nach der Person, mit der du trainiert hast.',
    'Latest session': 'Neueste Session',
    'For reference': 'Zur Übersicht',
    'No past chats yet': 'Noch keine vergangenen Chats',
    'Finished sessions and their conversation history will settle here.':
        'Abgeschlossene Sessions und ihr Gesprächsverlauf sammeln sich hier.',
    'Post Request': 'Anfrage posten',
    'Post your own request': 'Poste deine eigene Anfrage',
    'Open partner request': 'Offene Partneranfrage',
    'Profile snapshot': 'Profilansicht',
    'Matched session': 'Gematchte Session',
    'Matched with {name}': 'Gematcht mit {name}',
    'With {name}': 'Mit {name}',
    'You: ': 'Du: ',
    'Chat ready with {name}.': 'Chat mit {name} ist bereit.',
    '{count} person is interested. Open this post to review them.':
        '{count} Person ist interessiert. Öffne diesen Post, um sie dir anzusehen.',
    '{count} people are interested. Open this post to review them.':
        '{count} Personen sind interessiert. Öffne diesen Post, um sie dir anzusehen.',
    'Your partner request is live. Open it to review incoming interest or, if you want, explore a wider nearby pool.':
        'Deine Partneranfrage ist live. Öffne sie, um eingehendes Interesse zu prüfen oder, wenn du möchtest, einen breiteren Pool in der Nähe zu erkunden.',
    'Session details are ready for follow-up in chat.':
        'Die Session-Details sind bereit für die weitere Abstimmung im Chat.',
    'Open session details and keep the plan moving.':
        'Öffne die Session-Details und halte den Plan in Bewegung.',
    'How they show up in the app': 'Wie sie in der App wirken',
    'You are viewing their profile from an existing session.':
        'Du siehst ihr Profil aus einer bereits bestehenden Session heraus.',
    'Needs confirmation from both people.':
        'Braucht eine Bestätigung von beiden Personen.',
    'Confirmed {summary}': 'Bestätigt: {summary}',
    'Confirm your last session outcome': 'Bestätige das Ergebnis deiner letzten Session',
    'Tell {name} whether that meetup happened, got canceled, or ended in a no-show.':
        'Teile {name} mit, ob das Treffen stattgefunden hat, abgesagt wurde oder in einem Nichterscheinen endete.',
    'You have {count} past sessions waiting for an outcome confirmation.':
        'Du hast {count} vergangene Sessions, die auf eine Ergebnisbestätigung warten.',
    'Review your last meetup': 'Bewerte dein letztes Treffen',
    'You still owe {name} a quick rating.':
        'Du schuldest {name} noch eine kurze Bewertung.',
    'You have {count} past sessions waiting for a rating.':
        'Du hast {count} vergangene Sessions, die auf eine Bewertung warten.',
    'Session happening soon': 'Session startet bald',
    'Open chat with {name} and use the quick day-of check-ins when you head out.':
        'Öffne den Chat mit {name} und nutze die kurzen Tages-Check-ins, wenn du losgehst.',
    'You have {count} confirmed sessions in their day-of window right now.':
        'Du hast gerade {count} bestätigte Sessions in ihrem Tagesfenster.',
    'Confirmed and ready': 'Bestätigt und bereit',
    '{name} is set. Open chat and send one quick check-in before the meetup.':
        '{name} steht fest. Öffne den Chat und schicke noch einen kurzen Check-in vor dem Treffen.',
    'You have {count} confirmed sessions that are ready for a quick final check-in.':
        'Du hast {count} bestätigte Sessions, die für einen letzten kurzen Check-in bereit sind.',
    'your partner': 'dein Partner',
    'Your partner': 'Dein Partner',
    'Search sessions': 'Sessions suchen',
    'All': 'Alle',
    'Created': 'Erstellt',
    'Joined': 'Beigetreten',
    'Past': 'Vergangen',
    'Past session': 'Vergangene Session',
    'Loading your sessions': 'Deine Sessions werden geladen',
    'Pulling upcoming activities from the backend.':
        'Bevorstehende Aktivitäten werden aus dem Backend geladen.',
    'Could not load matches': 'Matches konnten nicht geladen werden',
    'Today': 'Heute',
    'Tomorrow': 'Morgen',
    '{day} at {time}': '{day} um {time}',
    'Flexible timing • {day}': 'Flexible Zeit • {day}',
    '{time} @ {place}': '{time} @ {place}',
    'No response yet': 'Noch keine Rückmeldung',
    'Not needed yet': 'Noch nicht nötig',
    'Completed': 'Abgeschlossen',
    'Canceled': 'Abgesagt',
    'Needs your response': 'Deine Rückmeldung fehlt',
    'Waiting on partner': 'Warte auf den Partner',
    'This session is still upcoming.': 'Diese Session liegt noch in der Zukunft.',
    'Confirm whether the meetup happened, got canceled, or turned into a no-show.':
        'Bestätige, ob das Treffen stattgefunden hat, abgesagt wurde oder zu einem Nichterscheinen wurde.',
    'You marked this session {outcome}. Waiting for {partnerFirstName} to confirm.':
        'Du hast diese Session als {outcome} markiert. Warte auf die Bestätigung von {partnerFirstName}.',
    'You already submitted your session outcome. Waiting on the other person.':
        'Du hast das Ergebnis der Session bereits eingereicht. Warte auf die andere Person.',
    'Both people confirmed the meetup happened. Your review is already saved.':
        'Beide Personen haben bestätigt, dass das Treffen stattgefunden hat. Deine Bewertung ist bereits gespeichert.',
    'Both people confirmed the meetup happened. You can leave a quick review now.':
        'Beide Personen haben bestätigt, dass das Treffen stattgefunden hat. Du kannst jetzt eine kurze Bewertung hinterlassen.',
    'At least one person reported a no-show for this session.':
        'Mindestens eine Person hat für diese Session ein Nichterscheinen gemeldet.',
    'This session was marked canceled after the scheduled meetup time.':
        'Diese Session wurde nach der geplanten Treffzeit als abgesagt markiert.',
    'Plan changed': 'Plan geändert',
    'Meetup details changed after the latest chat message. Send a quick confirmation so both people stay aligned.':
        'Die Treffdetails wurden nach der letzten Chat-Nachricht geändert. Schicke eine kurze Bestätigung, damit beide auf dem gleichen Stand bleiben.',
    'Running late': 'Verspätet',
    '{partnerName} marked themselves as running late. Check chat for any time-sensitive changes.':
        '{partnerName} hat angegeben, sich zu verspäten. Prüfe den Chat auf zeitkritische Änderungen.',
    'Both arrived': 'Beide angekommen',
    'Both people checked in as arrived. You should be all set for the session.':
        'Beide haben sich als angekommen eingecheckt. Ihr solltet bereit für die Session sein.',
    'Partner arrived': 'Partner angekommen',
    '{partnerName} already checked in as arrived.':
        '{partnerName} hat sich bereits als angekommen eingecheckt.',
    'On the way': 'Unterwegs',
    '{partnerName} checked in and is on the way to the meetup.':
        '{partnerName} hat eingecheckt und ist auf dem Weg zum Treffpunkt.',
    'You are running late': 'Du bist verspätet',
    'You marked yourself as running late. Send a quick update in chat if the ETA changed.':
        'Du hast dich als verspätet markiert. Schicke kurz ein Update im Chat, wenn sich deine Ankunftszeit geändert hat.',
    'You arrived': 'Du bist angekommen',
    'You checked in as arrived. Let {partnerName} know if you are waiting at a specific spot.':
        'Du hast dich als angekommen eingecheckt. Lass {partnerName} wissen, falls du an einem bestimmten Ort wartest.',
    'You are on the way': 'Du bist unterwegs',
    'You checked in as on the way. Chat is the easiest place to share a quick ETA.':
        'Du hast dich als unterwegs eingecheckt. Im Chat kannst du am einfachsten eine kurze Ankunftszeit teilen.',
    '{count} unread': '{count} ungelesen',
    'New messages are waiting on this confirmed session.':
        'Für diese bestätigte Session warten neue Nachrichten.',
    'New messages are waiting while the plan is still being finalized.':
        'Es warten neue Nachrichten, während der Plan noch abgestimmt wird.',
    'Ready to go': 'Bereit',
    'Plan locked': 'Plan steht',
    'Confirmed': 'Bestätigt',
    'Your meetup is confirmed and the conversation looks aligned. This session is in a good place.':
        'Euer Treffen ist bestätigt und das Gespräch wirkt abgestimmt. Diese Session ist an einem guten Punkt.',
    'Your meetup is confirmed. Send one quick message so both people know the plan feels real.':
        'Euer Treffen ist bestätigt. Schicke noch eine kurze Nachricht, damit sich der Plan für beide echt anfühlt.',
    'This conversation stays here as a record of the session and how it came together.':
        'Dieses Gespräch bleibt hier als Verlauf der Session und wie sie zustande gekommen ist.',
    'Location coming soon': 'Standort folgt noch',
    'Your profile': 'Dein Profil',
    'This is the version strangers see before they decide whether sending interest feels right.':
        'Das ist die Version, die Fremde sehen, bevor sie entscheiden, ob sich Interesse richtig anfühlt.',
    'What builds confidence': 'Was Vertrauen aufbaut',
    'People see your rating, completed sessions, and verification state before they decide to meet you.':
        'Menschen sehen deine Bewertung, abgeschlossene Sessions und deinen Bestätigungsstatus, bevor sie entscheiden, dich zu treffen.',
    'How your profile lands': 'Wie dein Profil ankommt',
    'Right now your bio still feels a little empty. A short, warm line about how you like to train makes a real difference.':
        'Deine Bio wirkt im Moment noch etwas leer. Eine kurze, warme Zeile darüber, wie du gern trainierst, macht einen echten Unterschied.',
    'You look ready to meet people nearby':
        'Du wirkst bereit, Menschen in der Nähe kennenzulernen',
    'A few trust signals still help': 'Ein paar Vertrauenssignale helfen noch',
    'Verified email, a visible area, and a real photo already make this feel much safer and more human.':
        'Eine bestätigte E-Mail, ein sichtbarer Bereich und ein echtes Foto machen das bereits viel sicherer und menschlicher.',
    'The biggest lift now would be a confirmed area, a stronger bio, and a fully verified account.':
        'Den größten Unterschied machen jetzt ein bestätigter Bereich, eine stärkere Bio und ein vollständig bestätigtes Konto.',
    'Back to profile': 'Zurück zum Profil',
    'BEGINNER': 'ANFÄNGER',
    'INTERMEDIATE': 'FORTGESCHRITTEN',
    'ADVANCED': 'PROFI',
};

function formatTemplate(
    value: string,
    params?: Record<string, string | number | null | undefined>,
) {
    if (!params) {
        return value;
    }

    return value.replace(/\{(\w+)\}/g, (_match, key: string) => {
        const next = params[key];
        return next === undefined || next === null ? '' : String(next);
    });
}

export function setCurrentLanguage(language: AppLanguage) {
    currentLanguage = language;
}

export function getCurrentLanguage() {
    return currentLanguage;
}

export function getCurrentLocale() {
    return localeByLanguage[currentLanguage];
}

export function translateText(
    key: string,
    params?: Record<string, string | number | null | undefined>,
) {
    const template =
        currentLanguage === 'de' ? de[key] ?? key : key;
    return formatTemplate(template, params);
}

type LanguageContextValue = {
    language: AppLanguage;
    setLanguage: (language: AppLanguage) => Promise<void>;
    toggleLanguage: () => Promise<void>;
    t: typeof translateText;
};

const LanguageContext = createContext<LanguageContextValue | undefined>(
    undefined,
);

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [language, setLanguageState] = useState<AppLanguage>(() => {
        const defaultLanguage = getDefaultLanguage();
        setCurrentLanguage(defaultLanguage);
        return defaultLanguage;
    });

    useEffect(() => {
        void (async () => {
            const stored = await AsyncStorage.getItem(STORAGE_KEY);
            if (stored === 'en' || stored === 'de') {
                setLanguageState(stored);
                setCurrentLanguage(stored);
                return;
            }

            const defaultLanguage = getDefaultLanguage();
            setLanguageState(defaultLanguage);
            setCurrentLanguage(defaultLanguage);
        })();
    }, []);

    const setLanguage = async (nextLanguage: AppLanguage) => {
        setLanguageState(nextLanguage);
        setCurrentLanguage(nextLanguage);
        await AsyncStorage.setItem(STORAGE_KEY, nextLanguage);
    };

    const toggleLanguage = async () => {
        await setLanguage(language === 'en' ? 'de' : 'en');
    };

    const value = useMemo(
        () => ({
            language,
            setLanguage,
            toggleLanguage,
            t: translateText,
        }),
        [language],
    );

    return (
        <LanguageContext.Provider value={value}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useI18n() {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useI18n must be used within LanguageProvider');
    }

    return context;
}
