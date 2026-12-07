import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  type AnyRoute,
} from '@tanstack/react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { Route as CronTool } from './tools.cron.index';
import { Route as CronPage } from './tools.cron.$slug';

async function renderAt(path: string) {
  const root = createRootRoute({ component: Outlet });
  const tool = createRoute({
    getParentRoute: () => root,
    path: 'tools/cron/',
    component: CronTool.options.component,
    validateSearch: CronTool.options.validateSearch,
  });
  const page = createRoute({
    getParentRoute: () => root,
    path: 'tools/cron/$slug',
    component: CronPage.options.component,
    loader: CronPage.options.loader as never,
  });
  const router = createRouter({
    routeTree: root.addChildren([tool as unknown as AnyRoute, page as unknown as AnyRoute]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  await act(async () => {
    render(<RouterProvider router={router as never} />);
  });
  return router;
}

afterEach(() => {
  cleanup();
});

describe('cron tool', () => {
  it('explains the expression in the URL and lists its next runs', async () => {
    await renderAt('/tools/cron?e=0%209%20*%20*%201-5');
    expect(screen.getByLabelText('Cron expression')).toHaveValue('0 9 * * 1-5');
    expect(screen.getByText('“At 09:00 on weekdays (Monday through Friday)”')).toBeInTheDocument();
    const runs = await screen.findAllByText(/^(Mon|Tue|Wed|Thu|Fri), \d+ \w+ \d{4}, 09:00$/);
    expect(runs).toHaveLength(5);
  });

  it('explains as you type, reports an error, and keeps the expression in the URL', async () => {
    const router = await renderAt('/tools/cron');
    const input = screen.getByLabelText('Cron expression');
    expect(input).toHaveValue('*/5 * * * *');
    fireEvent.change(input, { target: { value: '*/45 * * * *' } });
    expect(screen.getByText('“Every hour, at minutes 0 and 45”')).toBeInTheDocument();
    expect(screen.getByText(/gap from :45 to the next :00 is 15 minutes/)).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toEqual({ e: '*/45 * * * *' }));
    fireEvent.change(input, { target: { value: '0 0 12 * * ?' } });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/That has 6 fields/)).toBeInTheDocument();
  });

  it('builds an expression from plain choices', async () => {
    await renderAt('/tools/cron');
    const builder = screen.getByRole('region', { name: 'Build an expression' });
    fireEvent.change(within(builder).getByLabelText('Run'), { target: { value: 'weekly' } });
    expect(screen.getByLabelText('Cron expression')).toHaveValue('0 9 * * 1-5');
    fireEvent.click(within(builder).getByLabelText('Mon'));
    expect(screen.getByLabelText('Cron expression')).toHaveValue('0 9 * * 2-5');
    fireEvent.change(within(builder).getByLabelText('Run'), { target: { value: 'minutes' } });
    expect(screen.getByLabelText('Cron expression')).toHaveValue('*/5 * * * *');
  });

  it('writes the schedule for each platform', async () => {
    await renderAt('/tools/cron?e=0%209%20*%20*%201-5');
    const platforms = screen.getByRole('region', { name: 'Use it on your platform' });
    expect(within(platforms).getByText('cron(0 9 ? * MON-FRI *)')).toBeInTheDocument();
    expect(within(platforms).getByText(/crons = \["0 9 \* \* MON-FRI"\]/)).toBeInTheDocument();
  });
});

describe('cron expression page', () => {
  it('opens on its expression with its own uses', async () => {
    await renderAt('/tools/cron/every-5-minutes');
    expect(screen.getByRole('heading', { level: 1, name: '*/5 * * * *' })).toBeInTheDocument();
    expect(screen.getByLabelText('Cron expression')).toHaveValue('*/5 * * * *');
    expect(screen.getByText('Polling an API that has no webhooks')).toBeInTheDocument();
    expect(screen.getByText('What does */5 * * * * mean in cron?')).toBeInTheDocument();
  });
});
