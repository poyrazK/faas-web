import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowUp, ChatLines, Refresh, Sparks, User } from 'iconoir-react';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
import { errorMessage } from '@/lib/api/errors';
import { active, sessions, type Agent, type Session, type Turn } from '@/lib/api/agent-sessions';
import { WorkflowStatus } from '../workflows/workflow-status';
import { Inspector } from './session-inspector';
import { Review } from './session-review';
import { useRunFeed } from './run-feed';

type Action =
  | { kind: 'send'; message: string; key: string }
  | { kind: 'retry'; run: string; key: string }
  | { kind: 'cancel'; run: string };

export function Conversation({ agent, session }: { agent: Agent; session: Session }) {
  const [inspect, setInspect] = useState('');
  const [draft, setDraft] = useState('');
  const last = session.turns.at(-1);
  const selected =
    session.state === 'running' ? last : (session.turns.find((t) => t.runId === inspect) ?? last);
  return (
    <RunView
      key={selected?.runId ?? 'empty'}
      agent={agent}
      session={session}
      selected={selected}
      inspect={setInspect}
      draft={draft}
      setDraft={setDraft}
    />
  );
}

function RunView({
  agent,
  session,
  selected,
  inspect,
  draft,
  setDraft,
}: {
  draft: string;
  setDraft: (text: string) => void;
  agent: Agent;
  session: Session;
  selected?: Turn;
  inspect: (id: string) => void;
}) {
  const { slug, name } = agent;
  const base = { slug, name, session: session.id };
  const path = { ...base, run: selected?.runId ?? '' };
  const { feed, reconnect } = useRunFeed(path, selected);
  const cache = useQueryClient();
  const confirm = useConfirm();
  const last = session.turns.at(-1);
  const live = active(last?.status);
  const latest = selected === last;
  const canSend = session.state === 'ready' && !live;
  const retryable = canSend && last && ['cancelled', 'failed', 'dead'].includes(last.status);
  const scroll = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  useEffect(() => {
    const el = scroll.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [feed.cursor, session.turns.length]);
  // Approval details load after their event. Follow the growing card only
  // while the reader has kept the conversation scrolled to the bottom.
  useEffect(() => {
    const el = scroll.current;
    const lastMessage = el?.lastElementChild;
    if (!el || !lastMessage || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (pinned.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(lastMessage);
    return () => observer.disconnect();
  }, [session.turns.length]);
  const action = useMutation({
    retry: false,
    mutationFn: async (a: Action) => {
      if (a.kind === 'cancel') return sessions.cancel({ ...base, run: a.run });
      if (a.kind === 'retry') return sessions.retry({ ...base, run: a.run }, a.key);
      return sessions.send(base, a.message, a.key);
    },
    onSuccess: async (turn, a) => {
      if (a.kind === 'send') setDraft('');
      inspect('');
      const queryKey = ['agent-session', slug, name, session.id];
      await cache.cancelQueries({ queryKey });
      if (a.kind !== 'cancel' && active(turn.status)) {
        cache.setQueryData<Session>(queryKey, (s) =>
          s && !s.turns.some((t) => t.runId === turn.runId)
            ? { ...s, state: 'running', turns: [...s.turns, turn] }
            : s
        );
      }
      void cache.invalidateQueries({ queryKey });
      void cache.invalidateQueries({ queryKey: ['agent-history', slug, name] });
    },
    onError: () =>
      void cache.invalidateQueries({ queryKey: ['agent-session', slug, name, session.id] }),
  });
  const busy = action.isPending;
  const send = () => {
    const message = draft.trim();
    if (!canSend || busy || !message || new TextEncoder().encode(message).length > 4096) return;
    const original =
      action.isError && action.variables?.kind === 'send' && action.variables.message === message
        ? action.variables
        : undefined;
    action.mutate(original ?? { kind: 'send', message, key: crypto.randomUUID() });
  };
  const control = async (kind: 'retry' | 'cancel') => {
    if (!last) return;
    const accepted = await confirm(
      kind === 'cancel'
        ? {
            title: 'Cancel this run?',
            description:
              'The active workflow will stop. Completed actions may already have taken effect.',
            confirmLabel: 'Cancel run',
            destructive: true,
          }
        : {
            title: 'Retry this run?',
            description:
              'The agent starts from the last saved workspace and uses another run from the budget. External actions may repeat.',
            confirmLabel: 'Retry run',
          }
    );
    if (!accepted) return;
    const prior =
      action.isError && action.variables?.kind === 'retry' && action.variables.run === last.runId
        ? action.variables
        : undefined;
    action.mutate(
      kind === 'cancel'
        ? { kind, run: last.runId }
        : (prior ?? { kind, run: last.runId, key: crypto.randomUUID() })
    );
  };
  const oversized = new TextEncoder().encode(draft.trim()).length > 4096;
  return (
    <div className="grid min-w-0 overflow-hidden rounded-2xl border border-border bg-card lg:h-[clamp(560px,calc(100dvh-290px),940px)] lg:grid-cols-[minmax(0,1.24fr)_minmax(345px,1fr)]">
      <section
        aria-label="Conversation"
        className="flex min-h-0 min-w-0 flex-col border-b border-border lg:border-r lg:border-b-0"
      >
        <header className="flex min-h-14 flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
          <ChatLines className="size-4 text-muted-foreground" aria-hidden />
          <h3 className="mr-auto text-sm font-semibold">Conversation</h3>
          {last && (
            <WorkflowStatus
              status={live && feed.pending.length ? 'awaiting_approval' : last.status}
            />
          )}
          {live ? (
            <Button
              variant="outline"
              size="xs"
              disabled={busy}
              onClick={() => void control('cancel')}
            >
              Cancel run
            </Button>
          ) : (
            retryable && (
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={() => void control('retry')}
              >
                <Refresh />
                Retry run
              </Button>
            )
          )}
        </header>
        <div
          ref={scroll}
          onScroll={(e) => {
            const el = e.currentTarget;
            pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
          }}
          className="flex max-h-[max(40rem,75dvh)] min-h-52 flex-1 flex-col gap-6 overflow-y-auto p-4 text-sm leading-relaxed lg:max-h-none"
        >
          {!last && (
            <div className="m-auto flex max-w-xs flex-col items-center gap-3 py-10 text-center">
              <span className="grid size-10 place-items-center rounded-xl bg-brand/10 text-brand">
                <Sparks aria-hidden />
              </span>
              <h4 className="text-base font-medium">Start a conversation</h4>
              <p className="text-muted-foreground">
                Send a task to {name}. You can review its actions here as it works.
              </p>
            </div>
          )}
          {session.turns.map((turn, i) => {
            const current = turn.runId === selected?.runId;
            const reply = turn.text ?? (current ? (feed.answer ?? feed.draft) : '');
            return (
              <article key={turn.runId} className="shrink-0 space-y-4 [overflow-wrap:anywhere]">
                <div className="flex items-center gap-2">
                  <span className="grid size-6 place-items-center rounded-full bg-muted">
                    <User className="size-3.5" aria-hidden />
                  </span>
                  <strong className="font-medium">You</strong>
                  {session.turns.length > 1 && (
                    <button
                      type="button"
                      disabled={live || current}
                      onClick={() => inspect(turn.runId)}
                      className="ml-auto text-xs text-brand disabled:text-muted-foreground"
                    >
                      {current ? 'Inspecting' : 'Inspect'} run {i + 1}
                    </button>
                  )}
                </div>
                <p className="ml-8 whitespace-pre-wrap">{turn.message}</p>
                <div className="flex items-center gap-2">
                  <span className="grid size-6 place-items-center rounded-full bg-brand/15 text-brand">
                    <Sparks className="size-4" aria-hidden />
                  </span>
                  <strong className="font-medium">{name}</strong>
                  {turn.retryOf && <span className="text-xs text-muted-foreground">Retry</span>}
                </div>
                <div className="space-y-3 sm:ml-8">
                  {reply ? (
                    <p className="whitespace-pre-wrap">{reply}</p>
                  ) : (
                    <p className="text-muted-foreground">
                      {active(turn.status)
                        ? feed.pending.length
                          ? 'Review the proposed action.'
                          : 'Working…'
                        : turn.status === 'succeeded'
                          ? 'Finished without a text reply.'
                          : 'Run ' + turn.status.replaceAll('_', ' ') + '.'}
                    </p>
                  )}
                  {current &&
                    latest &&
                    live &&
                    feed.pending.map((e) => <Review key={e.id} path={path} event={e} />)}
                </div>
              </article>
            );
          })}
        </div>
        <footer className="space-y-2 p-3 pt-1 text-sm">
          {feed.reconnecting && <p role="status">Reconnecting to the event stream…</p>}
          {feed.error && (
            <p role="alert">
              {feed.error}{' '}
              <Button size="xs" variant="outline" onClick={reconnect}>
                Reconnect
              </Button>
            </p>
          )}
          {action.error && <p role="alert">{errorMessage(action.error)}</p>}
          {!canSend && !live ? (
            <p className="rounded-lg bg-muted p-3">
              This session is {session.state}. Start a new session to continue.
            </p>
          ) : (
            <form
              className="flex items-end gap-2 rounded-xl border border-border bg-background px-3 py-2 focus-within:border-brand"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <textarea
                aria-label="Message agent"
                rows={2}
                className="min-w-0 flex-1 resize-none bg-transparent py-1 text-sm outline-none placeholder:text-muted-foreground"
                disabled={busy || !canSend}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={live ? 'Waiting for the current run…' : 'Message ' + name + '…'}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <Button
                size="icon-sm"
                aria-label="Send message"
                type="submit"
                disabled={!draft.trim() || oversized || !canSend || busy}
              >
                <ArrowUp />
              </Button>
            </form>
          )}
          <div className="flex flex-wrap justify-between gap-2 px-1 text-xs text-muted-foreground">
            <span>
              {oversized
                ? 'Shorten your message to 4,096 bytes.'
                : session.turns.length + ' / ' + session.budget.maxRuns + ' runs'}
            </span>
            <span>{session.used.tokens.toLocaleString()} reported tokens</span>
          </div>
        </footer>
      </section>
      <Inspector session={session} turn={selected} path={path} feed={feed} />
    </div>
  );
}
