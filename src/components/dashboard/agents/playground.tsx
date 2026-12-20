import { useEffect, useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClockRotateRight, Plus, Search } from 'iconoir-react';
import { AppScope, AppSelect, useSelectedApp } from '../app-select';
import { Button } from '@/components/ui/button';
import { Timestamp } from '@/components/ui/timestamp';
import { CopyableId } from '@/components/ui/copyable-id';
import { Modal } from '@/components/ui/modal';
import { sessions, type Agent } from '@/lib/api/agent-sessions';
import { errorMessage } from '@/lib/api/errors';
import { ErrorState, LoadingState } from '../primitives';
import { Conversation } from './conversation';
import type { AgentSearch } from './agents-page';

type Selection = { selection: AgentSearch; choose: (next: AgentSearch) => void };
function History({
  agent,
  open,
  select,
  close,
}: {
  agent: Agent;
  open: boolean;
  select: (id: string) => void;
  close: () => void;
}) {
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');
  const query = useInfiniteQuery({
    queryKey: ['agent-history', agent.slug, agent.name, 'search', q],
    queryFn: ({ pageParam, signal }) => sessions.list(agent, q, pageParam, signal),
    enabled: open,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next,
    retry: false,
    gcTime: 0,
  });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <Modal
      open={open}
      onClose={close}
      title="Session history"
      description={agent.slug + ' / ' + agent.name}
      width="max-w-lg"
    >
      <form
        className="mb-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(filter.trim());
        }}
      >
        <input
          aria-label="Search sessions"
          type="search"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            if (!e.target.value) setQ('');
          }}
          placeholder="Search messages or session ID"
          className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm"
        />
        <Button size="sm" variant="outline" type="submit">
          <Search aria-hidden />
          Search
        </Button>
      </form>
      {query.isPending ? (
        <p>Loading history…</p>
      ) : query.error ? (
        <p role="alert">{errorMessage(query.error)}</p>
      ) : items.length === 0 ? (
        <p>No sessions found.</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={item.id}>
              <button
                className="flex w-full min-w-0 flex-col gap-1 rounded-lg p-3 text-left text-sm hover:bg-muted"
                onClick={() => select(item.id)}
              >
                <span className="line-clamp-2 [overflow-wrap:anywhere]">
                  {item.title || 'New session'}
                </span>
                <span className="text-xs text-muted-foreground">
                  {item.state} · {item.count} {item.count === 1 ? 'run' : 'runs'} ·{' '}
                  <Timestamp value={item.createdAt} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.hasNextPage && (
        <Button
          variant="outline"
          size="sm"
          busy={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          Load more
        </Button>
      )}
    </Modal>
  );
}

function Workspace({
  agent,
  id,
  select,
  controls,
}: {
  agent: Agent;
  id?: string;
  select: (id: string) => void;
  controls: React.ReactNode;
}) {
  const { slug, name } = agent;
  const [history, setHistory] = useState(false);
  const cache = useQueryClient();
  const recent = useQuery({
    queryKey: ['agent-history', slug, name, 'recent'],
    queryFn: ({ signal }) => sessions.list(agent, '', undefined, signal),
    enabled: !id,
    retry: false,
    gcTime: 0,
  });
  const current = id ?? recent.data?.items[0]?.id;
  // Resolve the default once. New sessions opened elsewhere must not move
  // this conversation when the history refetches or the page reloads.
  const pinning = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (id || !current) {
      pinning.current = undefined;
    } else if (pinning.current !== current) {
      // Router navigation itself rerenders this component before URL commit.
      pinning.current = current;
      select(current);
    }
  }, [id, current, select]);
  const query = useQuery({
    queryKey: ['agent-session', slug, name, current],
    queryFn: async ({ signal }) => {
      const session = await sessions.get({ ...agent, session: current! }, signal);
      if (session.id !== current) throw new Error('Unexpected session receipt.');
      return session;
    },
    enabled: !!current,
    gcTime: 0,
    retry: false,
    refetchInterval: (q) => (q.state.data?.state === 'running' ? 5000 : false),
  });
  const create = useMutation({
    mutationFn: (key: string) => sessions.create(agent, key),
    retry: false,
    onSuccess: (s) => {
      cache.setQueryData(['agent-session', slug, name, s.id], s);
      select(s.id);
      void cache.invalidateQueries({ queryKey: ['agent-history', slug, name] });
    },
  });
  const start = () => create.mutate(create.isError ? create.variables : crypto.randomUUID());
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {controls}
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setHistory(true)}>
            <ClockRotateRight aria-hidden />
            History
          </Button>
          <Button size="sm" busy={create.isPending} onClick={start}>
            <Plus aria-hidden />
            New session
          </Button>
        </div>
      </div>
      {create.error && <p role="alert">{errorMessage(create.error)}</p>}
      <History
        agent={agent}
        open={history}
        close={() => setHistory(false)}
        select={(next) => {
          setHistory(false);
          select(next);
        }}
      />
      {!id && recent.error ? (
        <ErrorState error={recent.error} onRetry={() => void recent.refetch()} />
      ) : !current && recent.isPending ? (
        <LoadingState message="Finding sessions…" />
      ) : !current ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center">
          <h3 className="font-medium">Start a session with {name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose New session to send your first task and inspect the run.
          </p>
        </div>
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <LoadingState message="Opening session…" />
      ) : (
        <>
          <Conversation key={current} agent={agent} session={query.data} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              Session <CopyableId label="session ID" value={current} />
            </span>
            {query.data.snapshotId && (
              <span className="flex items-center gap-1">
                Snapshot <CopyableId label="snapshot ID" value={query.data.snapshotId} />
              </span>
            )}
            <span className="ml-auto">
              Expires <Timestamp value={query.data.expiresAt} />
            </span>
          </div>
        </>
      )}
    </>
  );
}

function AppAgents({
  slug,
  selection,
  choose,
  picker,
}: { slug: string; picker: React.ReactNode } & Selection) {
  const query = useQuery({
    queryKey: ['session-agents', slug],
    queryFn: ({ signal }) => sessions.discover(slug, signal),
    retry: false,
  });
  const names = query.data?.items ?? [];
  const match = selection.app === slug && !!selection.agent && names.includes(selection.agent);
  const name = match ? selection.agent! : names[0];
  if (query.isPending || query.error || !name)
    return (
      <>
        {picker}
        {query.isPending ? (
          <LoadingState message="Finding deployed agents…" />
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <div className="rounded-2xl border border-border bg-card p-6">
            <h3 className="font-medium">No session agents in {slug}</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Deploy a workflow that uses <code>defineSessionAgent</code> and set{' '}
              <code>agent_session: true</code> under <code>code</code> in gregale.yaml.
            </p>
            <Button
              className="mt-4"
              variant="outline"
              size="sm"
              onClick={() => void query.refetch()}
            >
              Refresh agents
            </Button>
          </div>
        )}
      </>
    );
  if (selection.app && (selection.app !== slug || (selection.agent && !match))) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {picker}
        <span role="status">The linked agent is unavailable.</span>
        <Button
          size="sm"
          variant="outline"
          onClick={() => choose({ view: 'playground', app: slug, agent: name })}
        >
          Open {name}
        </Button>
      </div>
    );
  }
  const controls = (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      {picker}
      <span aria-hidden>/</span>
      <span>Agent</span>
      <AppSelect
        label="Agent"
        apps={names.map((slug) => ({ slug }))}
        slug={name}
        onSelect={(agent) => choose({ view: 'playground', app: slug, agent })}
      />
    </div>
  );
  return (
    <Workspace
      key={name}
      agent={{ slug, name }}
      id={match ? selection.session : undefined}
      select={(session) => choose({ view: 'playground', app: slug, agent: name, session })}
      controls={controls}
    />
  );
}

export default function Playground({ selection, choose }: Selection) {
  const app = useSelectedApp();
  const slug = app.apps.find((a) => a.slug === selection.app)?.slug ?? app.slug;
  const picker = (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span>App</span>
      <AppSelect
        slug={slug}
        apps={app.apps}
        onSelect={(next) => {
          app.select(next);
          choose({ view: 'playground', app: next });
        }}
      />
    </div>
  );
  return (
    <AppScope state={app} resource="agent sessions">
      <div className="flex min-w-0 flex-col gap-4">
        <AppAgents key={slug} slug={slug} picker={picker} selection={selection} choose={choose} />
      </div>
    </AppScope>
  );
}
