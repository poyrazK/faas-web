import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HostingEstimate } from './hosting-estimate';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('switches from slash commands to continuous compute, and handles unfinished inputs', () => {
  render(<HostingEstimate discord={false} />);
  expect(screen.getByText('Free plan')).toBeInTheDocument();
  const count = screen.getByLabelText('Requests per day');
  fireEvent.change(count, { target: { value: '' } });
  expect(screen.queryByText('Copy estimate link')).not.toBeInTheDocument();
  fireEvent.change(count, { target: { value: '6000' } });
  expect(screen.getByText('Hobby plan')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Webhook' }));
  expect(screen.getByText('Free plan')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByText(/Assumes database use/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Always-on bot' }));
  expect(screen.queryByLabelText('Requests per day')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Instance RAM'), { target: { value: '512' } });
  expect(screen.getByText('$18.28')).toBeInTheDocument();
});

it('opens a shared estimate and copies only the public page and bounded inputs', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const before = window.location.href;
  try {
    history.replaceState(null, '', '?estimate=http-1000-1.75-256-app&ref=private');
    render(<HostingEstimate discord />);
    expect(screen.getByText('Free plan')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Copy estimate link'));
    expect(writeText).toHaveBeenCalledWith(
      'https://gregale.dev/articles/discord-bot-interactions-endpoint-serverless?estimate=http-1000-1.75-256-app#hosting-cost'
    );
    await screen.findByText('Copied');
  } finally {
    history.replaceState(null, '', before);
  }
});

it('distinguishes estimates near the Free cutoff and hides it for paid-only workloads', () => {
  render(<HostingEstimate discord={false} />);
  const count = screen.getByLabelText('Requests per day');
  expect(screen.getByText('5,319 requests a day')).toBeInTheDocument();
  fireEvent.change(count, { target: { value: '5319' } });
  expect(screen.getByText(/19.9982 of 20/)).toBeInTheDocument();
  fireEvent.change(count, { target: { value: '5320' } });
  expect(screen.getByText(/20.0020 of 200/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Billed seconds per request'), {
    target: { value: '3.5' },
  });
  expect(screen.getByText('2,659 requests a day')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.queryByText('2,659 requests a day')).not.toBeInTheDocument();
});

it('compares Discord delivery modes without losing the edited workload', () => {
  render(<HostingEstimate discord />);
  const commands = screen.getByRole('button', { name: 'Slash commands' });
  const gateway = screen.getByRole('button', { name: 'Gateway bot' });
  expect(commands).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('Free plan')).toBeInTheDocument();
  expect(screen.getByText(/0.38 of 20/)).toBeInTheDocument();
  expect(screen.getByText('FastAPI test')).toBeInTheDocument();
  expect(screen.getByText('See the calculation')).toHaveAttribute(
    'href',
    '/pricing#free-api-compute'
  );
  fireEvent.change(screen.getByLabelText('Interactions per day'), { target: { value: '450' } });
  fireEvent.click(gateway);
  expect(gateway).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('Hobby plan')).toBeInTheDocument();
  expect(screen.getByText(/185.63 of 200/)).toBeInTheDocument();
  expect(screen.getByText('See the calculation')).toHaveAttribute(
    'href',
    '#if-you-need-the-gateway'
  );
  expect(screen.queryByLabelText('Interactions per day')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Instance RAM'), { target: { value: '512' } });
  expect(screen.getByText('$18.28')).toBeInTheDocument();
  fireEvent.click(commands);
  expect(screen.getByLabelText('Interactions per day')).toHaveValue(450);
  expect(screen.getByLabelText('Instance RAM')).toHaveValue('512');
  expect(screen.getByText('Hobby plan')).toBeInTheDocument();
});

it('restores the Gateway link and supplies valid HTTP inputs when switching modes', () => {
  const before = window.location.href;
  try {
    history.replaceState(null, '', '?estimate=worker-0-0-256-app');
    render(<HostingEstimate discord />);
    expect(screen.getByRole('button', { name: 'Gateway bot' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByText('$10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Slash commands' }));
    expect(screen.getByText('Free plan')).toBeInTheDocument();
    expect(screen.getByLabelText('Interactions per day')).toHaveValue(100);
    expect(screen.getByLabelText('Billed seconds per request')).toHaveValue(1.75);
  } finally {
    history.replaceState(null, '', before);
  }
});
