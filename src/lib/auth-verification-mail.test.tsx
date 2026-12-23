import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './auth';
import { verificationMails } from './verification-mail';

const refused = vi.hoisted(() => ({ on: false }));
vi.mock('./api/client', () => ({
  api: {
    GET: async () => ({ id: 'a1', email: 'ada@example.com', plan: 'free' }),
    POST: async () => {
      if (refused.on) throw new Error('refused');
      return {};
    },
  },
  unwrap: (result: Promise<unknown>) => result,
  setUnauthorizedHandler: vi.fn(),
  setMfaRequiredHandler: vi.fn(),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <AuthProvider>{children}</AuthProvider>
  </QueryClientProvider>
);

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  refused.on = false;
});

it.each(['signUp', 'signIn'] as const)('records the link %s sends', async (method) => {
  const { result } = renderHook(() => useAuth(), { wrapper });
  await act(async () => void (await result.current[method]('ada@example.com', 'pw')));
  expect(verificationMails('ada@example.com')).toHaveLength(1);
});

it('records nothing when sign-up is refused', async () => {
  refused.on = true;
  const { result } = renderHook(() => useAuth(), { wrapper });
  await act(
    async () => void (await result.current.signUp('ada@example.com', 'pw').catch(() => {}))
  );
  expect(verificationMails('ada@example.com')).toHaveLength(0);
});
