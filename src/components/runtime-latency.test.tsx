import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { RuntimeLatency } from './runtime-latency';

afterEach(cleanup);
it('compares client and platform intervals independently across all five apps', () => {
  render(<RuntimeLatency />);
  const clients = within(screen.getByRole('list', { name: 'HTTP response' }));
  expect(clients.getAllByRole('listitem')).toHaveLength(5);
  expect(clients.getByText('460 ms')).toBeVisible();
  expect(clients.getByText('309 ms')).toBeVisible();
  const platform = screen.getByRole('button', { name: 'Platform startup' });
  fireEvent.click(platform);
  expect(platform).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('health check');
  const server = within(screen.getByRole('list', { name: 'Platform startup' }));
  expect(server.getByText('4,224 ms')).toBeVisible();
  expect(server.getByText('50 ms')).toBeVisible();
  expect(server.queryByText('460 ms')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'HTTP response' }));
  expect(platform).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByRole('status')).toHaveTextContent('response headers');
  for (const ext of ['csv', 'json'])
    expect(screen.getByRole('link', { name: `Download ${ext.toUpperCase()}` })).toHaveAttribute(
      'href',
      `/examples/runtime-latency.${ext}`
    );
});
