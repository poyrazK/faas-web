import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { errorMessage } from '@/lib/api/errors';
import { useCreateEdgeRule } from '@/lib/api/queries';
import type { components } from '@/lib/api/schema';
import { activeOrgHeader } from '@/lib/workspace';

export type CacheAdvice = components['schemas']['RouteAdviceSuggestion'];

export function CacheAdviceDialog({
  slug,
  suggestion,
  onClose,
}: {
  slug: string;
  suggestion: CacheAdvice;
  onClose: () => void;
}) {
  const create = useCreateEdgeRule();
  const [org] = useState(activeOrgHeader);
  const [saving, setSaving] = useState(false);
  const [writes, setWrites] = useState(() =>
    suggestion.rules.map((rule) => ({
      rule,
      idempotencyKey: crypto.randomUUID(),
      saved: false,
      error: '',
    }))
  );
  const saved = writes.every((write) => write.saved);
  const failed = writes.some((write) => write.error);
  const evidence = suggestion.evidence;
  const changes = evidence.content_changes ?? 0;
  const compared = (evidence.content_repeats ?? 0) + changes;
  const firstAction = suggestion.rules[0]?.action;
  const freshFor =
    firstAction && 'max_age_seconds' in firstAction ? firstAction.max_age_seconds : 0;
  const close = () => {
    if (!saving) onClose();
  };

  async function save() {
    setSaving(true);
    try {
      for (const [index, write] of writes.entries()) {
        if (write.saved) continue;
        let error = '';
        try {
          if (activeOrgHeader() !== org)
            throw new Error('The active workspace changed. Reopen this review.');
          await create.mutateAsync({
            ...write.rule,
            slug,
            enabled: false,
            idempotencyKey: write.idempotencyKey,
          });
        } catch (failure) {
          error = errorMessage(failure);
        }
        setWrites((current) =>
          current.map((item, i) => (i === index ? { ...item, saved: !error, error } : item))
        );
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={close}
      title="Review cache rule"
      description={`${suggestion.method} ${suggestion.route}`}
      footer={
        <>
          <Button variant="outline" disabled={saving} onClick={close}>
            {saved ? 'Done' : 'Close'}
          </Button>
          {!saved && (
            <Button disabled={saving} onClick={() => void save()}>
              {saving ? 'Saving…' : failed ? 'Retry failed drafts' : 'Save disabled drafts'}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2">
          <dt className="text-muted-foreground">Draft freshness window</dt>
          <dd>{freshFor} s</dd>
          <dt className="text-muted-foreground">Responses that changed</dt>
          <dd>
            {compared
              ? `${changes.toLocaleString()} of ${compared.toLocaleString()} compared`
              : 'Insufficient samples'}
          </dd>
          {Boolean(evidence.safe_max_age_seconds) && (
            <>
              <dt className="text-muted-foreground">Freshness estimate from repeat requests</dt>
              <dd>{evidence.safe_max_age_seconds} s</dd>
            </>
          )}
          <dt className="text-muted-foreground">Requests observed as anonymous</dt>
          <dd>
            {evidence.anonymous_requests.toLocaleString()} of {evidence.requests.toLocaleString()}
          </dd>
        </dl>
        <p className="text-muted-foreground">
          Confirm the response is public and shared across callers. Requests with cookies,
          Authorization, or API keys bypass this cache.
        </p>
        <div>
          <p className="mb-2 font-medium">Hostnames</p>
          <ul className="space-y-2" aria-live="polite">
            {writes.map(({ rule, saved, error }) => (
              <li key={rule.match_host} className="break-all">
                <span className="font-mono text-xs">{rule.match_host}</span>
                {saved && <span className="ml-2 text-xs text-muted-foreground">Draft saved</span>}
                {error && (
                  <p className="mt-1 text-xs" role="alert">
                    {error}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
        {saved && (
          <p role="status">Your drafts are ready to enable in this app’s Edge rules tab.</p>
        )}
      </div>
    </Modal>
  );
}
