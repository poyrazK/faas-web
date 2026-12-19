import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  active,
  followRun,
  terminal,
  type Progress,
  type Run,
  type Turn,
} from '@/lib/api/agent-sessions';
import { errorMessage } from '@/lib/api/errors';

export type Feed = {
  cursor: number;
  entries: Progress[];
  draft: string;
  answer?: string;
  pending: Progress[];
  reconnecting: boolean;
  error?: string;
};
const empty: Feed = { cursor: 0, entries: [], draft: '', pending: [], reconnecting: false };
export function advance(prev: Feed, e: Progress): Feed {
  if (e.id <= prev.cursor) return prev;
  const next = { ...prev, cursor: e.id, reconnecting: false, error: undefined };
  if (e.type === 'message.delta') return { ...next, draft: prev.draft + String(e.data.text) };
  if (e.type === 'message.started') next.draft = '';
  if (e.type === 'message.completed') {
    next.answer = String(e.data.text);
    next.draft = '';
  }
  if (e.type === 'approval.requested') next.pending = [...prev.pending, e];
  if (e.type === 'approval.resolved')
    next.pending = prev.pending.filter((item) => item.data.approvalId !== e.data.approvalId);
  if (terminal(e.type)) {
    next.pending = [];
    next.draft = '';
  }
  next.entries = [...prev.entries, e];
  return next;
}

// The parent keys this component by run. Reloading starts at zero and
// reconstructs the visible draft without storing any transcript in the browser.
export function useRunFeed(path: Run, turn?: Turn) {
  const cache = useQueryClient();
  const { slug, name, session, run } = path;
  const [feed, setFeed] = useState(empty);
  const [restart, setRestart] = useState(0);
  const live = active(turn?.status);
  useEffect(() => {
    if (!run) return;
    const controller = new AbortController();
    const { signal } = controller;
    const refresh = () => {
      if (signal.aborted || !live) return;
      void cache.invalidateQueries({ queryKey: ['agent-session', slug, name, session] });
      void cache.invalidateQueries({ queryKey: ['agent-history', slug, name] });
    };
    void followRun(
      { slug, name, session, run },
      signal,
      (e) => {
        if (!signal.aborted) setFeed((prev) => advance(prev, e));
      },
      () => setFeed((prev) => ({ ...prev, reconnecting: true }))
    ).then(refresh, (error) => {
      if (!signal.aborted)
        setFeed((prev) => ({ ...prev, reconnecting: false, error: errorMessage(error) }));
    });
    return () => controller.abort();
  }, [cache, slug, name, session, run, restart, live]);
  return {
    feed,
    reconnect: () => {
      setFeed(empty);
      setRestart((n) => n + 1);
    },
  };
}
