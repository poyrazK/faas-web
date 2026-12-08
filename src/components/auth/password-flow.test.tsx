import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { withRouter } from '@/test/router';
import { ApiError } from '@/lib/api/errors';
import { PasswordFlow } from './password-flow';

const calls = vi.hoisted(() => ({
  signUp: vi.fn(),
  signIn: vi.fn(),
  navigate: vi.fn(),
  markOAuthPending: vi.fn(),
  track: vi.fn(),
  rememberOAuth: vi.fn(),
}));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({ signUp: calls.signUp, signIn: calls.signIn, requestPasswordReset: vi.fn() }),
  isValidEmail: (email: string) => email.includes('@'),
  MIN_PASSWORD_LENGTH: 12,
  hasOnboarded: () => false,
  markOAuthPending: calls.markOAuthPending,
}));
vi.mock('@/components/sweep-link', () => ({ useSweepNavigate: () => calls.navigate }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/telemetry', async (original) => ({
  ...(await original<typeof import('@/lib/telemetry')>()),
  track: calls.track,
  rememberOAuth: calls.rememberOAuth,
}));

beforeEach(() => {
  vi.clearAllMocks();
  calls.signUp.mockResolvedValue({ name: 'New Customer' });
});

async function credentials() {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Work email'), 'new@example.com');
  await user.type(screen.getByLabelText('Password'), 'a-long-password');
  return user;
}

it('creates an account with only email and password', async () => {
  render(withRouter(<PasswordFlow mode="signup" />));
  const user = await credentials();
  expect(screen.queryByLabelText(/referral code/i)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  expect(calls.signUp).toHaveBeenCalledWith('new@example.com', 'a-long-password');
});

it.each(['GitHub', 'Google'])(
  'starts %s signup directly and preserves the redirect',
  async (provider) => {
    render(withRouter(<PasswordFlow mode="signup" redirectTo="/cli-auth" />));
    const link = await screen.findByRole('link', { name: provider });
    expect(link).toHaveAttribute('href', '/v1/auth/' + provider.toLowerCase());
    // Intercept navigation after the component has handled the click.
    let navigationPrevented = true;
    window.addEventListener(
      'click',
      (event) => {
        navigationPrevented = event.defaultPrevented;
        event.preventDefault();
      },
      { once: true }
    );
    fireEvent.click(link);
    expect(navigationPrevented).toBe(false);
    expect(calls.markOAuthPending).toHaveBeenCalledWith('/cli-auth');
  }
);

function events() {
  return calls.track.mock.calls.map(([name, props]) => [name, props]);
}

it('reports a refused sign-in by its code, never the address or the server text', async () => {
  calls.signIn.mockRejectedValue(
    new ApiError({
      status: 401,
      title: 'Unauthorized',
      code: 'invalid_credentials',
      detail: 'new@example.com is unknown',
    } as ConstructorParameters<typeof ApiError>[0])
  );
  render(withRouter(<PasswordFlow mode="signin" />));
  const user = await credentials();
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  await screen.findByRole('alert');
  expect(events()).toEqual([
    ['auth_viewed', { mode: 'signin', entry: 'direct' }],
    ['auth_email_entered', { mode: 'signin' }],
    ['auth_submitted', { mode: 'signin', method: 'password' }],
    ['auth_failed', { mode: 'signin', method: 'password', code: 'invalid_credentials' }],
  ]);
  expect(JSON.stringify(calls.track.mock.calls)).not.toContain('example.com');
});

it('tells a sign-in sent from a protected page apart, and a refused empty form', async () => {
  render(withRouter(<PasswordFlow mode="signin" redirectTo="/dashboard/apps" />));
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Sign in' }));
  expect(events()).toEqual([
    ['auth_viewed', { mode: 'signin', entry: 'redirect' }],
    ['auth_blocked', { mode: 'signin', reason: 'email' }],
  ]);
});

it('records which provider button started a GitHub or Google sign-in', async () => {
  render(withRouter(<PasswordFlow mode="signin" />));
  const link = await screen.findByRole('link', { name: 'GitHub' });
  window.addEventListener('click', (event) => event.preventDefault(), { once: true });
  fireEvent.click(link);
  expect(calls.track).toHaveBeenCalledWith('auth_submitted', { mode: 'signin', method: 'github' });
  expect(calls.rememberOAuth).toHaveBeenCalledWith('signin', 'github');
});
