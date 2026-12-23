import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Mail } from 'iconoir-react';
import { Button } from '@/components/ui/button';
import { api, unwrap } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth';
import { track } from '@/lib/telemetry';

/** The API mails at most one link a minute, and answers "sent" either way. */
const RESEND_WAIT_S = 60;
const CHECK_EVERY_MS = 15_000;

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
    if (justVerified) track('email_verified', {});
  }, [justVerified]);

  if (account && unverified) return <Unverified email={account.email} />;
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

function Unverified({ email }: { email?: string }) {
  const queryClient = useQueryClient();
  const [wait, setWait] = useState(0);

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
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const resend = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/auth/verify-email/resend')),
    onSuccess: ({ status }) => {
      if (status === 'already_verified') {
        void queryClient.invalidateQueries({ queryKey: ['account'], exact: true });
        return;
      }
      track('email_verification_resent', {});
      setWait(RESEND_WAIT_S);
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
          {resend.isSuccess && 'New link requested. If it does not arrive in a minute, check spam.'}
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
        disabled={wait > 0}
        onClick={() => resend.mutate()}
      >
        {wait > 0 ? `Send again in ${wait}s` : 'Send a new link'}
      </Button>
    </section>
  );
}
