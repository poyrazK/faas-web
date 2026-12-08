import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useCacheDeployPlan } from '@/lib/api/cache-refresh';
import { api, unwrap } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { CachePreflightRoutes } from './cache-preflight-routes';

export function ReleaseCachePreflight({
  slug,
  deployment,
  accountId,
}: {
  slug: string;
  deployment: string;
  accountId: string;
}) {
  const [open, setOpen] = useState(false);
  const { plan } = useCacheDeployPlan(slug, accountId, open);
  const check = useMutation({
    mutationFn: (planVersion?: string) =>
      unwrap(
        api.POST('/v1/apps/{slug}/deployments/{deployment}/cache-preflight', {
          params: {
            path: { slug, deployment },
            ...(planVersion ? { query: { plan_version: planVersion } } : {}),
          },
        })
      ),
    onSettled: () => void plan.refetch(),
  });
  const start = useMutation({
    mutationFn: (planVersion: string) =>
      unwrap(
        api.POST('/v1/apps/{slug}/deployments/{deployment}/cache-preflight/start', {
          params: { path: { slug, deployment } },
          headers: { 'Idempotency-Key': crypto.randomUUID() },
          body: { plan_version: planVersion },
        })
      ),
    retry: false,
    onSuccess: (_result, planVersion) => check.mutate(planVersion),
    onError: () => void plan.refetch(),
  });
  const prepare = useMutation({
    mutationFn: (planVersion: string) =>
      unwrap(
        api.POST('/v1/apps/{slug}/deployments/{deployment}/cache-preflight/prepare', {
          params: { path: { slug, deployment } },
          headers: { 'Idempotency-Key': crypto.randomUUID() },
          body: { plan_version: planVersion },
        })
      ),
    retry: false,
    onSettled: () => void plan.refetch(),
  });
  const pending = start.isPending || check.isPending || prepare.isPending;
  const result = prepare.data ?? check.data;
  const preparedUntil = result?.prepared_until;
  const [expiredPreparation, setExpiredPreparation] = useState<string>();

  useEffect(() => {
    if (!preparedUntil) return;
    const timer = window.setTimeout(
      () => setExpiredPreparation(preparedUntil),
      Math.max(0, Date.parse(preparedUntil) - Date.now())
    );
    return () => window.clearTimeout(timer);
  }, [preparedUntil]);

  function checkAgain() {
    start.reset();
    prepare.reset();
    check.mutate(undefined);
  }

  if (!open && !plan.data?.enabled) return null;

  const stale = result && result.plan_version !== plan.data?.version;
  const waiting = result?.routes.some((route) => route.result === 'waiting');
  const allEligible = result?.routes.every((route) => route.result === 'eligible');
  const prepared = preparedUntil && preparedUntil !== expiredPreparation;
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setOpen(true);
          if (!pending) checkAgain();
        }}
      >
        Check cache before promoting
      </Button>
      {open && (
        <Modal
          open
          title="Check cache before promoting"
          onClose={() => setOpen(false)}
          footer={
            <>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Close
              </Button>
              <Button type="button" disabled={pending || !plan.data?.enabled} onClick={checkAgain}>
                Check again
              </Button>
            </>
          }
        >
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              This check uses a running instance of this release and leaves the live cache
              untouched.
            </p>
            {start.isPending && <p role="status">Starting candidate…</p>}
            {!start.isPending && check.isPending && (
              <p role="status">Checking the saved GET routes…</p>
            )}
            {prepare.isPending && <p role="status">Preparing the saved GET routes…</p>}
            {prepare.isError && <p role="alert">{errorMessage(prepare.error)}</p>}
            {start.isError && <p role="alert">{errorMessage(start.error)}</p>}
            {check.isError && <p role="alert">{errorMessage(check.error)}</p>}
            {!pending && stale && (
              <p role="status">
                {plan.data?.enabled
                  ? 'The saved refresh plan changed. Run the check again.'
                  : 'Save a production refresh plan to check these routes again.'}
              </p>
            )}
            {!pending && result && !stale && (
              <div className="space-y-3" aria-live="polite">
                <p className="break-all text-muted-foreground">{result.host}</p>
                <CachePreflightRoutes routes={result.routes} />
                {prepared && (
                  <p role="status">
                    <span className="font-medium">Cache prepared.</span> Available until{' '}
                    <time dateTime={preparedUntil}>
                      {new Date(preparedUntil).toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </time>{' '}
                    for promotion. Promote soon so gateways have time to apply it.
                  </p>
                )}
                {preparedUntil && !prepared && (
                  <p role="status">Preparation expired. You can prepare the routes again.</p>
                )}
                {prepare.isSuccess && allEligible && !preparedUntil && (
                  <p role="status">
                    The responses did not stay fresh long enough for preparation. The saved refresh
                    plan still runs after promotion.
                  </p>
                )}
                {allEligible && !prepared && (
                  <div className="space-y-2">
                    <p className="text-muted-foreground">
                      Save these responses briefly for when this release takes all production
                      traffic. If they expire, the saved refresh plan runs after promotion.
                    </p>
                    <Button type="button" onClick={() => prepare.mutate(result.plan_version)}>
                      Prepare cache for promotion
                    </Button>
                  </div>
                )}
                {waiting && !prepared && (
                  <div className="space-y-2">
                    <p className="text-muted-foreground">
                      Starting this candidate can use billable compute.
                    </p>
                    <Button type="button" onClick={() => start.mutate(result.plan_version)}>
                      Start candidate and check
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
