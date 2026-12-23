/**
 * When the API was last asked to mail a verification link, for this tab.
 *
 * It sends at most one a minute and five an hour per account, and answers
 * "sent" even when it holds one back. Sign-up, and password sign-in to an
 * unverified account, use the same allowance as the resend button, so all
 * three are recorded here and the button waits for a send that will go out.
 */
export const MAIL_GAP_MS = 60_000;
export const MAIL_WINDOW_MS = 60 * MAIL_GAP_MS;
export const MAILS_PER_WINDOW = 5;

const key = (email: string) => `gregale.verify-email.sends.${email.trim().toLowerCase()}`;

export function verificationMails(email: string): number[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(key(email)) ?? '[]');
    if (!Array.isArray(saved)) return [];
    const now = Date.now();
    return saved.filter((at): at is number => typeof at === 'number' && now - at < MAIL_WINDOW_MS);
  } catch {
    return [];
  }
}

export function noteVerificationMail(email: string) {
  try {
    sessionStorage.setItem(key(email), JSON.stringify([...verificationMails(email), Date.now()]));
  } catch {
    /* Without storage the notice still counts its own sends while it is open. */
  }
}
