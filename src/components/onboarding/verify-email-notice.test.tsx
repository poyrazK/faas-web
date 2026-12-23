import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { noteVerificationMail } from '@/lib/verification-mail';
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
  sessionStorage.clear();
  mocks.account = { id: 'a1', email: 'ada@example.com', email_verified: false };
  mocks.post.mockResolvedValue({ status: 'sent' });
});

afterEach(() => vi.useRealTimers());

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
  expect(invalidate).toHaveBeenCalledWith(
    { queryKey: ['account'], exact: true },
    { cancelRefetch: false }
  );

  mocks.account = { ...mocks.account!, email_verified: true };
  view.rerender(notice());
  expect(screen.getByRole('status')).toHaveTextContent('Email verified. You can deploy now.');
  expect(mocks.track).toHaveBeenCalledExactlyOnceWith('email_verified', {});
});

it('does not claim a link was sent when the address is already verified', async () => {
  mocks.post.mockResolvedValue({ status: 'already_verified' });
  render(notice());
  await userEvent.click(screen.getByRole('button', { name: 'Send a new link' }));
  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['account'], exact: true })
  );
  expect(screen.queryByText(/New link requested/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Send a new link' })).toBeEnabled();
  expect(mocks.track).not.toHaveBeenCalled();
});

it('takes the confirmation down after a few seconds', () => {
  vi.useFakeTimers();
  const view = render(notice());
  mocks.account = { ...mocks.account!, email_verified: true };
  view.rerender(notice());
  expect(screen.getByText('Email verified. You can deploy now.')).toBeVisible();
  act(() => void vi.advanceTimersByTime(10_000));
  expect(view.container).toBeEmptyDOMElement();
  expect(mocks.track).toHaveBeenCalledTimes(1);
});

it('stops offering links the hourly limit would hold back, across a reload', async () => {
  vi.useFakeTimers();
  const first = render(notice());
  for (let i = 0; i < 5; i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Send a new link' }));
    await act(() => vi.advanceTimersByTimeAsync(61_000));
  }
  expect(mocks.post).toHaveBeenCalledTimes(5);
  expect(screen.getByRole('button', { name: 'Try again later' })).toBeDisabled();
  expect(screen.getByText(/as many links as we can send for now/)).toBeVisible();

  first.unmount();
  render(notice());
  expect(screen.getByRole('button', { name: 'Try again later' })).toBeDisabled();
  await act(() => vi.advanceTimersByTimeAsync(60 * 60_000));
  expect(screen.getByRole('button', { name: 'Send a new link' })).toBeEnabled();
});

it('waits out the link that sign-up just sent, and counts it', async () => {
  vi.useFakeTimers();
  noteVerificationMail(' Ada@Example.com ');
  await vi.advanceTimersByTimeAsync(5_000);
  render(notice());
  expect(screen.getByRole('button', { name: 'Send again in 55s' })).toBeDisabled();
  expect(screen.queryByText(/New link requested/)).not.toBeInTheDocument();

  await act(() => vi.advanceTimersByTimeAsync(56_000));
  for (let i = 0; i < 4; i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Send a new link' }));
    await act(() => vi.advanceTimersByTimeAsync(61_000));
  }
  expect(screen.getByRole('button', { name: 'Try again later' })).toBeDisabled();
});

it('lets a slow account read finish instead of restarting it on every check', async () => {
  vi.useFakeTimers();
  const read = vi.fn(() => new Promise((resolve) => setTimeout(() => resolve('done'), 40_000)));
  const stop = new QueryObserver(client, { queryKey: ['account'], queryFn: read }).subscribe(
    () => {}
  );
  render(notice());
  await act(() => vi.advanceTimersByTimeAsync(39_000));
  act(() => void fireEvent.focus(window));
  await act(() => vi.advanceTimersByTimeAsync(1_500));
  expect(read).toHaveBeenCalledTimes(1);
  expect(client.getQueryData(['account'])).toBe('done');
  stop();
  client.clear();
});
