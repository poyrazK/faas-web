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

/** Records a send, unless the API's limits held it back: those use nothing up. */
export function noteVerificationMail(email: string) {
  const sent = verificationMails(email);
  const now = Date.now();
  if (sent.length >= MAILS_PER_WINDOW || now - (sent.at(-1) ?? -Infinity) < MAIL_GAP_MS) return;
  try {
    sessionStorage.setItem(key(email), JSON.stringify([...sent, now]));
  } catch {
    /* Without storage the notice still counts its own sends while it is open. */
  }
}
