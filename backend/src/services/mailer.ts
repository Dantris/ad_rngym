import 'dotenv/config';
import { Resend } from 'resend';

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM || 'FitPartner <no-reply@example.com>';
const NODE_ENV = process.env.NODE_ENV || 'development';

let resend: Resend | null = null;
if (RESEND_API_KEY) {
    resend = new Resend(RESEND_API_KEY);
}

export type EmailDeliveryResult =
    | { sent: true; id: string | null }
    | { sent: false; error: string };

/**
 * Internal: send email via Resend when configured, otherwise log in dev.
 */
async function sendEmailInternal(
    to: string,
    subject: string,
    html: string,
): Promise<EmailDeliveryResult> {
    if (NODE_ENV !== 'production') {
        // eslint-disable-next-line no-console
        console.log(`[MAIL:DEV] To: ${to}\nSubject: ${subject}\n${html}`);
    }

    if (!resend) {
        const error = 'Email delivery is not configured (RESEND_API_KEY missing).';
        console.error(`[MAIL] ${error}`);
        return { sent: false, error };
    }

    try {
        const result = await resend.emails.send({
            from: EMAIL_FROM,
            to,
            subject,
            html,
        });

        if (result.error) {
            const error =
                result.error.message || 'Email provider rejected the message.';
            console.error('[MAIL] provider rejected message', result.error);
            return { sent: false, error };
        }

        console.log(`[MAIL] accepted id=${result.data?.id ?? 'unknown'} to=${to}`);
        return { sent: true, id: result.data?.id ?? null };
    } catch (err) {
        console.error('[MAIL] send failed', err);
        return {
            sent: false,
            error: err instanceof Error ? err.message : 'Email delivery failed.',
        };
    }
}

/** Simple generic email helper (used by /notifications/email/test, etc.) */
export async function sendSimpleEmail(to: string, subject: string, message: string) {
    // super minimal HTML wrapper; Resend likes HTML, but this is fine
    const html = `<p>${escapeHtml(message)}</p>`;
    return sendEmailInternal(to, subject, html);
}

/** Verification email */
export async function sendVerificationEmail(
    to: string,
    verifyUrl: string,
    verificationCode: string,
) {
    const subject = 'Verify your FitPartner account';
    const html = `
    <p>Welcome to FitPartner!</p>
    <p>Please verify your email by clicking the link below:</p>
    <p><a href="${verifyUrl}">Verify my email</a></p>
    <p>If the link does not open the app cleanly on your phone, copy this code into the verification box inside FitPartner:</p>
    <p><strong>${escapeHtml(verificationCode)}</strong></p>
    <p>If you did not sign up, you can ignore this email.</p>
  `;
    return sendEmailInternal(to, subject, html);
}

export async function sendPasswordResetEmail(
    to: string,
    resetUrl: string,
    resetCode: string,
) {
    const subject = 'Reset your FitPartner password';
    const html = `
    <p>We received a request to reset your FitPartner password.</p>
    <p>You can reset it using the link below:</p>
    <p><a href="${resetUrl}">Reset my password</a></p>
    <p>If the link does not open the app cleanly on your phone, paste this code into the reset password screen inside FitPartner:</p>
    <p><strong>${escapeHtml(resetCode)}</strong></p>
    <p>If you did not request this, you can ignore this email.</p>
  `;
    return sendEmailInternal(to, subject, html);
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

    return sendEmailInternal(ownerEmail, subject, html);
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

    return sendEmailInternal(joinerEmail, subject, html);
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
