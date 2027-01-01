import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/dashboard/primitives';
import {
  useAccountActivity,
  useProductEvents,
  type AccountActivityEvent,
  type AccountActivityWindow,
  type Scope,
} from '@/lib/api/product-analytics';
import { eventNamePattern } from './product-report-controls';

const clock = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'UTC',
});

export function AccountActivityTimeline({
  scope,
  customer,
  label,
  window,
  onBack,
}: {
  scope: Scope;
  customer: string;
  label: ReactNode;
  window: AccountActivityWindow;
  onBack: () => void;
}) {
  const [filter, setFilter] = useState('');
  const [event, setEvent] = useState('');
  const back = useRef<HTMLButtonElement>(null);
  const eventsId = useId();
  const catalog = useProductEvents(scope);
  const query = useAccountActivity(scope, customer, window, event || undefined);
  const page = query.data?.pages[0];
  const events = query.data?.pages.flatMap((current) => current.events) ?? [];
  const from = page?.from ?? window.from;
  const until = page?.until ?? window.until;
  const shorter =
    Date.parse(from) > Date.parse(window.from) || Date.parse(until) < Date.parse(window.until);

  useEffect(() => back.current?.focus(), []);

  return (
    <section className="grid min-w-0 gap-4" aria-label="Account activity">
      <Button
        ref={back}
        type="button"
        size="sm"
        variant="outline"
        className="w-fit"
        onClick={onBack}
      >
        Back to accounts
      </Button>
      <div className="grid gap-1">
        <h3 className="text-sm font-semibold">Account activity</h3>
        <p className="text-sm">{label}</p>
        <p className="text-xs text-muted-foreground">
          <time dateTime={from}>{clock.format(new Date(from))}</time> –{' '}
          <time dateTime={until}>{clock.format(new Date(until))}</time> UTC
        </p>
      </div>
      {page && shorter && (
        <p role="status" className="text-xs text-muted-foreground">
          Activity covers the available portion of this window.
        </p>
      )}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(submit) => {
          submit.preventDefault();
          setEvent(filter.trim());
        }}
      >
        <label className="grid min-w-0 flex-1 gap-1.5 text-sm font-medium">
          Filter by event
          <Input
            value={filter}
            maxLength={64}
            pattern={eventNamePattern}
            list={eventsId}
            onChange={(change) => setFilter(change.target.value)}
            placeholder="All events"
          />
        </label>
        <datalist id={eventsId}>
          {catalog.data?.events?.map(({ name }) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <Button size="sm" type="submit" variant="outline">
          Apply filter
        </Button>
        {event && (
          <Button
            size="sm"
            type="button"
            variant="ghost"
            onClick={() => {
              setFilter('');
              setEvent('');
            }}
          >
            Clear filter
          </Button>
        )}
      </form>
      {query.isPending && <LoadingState message="Loading activity…" />}
      {!page && query.isError && (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      )}
      {page && events.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {event ? 'No events matched this filter.' : 'No activity was recorded in this window.'}
        </p>
      )}
      {events.length > 0 && (
        <ol
          aria-label="Tracked events, newest first"
          className="divide-y divide-border rounded-xl border border-border"
        >
          {events.map((entry) => (
            <ActivityEvent key={entry.id} entry={entry} />
          ))}
        </ol>
      )}
      {query.isFetchNextPageError && (
        <p role="alert" className="text-sm text-status-critical">
          Could not load older events.
        </p>
      )}
      {query.hasNextPage && (
        <Button
          className="w-fit"
          size="sm"
          type="button"
          variant="outline"
          busy={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          Load older events
        </Button>
      )}
    </section>
  );
}

function ActivityEvent({ entry }: { entry: AccountActivityEvent }) {
  const properties = Object.entries(entry.properties).sort(([a], [b]) => a.localeCompare(b));
  const title = (
    <span className="inline-flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 align-middle">
      <code className="break-all">{entry.event}</code>
      <time className="text-xs text-muted-foreground" dateTime={entry.at}>
        {clock.format(new Date(entry.at))} UTC
      </time>
    </span>
  );
  return (
    <li className="px-3 py-2 text-sm">
      {properties.length ? (
        <details>
          <summary className="cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-brand">
            {title}
          </summary>
          <dl className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-3 gap-y-2 rounded-md bg-muted/40 px-3 py-2 text-xs">
            {properties.map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="break-all font-medium">{key}</dt>
                <dd className="whitespace-pre-wrap break-all">{value}</dd>
              </div>
            ))}
          </dl>
        </details>
      ) : (
        title
      )}
    </li>
  );
}
