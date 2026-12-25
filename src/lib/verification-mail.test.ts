import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { noteVerificationMail, verificationMails } from './verification-mail';

const email = 'ada@example.com';
beforeEach(() => {
  sessionStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

it('does not count a sign-in whose mail the API held back', () => {
  noteVerificationMail(email);
  const [signUp] = verificationMails(email);
  for (let i = 0; i < 4; i++) {
    vi.advanceTimersByTime(10_000);
    noteVerificationMail(email);
  }
  expect(verificationMails(email)).toEqual([signUp]);
  vi.advanceTimersByTime(20_000);
  noteVerificationMail(email);
  expect(verificationMails(email)).toHaveLength(2);
});

it('does not extend the hour with sends past the cap', () => {
  for (let i = 0; i < 8; i++) {
    noteVerificationMail(email);
    vi.advanceTimersByTime(60_000);
  }
  expect(verificationMails(email)).toHaveLength(5);
  vi.advanceTimersByTime(52 * 60_000);
  expect(verificationMails(email)).toHaveLength(4);
});
