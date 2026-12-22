import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

type Auth = ReturnType<typeof import('./auth').useAuth>;
let auth: Auth;
let client: QueryClient;
/** Who the server's cookie belongs to; null answers 401. */
let signedInAs: string | null;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status < 400 ? 'application/json' : 'application/problem+json' },
  });

beforeEach(() => {
  const NativeRequest = Request;
  vi.stubGlobal(
    'Request',
    class extends NativeRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        super(
          typeof input === 'string' && input.startsWith('/') ? `http://localhost${input}` : input,
          init
        );
      }
    }
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(input instanceof Request ? input.url : input, 'http://localhost')
        .pathname;
      if (path !== '/v1/account') return json({});
      return signedInAs
        ? json({ id: signedInAs, email: signedInAs, plan: 'free' })
        : json({ code: 'unauthorized', title: 'Sign in again', status: 401 }, 401);
    })
  );
  // Fresh for good, like the console's 30 seconds to someone who signs in quickly.
  client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  signedInAs = 'first@example.com';
  window.localStorage.setItem('gregale.session', JSON.stringify({ email: signedInAs }));
});

afterEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function mount(children?: React.ReactNode) {
  const { AuthProvider, useAuth } = await import('./auth');
  function Probe() {
    auth = useAuth();
    return <output>{auth.account?.email ?? 'nobody'}</output>;
  }
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <Probe />
        {children}
      </AuthProvider>
    </QueryClientProvider>
  );
  await screen.findByText('first@example.com');
}

async function signInAs(email: string) {
  signedInAs = email;
  await act(async () => void (await auth.signIn(email, 'password')));
  await screen.findByText(email.toLowerCase());
}

it('does not hand one person’s cached data to the next after sign-out', async () => {
  await mount();
  client.setQueryData(['apps'], ['first-app']);
  await act(() => auth.signOut());
  await signInAs('second@example.com');
  expect(client.getQueryData(['apps'])).toBeUndefined();
});

it('does not hand it over after an expired session either', async () => {
  await mount();
  client.setQueryData(['apps'], ['first-app']);
  signedInAs = null;
  await act(() => auth.refreshAccount().catch(() => {}));
  await screen.findByText('nobody');
  await signInAs('second@example.com');
  expect(client.getQueryData(['apps'])).toBeUndefined();
});

it('makes a panel already on screen read again for the new person', async () => {
  function Apps() {
    const { data } = useQuery({ queryKey: ['apps'], queryFn: () => `${signedInAs}-app` });
    return <p data-testid="apps">{data}</p>;
  }
  await mount(<Apps />);
  await waitFor(() =>
    expect(screen.getByTestId('apps')).toHaveTextContent('first@example.com-app')
  );
  await signInAs('second@example.com');
  await waitFor(() =>
    expect(screen.getByTestId('apps')).toHaveTextContent('second@example.com-app')
  );
});

it('keeps the cache when the same account is read again', async () => {
  await mount();
  client.setQueryData(['apps'], ['first-app']);
  await act(() => auth.refreshAccount());
  expect(client.getQueryData(['apps'])).toEqual(['first-app']);
});
