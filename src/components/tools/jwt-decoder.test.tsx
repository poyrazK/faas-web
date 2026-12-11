import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JwtDecoder } from './jwt-decoder';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('JwtDecoder', () => {
  it('decodes the sample, verifies it with its secret, and never calls fetch', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    render(<JwtDecoder />);
    fireEvent.click(screen.getByRole('button', { name: 'Try a sample token' }));
    expect(await screen.findByText('Expires in 1 h')).toBeTruthy();
    expect(screen.getByText('orders-api')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Use the sample’s secret' }));
    fireEvent.click(screen.getByRole('button', { name: 'Verify signature' }));
    expect(await screen.findByText('Signature verified with HS256.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('The shared secret the issuer signs with.'), {
      target: { value: 'not-the-secret' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify signature' }));
    await waitFor(() => expect(screen.getByText(/Invalid signature/)).toBeTruthy());
    expect(fetch).not.toHaveBeenCalled();
  });

  it('explains a token that is not a JWT', () => {
    render(<JwtDecoder />);
    fireEvent.change(screen.getByLabelText('Encoded token'), { target: { value: 'abc.def' } });
    expect(screen.getByText(/A JWT has three parts/)).toBeTruthy();
  });
});
