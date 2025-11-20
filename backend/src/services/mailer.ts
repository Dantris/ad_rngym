import 'dotenv/config';
import { Resend } from 'resend';

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM || 'FitPartner <no-reply@example.com>';
const NODE_ENV = process.env.NODE_ENV || 'development';

let resend: Resend | null = null;
if (RESEND_API_KEY) {
    resend = new Resend(RESEND_API_KEY);
}

/**
 * Internal: send email via Resend when configured, otherwise log in dev.
 */
async function sendEmailInternal(to: string, subject: string, html: string) {
    if (NODE_ENV !== 'production') {
        // eslint-disable-next-line no-console
        console.log(`[MAIL:DEV] To: ${to}\nSubject: ${subject}\n${html}`);
    }

    if (!resend) {
        if (NODE_ENV === 'production') {
            console.error('[MAIL] RESEND_API_KEY missing, email not sent.');
        }
        return;
    }

    try {
        await resend.emails.send({
            from: EMAIL_FROM,
            to,
            subject,
            html,
        });
    } catch (err) {
        console.error('[MAIL] send failed', err);
    }
}

/** Simple generic email helper (used by /notifications/email/test, etc.) */
export async function sendSimpleEmail(to: string, subject: string, message: string) {
    // super minimal HTML wrapper; Resend likes HTML, but this is fine
    const html = `<p>${escapeHtml(message)}</p>`;
    await sendEmailInternal(to, subject, html);
}

/** Verification email */
export async function sendVerificationEmail(to: string, verifyUrl: string) {
    const subject = 'Verify your FitPartner account';
    const html = `
    <p>Welcome to FitPartner!</p>
    <p>Please verify your email by clicking the link below:</p>
    <p><a href="${verifyUrl}">Verify my email</a></p>
    <p>If you did not sign up, you can ignore this email.</p>
  `;
    await sendEmailInternal(to, subject, html);
}

/** Activity accepted: notify the activity owner */
export async function sendActivityAcceptedEmail(opts: {
    ownerEmail: string;
    ownerName?: string;
    joinerName?: string;
    activityTitle: string;
    startsAt: Date;
}) {
    const { ownerEmail, ownerName, joinerName, activityTitle, startsAt } = opts;

    const subject = `Someone joined your activity: ${activityTitle}`;
    const html = `
    <p>Hi ${escapeHtml(ownerName || 'there')},</p>
    <p>${escapeHtml(joinerName || 'A FitPartner member')} has accepted your activity:</p>
    <p><strong>${escapeHtml(activityTitle)}</strong></p>
    <p>Start time: ${startsAt.toISOString()}</p>
    <p>You can coordinate details directly in the app.</p>
  `;

    await sendEmailInternal(ownerEmail, subject, html);
}

/** Activity canceled: notify the joiner (if any) */
export async function sendActivityCanceledEmail(opts: {
    joinerEmail: string;
    joinerName?: string;
    activityTitle: string;
}) {
    const { joinerEmail, joinerName, activityTitle } = opts;

    const subject = `Activity canceled: ${activityTitle}`;
    const html = `
    <p>Hi ${escapeHtml(joinerName || 'there')},</p>
    <p>The activity <strong>${escapeHtml(activityTitle)}</strong> has been canceled by its creator.</p>
    <p>Check the app to find another match.</p>
  `;

    await sendEmailInternal(joinerEmail, subject, html);
}

/* -------- helpers -------- */

function escapeHtml(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
