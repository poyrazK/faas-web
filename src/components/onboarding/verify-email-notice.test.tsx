import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { VerifyEmailNotice } from './verify-email-notice';

const mocks = vi.hoisted(() => ({
  account: null as { id: string; email: string; email_verified?: boolean } | null,
  post: vi.fn(),
  track: vi.fn(),
}));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ account: mocks.account }) }));
vi.mock('@/lib/api/client', () => ({
  api: { POST: mocks.post },
  unwrap: (result: Promise<unknown>) => result,
}));
vi.mock('@/lib/telemetry', () => ({ track: mocks.track }));

const client = new QueryClient();
const invalidate = vi.spyOn(client, 'invalidateQueries');
const notice = () => (
  <QueryClientProvider client={client}>
    <VerifyEmailNotice />
  </QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.account = { id: 'a1', email: 'ada@example.com', email_verified: false };
  mocks.post.mockResolvedValue({ status: 'sent' });
});

it.each([true, undefined])('stays out of the way when email_verified is %s', (email_verified) => {
  mocks.account = { id: 'a1', email: 'ada@example.com', email_verified };
  const { container } = render(notice());
  expect(container).toBeEmptyDOMElement();
});

it('sends a new link once, then waits before offering another', async () => {
  render(notice());
  expect(screen.getByText('ada@example.com')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Send a new link' }));

  expect(mocks.post).toHaveBeenCalledExactlyOnceWith('/v1/auth/verify-email/resend');
  expect(await screen.findByText(/New link requested/)).toBeVisible();
  expect(screen.getByRole('button', { name: /Send again in/ })).toBeDisabled();
  expect(mocks.track).toHaveBeenCalledExactlyOnceWith('email_verification_resent', {});
});

it('shows why a link could not be sent and allows a retry', async () => {
  mocks.post.mockRejectedValue(
    new ApiError({ status: 429, code: 'rate_limited', title: 'Too many requests' })
  );
  render(notice());
  await userEvent.click(screen.getByRole('button', { name: 'Send a new link' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests');
  expect(screen.getByRole('button', { name: 'Send a new link' })).toBeEnabled();
});

it('checks the account when the person comes back, and confirms the verification', () => {
  const view = render(notice());
  act(() => void fireEvent.focus(window));
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['account'], exact: true });

  mocks.account = { ...mocks.account!, email_verified: true };
  view.rerender(notice());
  expect(screen.getByRole('status')).toHaveTextContent('Email verified. You can deploy now.');
  expect(mocks.track).toHaveBeenCalledExactlyOnceWith('email_verified', {});
});
