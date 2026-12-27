import { Link } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useApp, useDomains } from '@/lib/api/queries';
import type { components } from '@/lib/api/schema';
import { HOST_RULE } from './domain-add-form';
import { DnsRecordList, StatusWord } from './domain-records';
import {
  describeCertificate,
  routingRecords,
  verificationRecord,
  type DomainTone,
} from './domain-words';

type Domain = components['schemas']['CustomDomainResponse'];
type Check = { word: string; tone: DomainTone; detail: string };
type Probe = { state: 'pending' | 'verified' | 'attention' | 'unknown'; detail: string };

export function launchDomains(domains: Domain[], appId: string) {
  return domains
    .filter(
      (domain) => domain.app_id === appId && !domain.environment && HOST_RULE.test(domain.domain)
    )
    .sort(
      (a, b) =>
        Number(Boolean(b.default)) - Number(Boolean(a.default)) || a.domain.localeCompare(b.domain)
    );
}

export function websiteDomainChecks(domain: Domain): {
  ownership: Check;
  routing: Check;
  tls: Check;
} {
  const evidence = domain.readiness;
  const expired = evidence?.ownership === 'expired' || domain.verification_expired;
  const ownership: Check = expired
    ? {
        word: 'Expired',
        tone: 'warning',
        detail: 'Resume setup in Domains to get a new TXT record.',
      }
    : evidence?.ownership === 'verified' || (!evidence && domain.verified)
      ? { word: 'Verified', tone: 'good', detail: 'The domain ownership record was verified.' }
      : {
          word: 'Pending',
          tone: 'warning',
          detail: 'Publish the TXT record shown below in your DNS provider.',
        };
  const routing: Check =
    evidence?.routing === 'ok'
      ? {
          word: 'Points to Gregale',
          tone: 'good',
          detail: 'Gregale observed the expected DNS routing.',
        }
      : evidence?.routing === 'fail' || domain.cert_status === 'dns_drifted'
        ? {
            word: 'Needs a fix',
            tone: 'critical',
            detail: 'Check the DNS record at your provider against the routing records below.',
          }
        : {
            word: 'Not confirmed',
            tone: 'muted',
            detail: 'Gregale has not confirmed DNS routing yet.',
          };
  const certificate = describeCertificate(evidence?.tls ?? domain.cert_status);
  const tls: Check = {
    word: certificate.word,
    tone: certificate.tone,
    detail: certificate.sentence,
  };
  return { ownership, routing, tls };
}

/** An anonymous, origin-pinned browser check. CORS and redirects must never be reported as success. */
export async function checkWebsiteHomepage(
  host: string,
  signal: AbortSignal,
  request: typeof fetch = fetch
): Promise<Probe> {
  if (!HOST_RULE.test(host) || !/[a-z]/i.test(host.split('.').at(-1) ?? ''))
    return { state: 'unknown', detail: 'This is not an exact hostname.' };
  try {
    const url = new URL(`https://${host}/`);
    if (url.hostname !== host.toLowerCase()) {
      return { state: 'unknown', detail: 'This is not an exact hostname.' };
    }
    const result = await request(url.href, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      redirect: 'manual',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal,
    });
    // We only need status. Do not download, retain, or render the page body.
    void result.body?.cancel().catch(() => undefined);
    if (result.type === 'opaqueredirect' || (result.status >= 300 && result.status < 400)) {
      return {
        state: 'unknown',
        detail: 'The homepage redirects. Open it to verify where it lands.',
      };
    }
    if (!result.status || result.redirected || result.url !== url.href) {
      return { state: 'unknown', detail: 'The exact hostname response could not be confirmed.' };
    }
    if (!result.ok) {
      return {
        state: 'attention',
        detail: `The domain answered HTTP ${result.status}. Open the site to check what visitors see.`,
      };
    }
    return {
      state: 'verified',
      detail: `The homepage answered HTTP ${result.status} without credentials or a redirect. Rendering was not checked.`,
    };
  } catch {
    return {
      state: 'unknown',
      detail:
        'Could not read the homepage response. The site may block cross-origin checks. Open it to verify manually.',
    };
  }
}

export function WebsiteLaunchChecklist({ slug, accountId }: { slug: string; accountId: string }) {
  const app = useApp(slug, undefined, accountId);
  const domains = useDomains();
  const items = app.data?.id ? launchDomains(domains.data ?? [], app.data.id) : [];
  const id = useId();
  const [picked, setPicked] = useState('');
  const domain = items.find((item) => item.domain === picked) ?? items[0];

  return (
    <section aria-labelledby={id} className="surface min-w-0 rounded-[1.25rem] bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="bento-label">
            Website launch checklist
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Check the address your visitors use, separately from your deployment status.
          </p>
        </div>
        <Link
          to="/dashboard/domains"
          search={items.length ? { q: domain?.domain } : { add: true }}
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {items.length ? 'Manage domains' : 'Add a domain'}
        </Link>
      </div>
      {app.isPending || domains.isPending ? (
        <p className="mt-4 text-sm text-muted-foreground" role="status">
          Loading domain checks…
        </p>
      ) : app.error || domains.error || !app.data?.id ? (
        <p className="mt-4 text-sm text-muted-foreground" role="status">
          Could not load domain checks. Check the Domains page for current status.
        </p>
      ) : !domain ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No custom production hostname is connected. If you use a wildcard, add or check the exact
          address visitors open.
        </p>
      ) : (
        <>
          {items.length > 1 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <label htmlFor={`${id}-domain`} className="text-sm">
                Hostname
              </label>
              <select
                id={`${id}-domain`}
                value={domain.domain}
                onChange={(event) => setPicked(event.target.value)}
                className="min-w-0 max-w-full rounded-md border bg-background px-2 py-1 text-sm"
              >
                {items.map((item) => (
                  <option key={item.domain} value={item.domain}>
                    {item.domain}
                  </option>
                ))}
              </select>
            </div>
          )}
          <WebsiteDomainEvidence
            key={`${accountId}:${app.data.id}:${domain.domain}`}
            domain={domain}
            peer={items.find(
              (item) =>
                item.domain ===
                (domain.domain.startsWith('www.') ? domain.domain.slice(4) : `www.${domain.domain}`)
            )}
          />
        </>
      )}
    </section>
  );
}

function WebsiteDomainEvidence({ domain, peer }: { domain: Domain; peer?: Domain }) {
  const checks = websiteDomainChecks(domain);
  const [probe, setProbe] = useState<Probe>();
  const active = useRef<AbortController | null>(null);
  const ready =
    checks.ownership.tone === 'good' &&
    checks.routing.tone === 'good' &&
    checks.tls.tone === 'good';
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    []
  );
  async function check() {
    if (!ready || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const timeout = setTimeout(() => controller.abort(), 8000);
    setProbe({ state: 'pending', detail: 'Requesting the homepage without credentials…' });
    try {
      const result = await checkWebsiteHomepage(domain.domain, controller.signal);
      if (active.current === controller) setProbe(result);
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) active.current = null;
    }
  }

  const ownershipRecord = verificationRecord(domain);
  const routing = routingRecords(domain);
  const routingFix = domain.checks?.find(
    (c) => c.name === 'points_to_gregale' && c.status === 'fail'
  )?.remediation;
  const mentionsWWW = peer || domain.domain.startsWith('www.');
  return (
    <div className="mt-4">
      <p className="break-all font-mono text-sm">{domain.domain}</p>
      <ul className="mt-2 divide-y divide-border/60">
        <ChecklistRow label="Domain ownership" data={checks.ownership}>
          {checks.ownership.tone !== 'good' &&
            domain.readiness?.ownership !== 'expired' &&
            !domain.verification_expired &&
            ownershipRecord && (
              <DnsRecordList label="Ownership record" records={[ownershipRecord]} />
            )}
        </ChecklistRow>
        <ChecklistRow label="DNS routing" data={checks.routing}>
          {checks.routing.tone !== 'good' && routingFix && (
            <p className="break-all text-xs">{routingFix}</p>
          )}
          {checks.routing.tone !== 'good' && routing.main.length > 0 && (
            <DnsRecordList label="Routing records" records={routing.main} />
          )}
          {checks.routing.tone !== 'good' && routing.alternatives.length > 0 && (
            <DnsRecordList label="Alternative routing records" records={routing.alternatives} />
          )}
        </ChecklistRow>
        <ChecklistRow label="HTTPS certificate" data={checks.tls} />
        <ChecklistRow
          label="Preferred hostname redirect"
          data={{
            word: 'Not checked',
            tone: 'muted',
            detail: mentionsWWW
              ? 'Open both addresses and confirm visitors land on the preferred hostname.'
              : 'If you use both the bare domain and www, open the alternate address and confirm it redirects here.',
          }}
        >
          {peer && (
            <a
              href={`https://${peer.domain}/`}
              target="_blank"
              rel="noreferrer"
              className="break-all text-sm text-primary hover:underline"
            >
              Open {peer.domain}
            </a>
          )}
        </ChecklistRow>
        <ChecklistRow
          label="Homepage response"
          data={
            ready && probe
              ? {
                  word:
                    probe.state === 'verified'
                      ? 'Responding'
                      : probe.state === 'attention'
                        ? 'Needs attention'
                        : probe.state === 'pending'
                          ? 'Checking'
                          : 'Not confirmed',
                  tone:
                    probe.state === 'verified'
                      ? 'good'
                      : probe.state === 'attention'
                        ? 'warning'
                        : 'muted',
                  detail: probe.detail,
                }
              : {
                  word: 'Not checked',
                  tone: 'muted',
                  detail: ready
                    ? 'Check what the homepage returns without credentials.'
                    : 'Confirm ownership, routing, and HTTPS first.',
                }
          }
        >
          <div className="flex flex-wrap items-center gap-3" aria-live="polite">
            <Button
              variant="outline"
              size="xs"
              disabled={!ready || probe?.state === 'pending'}
              onClick={() => void check()}
            >
              Check homepage
            </Button>
            {ready && (
              <a
                href={`https://${domain.domain}/`}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-primary hover:underline"
              >
                Open site
              </a>
            )}
          </div>
        </ChecklistRow>
      </ul>
    </div>
  );
}

function ChecklistRow({
  label,
  data,
  children,
}: {
  label: string;
  data: Check;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex min-w-0 flex-col gap-1.5 py-2.5">
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
        <span className="text-sm font-medium">{label}</span>
        <StatusWord word={data.word} tone={data.tone} />
      </div>
      <p className="text-sm text-muted-foreground">{data.detail}</p>
      {children}
    </li>
  );
}
