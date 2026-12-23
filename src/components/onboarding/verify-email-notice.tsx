import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Mail } from 'iconoir-react';
import { Button } from '@/components/ui/button';
import { api, unwrap } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth';
import { track } from '@/lib/telemetry';

/**
 * The API mails at most one link a minute and five an hour, and answers "sent"
 * either way. Sign-up may have used one of the five, so this offers four.
 */
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const RESENDS_AN_HOUR = 4;
const VERIFIED_SHOWN_MS = 10_000;
const CHECK_EVERY_MS = 15_000;

/** When this tab asked for links in the last hour, so a reload keeps count. */
function readSends(accountId: string): number[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(sendsKey(accountId)) ?? '[]');
    if (!Array.isArray(saved)) return [];
    const now = Date.now();
    return saved.filter((at): at is number => typeof at === 'number' && now - at < HOUR_MS);
  } catch {
    return [];
  }
}
function writeSends(accountId: string, sends: number[]) {
  try {
    sessionStorage.setItem(sendsKey(accountId), JSON.stringify(sends));
  } catch {
    /* The count still holds while the notice is on screen. */
  }
}
const sendsKey = (accountId: string) => `gregale.verify-email.sends.${accountId}`;

/**
 * The API refuses every deploy from an account with an unverified address.
 * Say so before someone fills in a form, offer a new link, and notice the
 * verification (it happens in another tab) without a reload that would lose
 * their choices.
 */
export function VerifyEmailNotice() {
  const { account } = useAuth();
  const unverified = account?.email_verified === false;
  const [askedFor, setAskedFor] = useState<string | null>(null);
  if (account && unverified && askedFor !== account.id) setAskedFor(account.id);
  const justVerified = Boolean(account) && !unverified && askedFor === account?.id;

  useEffect(() => {
    if (!justVerified) return;
    track('email_verified', {});
    // The console keeps this mounted across pages: say it once, then leave.
    const timer = setTimeout(() => setAskedFor(null), VERIFIED_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [justVerified]);

  if (account && unverified)
    return <Unverified key={account.id} accountId={account.id} email={account.email} />;
  if (!justVerified) return null;
  return (
    <p
      role="status"
      className="rounded-lg border border-brand/30 bg-brand/5 px-4 py-3 text-sm text-foreground"
    >
      Email verified. You can deploy now.
    </p>
  );
}

function Unverified({ accountId, email }: { accountId: string; email?: string }) {
  const queryClient = useQueryClient();
  const [sends, setSends] = useState(() => readSends(accountId));
  const [now, setNow] = useState(() => Date.now());
  const recent = sends.filter((at) => now - at < HOUR_MS);
  const wait = recent.length
    ? Math.max(0, Math.ceil((recent[recent.length - 1] + MINUTE_MS - now) / 1000))
    : 0;
  const capped = recent.length >= RESENDS_AN_HOUR;
  const waiting = wait > 0 || capped;

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'visible')
        void queryClient.invalidateQueries({ queryKey: ['account'], exact: true });
    };
    const timer = setInterval(check, CHECK_EVERY_MS);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [queryClient]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const resend = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/auth/verify-email/resend')),
    onSuccess: ({ status }) => {
      if (status === 'already_verified') {
        void queryClient.invalidateQueries({ queryKey: ['account'], exact: true });
        return;
      }
      track('email_verification_resent', {});
      const at = Date.now();
      const next = [...readSends(accountId), at];
      writeSends(accountId, next);
      setSends((held) => (next.length > held.length ? next : [...held, at]));
      setNow(at);
    },
  });

  return (
    <section
      aria-label="Verify your email"
      className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border px-4 py-3 text-sm"
      style={{
        borderColor: 'color-mix(in oklab, var(--status-warning) 40%, transparent)',
        background: 'color-mix(in oklab, var(--status-warning) 8%, transparent)',
      }}
    >
      <Mail aria-hidden className="h-4 w-4 shrink-0" style={{ color: 'var(--status-warning)' }} />
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-medium text-foreground">Verify your email to deploy</p>
        <p className="mt-0.5 leading-relaxed text-muted-foreground">
          Open the link we sent to{' '}
          <span className="break-all text-foreground">{email ?? 'your address'}</span> in this
          browser and click <strong>Verify email</strong>. This page updates by itself.
        </p>
        <p role="status" className="leading-relaxed text-muted-foreground">
          {capped
            ? 'That is as many links as we can send for now. Use the latest one and check spam, or try again in an hour.'
            : resend.data?.status === 'sent' &&
              'New link requested. If it does not arrive in a minute, check spam.'}
        </p>
        {resend.isError && (
          <p role="alert" className="leading-relaxed text-destructive">
            {errorMessage(resend.error)}
          </p>
        )}
      </div>
      <Button
        size="sm"
        variant="outline"
        busy={resend.isPending}
        disabled={waiting}
        onClick={() => resend.mutate()}
      >
        {capped ? 'Try again later' : wait > 0 ? `Send again in ${wait}s` : 'Send a new link'}
      </Button>
    </section>
  );
}
