import { useState } from 'react';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { Button } from '@/components/ui/button';

type Receipt = components['schemas']['FirstGitPreview'];

function validate(
  preview: Receipt,
  row: Receipt,
  activate: boolean,
  expected?: string,
  expectedURL?: string
) {
  const mismatch = () => {
    throw new Error('Production evidence does not match the selected release. Reopen the review.');
  };
  if (
    !preview.operation_id ||
    preview.operation_id !== row.operation_id ||
    row.app !== preview.app ||
    !row.app ||
    row.preview_app !== preview.preview_app ||
    row.repository_url !== preview.repository_url ||
    row.pull_request ||
    row.commit_sha !== preview.commit_sha ||
    row.source_root !== preview.source_root ||
    row.check_path !== preview.check_path ||
    row.base_branch !== preview.base_branch ||
    (expected && row.deployment_id !== expected) ||
    row.deployment_id === preview.deployment_id ||
    (row.status === 'verified') !== !!row.verified
  )
    mismatch();
  const success = (code?: number) => code != null && code >= 200 && code < 300;
  if (activate) {
    const a = row.activation;
    if (!a || row.production || !expected || (expectedURL && a.production_url !== expectedURL))
      return mismatch();
    if (row.status === 'withdrawn' || row.status === 'superseded') return;
    const url = new URL(a.production_url);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      !url.hostname.startsWith(row.app + '.') ||
      url.pathname !== row.check_path ||
      url.search ||
      url.hash ||
      a.visibility !== 'public' ||
      a.traffic_percent !== 100 ||
      !['pending', 'review_required', 'verified'].includes(row.status) ||
      (row.status === 'review_required'
        ? row.visibility !== 'internal' || !a.review_token || !a.review_expires_at
        : row.visibility !== 'public')
    )
      mismatch();
    const proof = a.proof;
    if (
      row.verified &&
      (!proof ||
        proof.status !== 'verified' ||
        !success(proof.http_status) ||
        proof.url !== a.production_url ||
        proof.expected_deployment_id !== expected ||
        proof.observed_deployment_id !== expected ||
        !proof.checked_at)
    )
      mismatch();
  } else {
    const p = row.production;
    if (
      !p ||
      row.activation ||
      row.visibility !== 'internal' ||
      p.preview_deployment_id !== preview.deployment_id ||
      p.scope !== 'default' ||
      p.traffic_percent !== 0 ||
      (row.deployment_id && ['configuration_required', 'review_required'].includes(row.status)) ||
      (!row.deployment_id &&
        !['review_required', 'configuration_required', 'review_stale'].includes(row.status))
    )
      mismatch();
    const proof = row.proof;
    if (
      row.verified &&
      (!proof ||
        !proof.verified ||
        !success(proof.http_status) ||
        !proof.checked_at ||
        proof.root_slug !== row.app ||
        proof.commit_sha !== row.commit_sha ||
        proof.checked_path !== row.check_path ||
        proof.deployment_id !== row.deployment_id)
    )
      mismatch();
  }
}

export function FirstGitProduction({
  preview,
  disabled,
  busy,
  failed,
  run,
}: {
  preview: Receipt;
  disabled: boolean;
  busy: boolean;
  failed: boolean;
  run: (task: (signal: AbortSignal) => Promise<void>) => Promise<void>;
}) {
  const [item, setItem] = useState<Receipt>();
  const recovery = preview.next_actions?.find(
    (a) => a.id === 'resume_activation' || a.id === 'resume_stage'
  );
  const ready = preview.next_actions?.some((a) => a.id === 'review_production');
  if (
    !preview.verified ||
    !preview.proof?.verified ||
    !preview.app ||
    !preview.deployment_id ||
    !preview.repository_url ||
    preview.pull_request ||
    (!recovery && !ready)
  )
    return null;
  const activation = item?.activation;
  const stageVerified = !!item?.production && item.verified;
  function load(activate: boolean, apply = false) {
    void run(async (signal) => {
      if (!preview.operation_id || (recovery && !recovery.deployment_id))
        throw new Error('Reopen the production review.');
      if (
        activate &&
        apply &&
        (!activation?.review_token ||
          !activation.review_expires_at ||
          !(Date.parse(activation.review_expires_at) > Date.now()))
      )
        throw new Error('Approval expired. Refresh the production review.');
      const body = {
        operation_id: preview.operation_id,
        ...(activate ? { activate_production: true } : { stage_production: true }),
      };
      let expected = item?.deployment_id || recovery?.deployment_id;
      let url = activation?.production_url;
      let row: Receipt | undefined;
      if (apply) {
        const result = await unwrap(
          api.POST('/v1/first-git-previews/apply', {
            signal,
            body: { ...body, ...(activate ? { activation_review: activation?.review_token } : {}) },
          })
        );
        if ('operation_id' in result) row = result;
        else if (!activate && 'id' in result && result.id && !expected) expected = result.id;
        else
          throw new Error('Could not confirm the accepted production release. Refresh the review.');
      }
      row ??= await unwrap(api.POST('/v1/first-git-previews/status', { signal, body }));
      for (let i = 0; !signal.aborted; i++) {
        validate(preview, row, activate, expected, url);
        expected ??= row.deployment_id;
        url ??= row.activation?.production_url;
        setItem(row);
        if (i >= 90 || !['pending', 'ready_for_verification'].includes(row.status)) break;
        if (i > 0) await new Promise((resolve) => setTimeout(resolve, 3000));
        if (signal.aborted) break;
        row = await unwrap(api.POST('/v1/first-git-previews/verify', { signal, body }));
      }
    });
  }
  if (!item)
    return (
      <Button
        type="button"
        disabled={disabled || busy}
        onClick={() => load(recovery?.id === 'resume_activation')}
      >
        {recovery ? 'Resume production' : 'Prepare production'}
      </Button>
    );
  const status = activation?.proof?.http_status ?? item.proof?.http_status;
  const review = item.status === 'review_required';
  const blocked = disabled || busy || failed;
  return (
    <section
      aria-label="Production release"
      className="space-y-3 break-all rounded-xl border p-4 text-sm"
    >
      <h3 className="font-medium">
        {activation ? 'Public activation' : 'Production build · 0% traffic'}
      </h3>
      <p>
        {item.app} · {item.base_branch} · <code>{item.commit_sha}</code>
      </p>
      {item.deployment_id && <p>Production deployment {item.deployment_id}</p>}
      <p role="status">
        {item.status === 'withdrawn'
          ? 'Public check failed. Private visibility and 0% traffic restored.'
          : item.status === 'superseded'
            ? 'Routing changed. Check the current serving release.'
            : item.status === 'review_stale'
              ? 'Review the latest commit before staging.'
              : item.status.replaceAll('_', ' ')}
        {status && ' · HTTP ' + status}
      </p>
      {item.missing_keys?.length ? (
        <p>Required production keys · {item.missing_keys.join(', ')}</p>
      ) : null}
      {item.secret_entry && (
        <a
          className="underline"
          href={item.secret_entry.entry_url}
          target="_blank"
          rel="noreferrer"
        >
          Set {item.secret_entry.key} privately
        </a>
      )}
      {activation && <p>GET {activation.production_url}</p>}
      {activation && review && (
        <p>
          Approval makes this app public and routes 100% of production traffic to the deployment
          above.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {!activation &&
          (review ||
            (item.status === 'configuration_required' && !item.secret_entry) ||
            (item.status === 'pending' && item.deployment_status === 'pending')) && (
            <Button type="button" disabled={blocked} onClick={() => load(false, true)}>
              {review
                ? 'Stage at 0% traffic'
                : item.status === 'pending'
                  ? 'Retry interrupted build'
                  : 'Prepare production configuration'}
            </Button>
          )}
        {stageVerified && (
          <Button type="button" disabled={disabled || busy} onClick={() => load(true)}>
            Review public activation
          </Button>
        )}
        {activation && review && (
          <Button type="button" variant="cta" disabled={blocked} onClick={() => load(true, true)}>
            Make public and route 100% traffic
          </Button>
        )}
        {!item.verified && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => load(!!activation)}
          >
            Refresh production review
          </Button>
        )}
      </div>
    </section>
  );
}
