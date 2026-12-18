import { useEffect, useRef, useState } from 'react';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { errorMessage } from '@/lib/api/errors';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FirstGitProduction } from './first-git-production';

type Preview = components['schemas']['FirstGitPreview'];

function validateReceipt(next: Preview, previous?: Preview) {
  if (
    !next.operation_id ||
    !next.commit_sha ||
    next.visibility !== 'internal' ||
    (previous &&
      (previous.operation_id !== next.operation_id ||
        previous.preview_app !== next.preview_app ||
        previous.commit_sha !== next.commit_sha ||
        (previous.deployment_id && previous.deployment_id !== next.deployment_id)))
  ) {
    throw new Error('This response does not match the private preview you selected.');
  }
  if (next.status !== 'verified' && !next.verified) return;
  const { verification: check, proof } = next;
  const success = (code: number) => code >= 200 && code < 300;
  if (
    !next.verified ||
    next.status !== 'verified' ||
    !next.deployment_id ||
    (!proof && !check) ||
    (check && (!success(check.http_status) || check.deployment_id !== next.deployment_id)) ||
    (proof &&
      (!proof.verified ||
        !success(proof.http_status) ||
        proof.commit_sha !== next.commit_sha ||
        proof.root_slug !== next.preview_app ||
        proof.deployment_id !== next.deployment_id ||
        proof.checked_path !== next.check_path ||
        (check && proof.http_status !== check.http_status)))
  ) {
    throw new Error('Could not confirm that the response came from the selected deployment.');
  }
}

const pending = (item: Preview) =>
  item.status === 'pending' || item.status === 'ready_for_verification';

export function FirstGitPreview({
  repository,
  disabled,
  onBack,
}: {
  repository: string;
  disabled: boolean;
  onBack: () => void;
}) {
  const [url, setURL] = useState(repository ? 'https://github.com/' + repository : '');
  const [root, setRoot] = useState('');
  const [path, setPath] = useState('');
  const [recent, setRecent] = useState<Preview[]>();
  const [item, setItem] = useState<Preview>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function run(task: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setError('');
    setBusy(true);
    try {
      await task(controller.signal);
    } catch (e) {
      if (!controller.signal.aborted) setError(errorMessage(e));
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  async function plan(signal: AbortSignal) {
    const source = url.trim();
    if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(?:\/pull\/[1-9]\d*)?\/?$/i.test(source))
      throw new Error('Enter a GitHub repository or pull request URL.');
    const selector = source.includes('/pull/')
      ? { pull_request: source }
      : { repository_url: source };
    const review = await unwrap(
      api.POST('/v1/first-git-previews/plan', {
        signal,
        body: {
          ...selector,
          source_root: root.trim() || undefined,
          check_path: path.trim() || undefined,
        },
      })
    );
    validateReceipt(review);
    setItem(review);
  }

  async function resume(signal: AbortSignal, selected: Preview, apply = false) {
    if (!selected.operation_id) throw new Error('This preview cannot be resumed.');
    const body = { operation_id: selected.operation_id };
    if (apply) {
      const accepted = await unwrap(api.POST('/v1/first-git-previews/apply', { signal, body }));
      if ('operation_id' in accepted && accepted.status === 'configuration_required') {
        validateReceipt(accepted, selected);
        setItem(accepted);
        return;
      }
    }
    let current = await unwrap(api.POST('/v1/first-git-previews/status', { signal, body }));
    validateReceipt(current, selected);
    setItem(current);
    for (let i = 0; i < 90 && pending(current) && !signal.aborted; i++) {
      if (i > 0) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        if (signal.aborted) return;
      }
      const next = await unwrap(api.POST('/v1/first-git-previews/verify', { signal, body }));
      validateReceipt(next, current);
      setItem(next);
      current = next;
    }
  }

  const retry = item?.deployment_status === 'pending' && item.status === 'pending';
  const canApply =
    item &&
    (retry ||
      (!item.deployment_id && ['configuration_required', 'review_required'].includes(item.status)));
  const status = item?.verification?.http_status ?? item?.proof?.http_status;

  return (
    <section
      aria-label="Private FastAPI preview"
      className="surface space-y-5 rounded-2xl bg-card p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium">Private FastAPI preview</h2>
        <Button type="button" variant="ghost" onClick={onBack}>
          Back to GitHub
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Personal workspace · Previews stay private. Public activation requires separate approval.
      </p>
      {!item ? (
        <>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void run(plan);
            }}
          >
            <label className="block text-sm">
              GitHub repository or pull request URL
              <Input
                type="url"
                required
                placeholder="https://github.com/acme/api"
                value={url}
                disabled={busy}
                onChange={(e) => setURL(e.target.value)}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm">
                FastAPI directory
                <Input
                  placeholder="Repository root"
                  value={root}
                  disabled={busy}
                  onChange={(e) => setRoot(e.target.value)}
                />
              </label>
              <label className="text-sm">
                GET path
                <Input
                  placeholder="Detect automatically"
                  value={path}
                  disabled={busy}
                  onChange={(e) => setPath(e.target.value)}
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="cta" disabled={busy}>
                Review commit
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run(async (signal) => {
                    const list = await unwrap(api.GET('/v1/first-git-previews', { signal }));
                    setRecent(list.items);
                  })
                }
              >
                Resume a preview
              </Button>
            </div>
          </form>
          {recent && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium">
                {recent.length ? 'Choose a saved review' : 'No recent previews in this workspace'}
              </h3>
              {recent.map((row) => (
                <button
                  key={row.operation_id}
                  type="button"
                  disabled={busy}
                  className="block w-full rounded-lg border p-3 text-left text-sm break-all hover:bg-muted"
                  onClick={() => void run((signal) => resume(signal, row))}
                >
                  {row.pull_request || row.repository_url} · {row.commit_sha.slice(0, 12)}
                  <span className="block text-muted-foreground">
                    {row.preview_app} · {row.source_root || '/'} · GET {row.check_path} ·{' '}
                    {row.deployment_id || 'Awaiting review'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="space-y-1 break-all rounded-xl border p-4 text-sm">
            <h3 className="font-medium">{item.pull_request || item.repository_url}</h3>
            <code className="block">{item.commit_sha}</code>
            <p>
              {item.framework} · {item.source_root || '/'} · GET {item.check_path}
            </p>
            {item.start_command && <code>{item.start_command}</code>}
            {item.quota && (
              <p>
                Available slots · {item.quota.app_slots_available} app ·{' '}
                {item.quota.developer_slots_available} preview
              </p>
            )}
            {item.deployment_id && <p>Deployment {item.deployment_id}</p>}
            <p role="status" className="font-medium">
              {item.verified
                ? 'Verified'
                : item.deployment_status && pending(item)
                  ? item.deployment_status
                  : item.status.replaceAll('_', ' ')}
              {status && ' · HTTP ' + status}
            </p>
            {item.head_status === 'changed' && (
              <p>GitHub has a newer commit. This result belongs to the commit above.</p>
            )}
            {item.status === 'quota_blocked' && (
              <p>Free up a workspace slot, then refresh this review.</p>
            )}
            {item.missing_keys?.length ? (
              <p>Required preview keys · {item.missing_keys.join(', ')}</p>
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
            {item.review_url && (
              <a className="block underline" href={item.review_url}>
                Open private deployment
              </a>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {item.verified && (
              <FirstGitProduction
                preview={item}
                disabled={disabled}
                busy={busy}
                failed={!!error}
                run={run}
              />
            )}
            {canApply && !error && (
              <Button
                type="button"
                variant="cta"
                disabled={busy || disabled}
                onClick={() => void run((signal) => resume(signal, item, true))}
              >
                {retry
                  ? 'Resume this build'
                  : item.status === 'configuration_required'
                    ? 'Prepare private configuration'
                    : 'Deploy privately'}
              </Button>
            )}
            {!item.verified && (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void run((signal) => resume(signal, item))}
              >
                Refresh review
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setItem(undefined);
                setRecent(undefined);
                setError('');
              }}
            >
              Choose another source
            </Button>
          </div>
        </>
      )}
      {busy && (
        <p role="status" className="text-sm text-muted-foreground">
          {item ? 'Checking the selected deployment…' : 'Loading private reviews…'}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
