import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import type {
  FixRetentionSnapshot,
  ReleaseRecoveryDetail,
  ReleaseRetentionCapture,
} from '@/lib/api/product-analytics';
import { spyApi } from '@/test/api';
import { withRouter } from '@/test/router';
import { ProductReleaseReviews } from './product-release-reviews';
import { RecoveryFixValidation, RecoveryValidationHistory } from './release-recovery-validation';

it('captures one saved funnel in the organization and reopens the fixed review and its accounts', async () => {
  const scope = { accountId: 'acct', organization: 'team', slug: 'api', environment: 'staging' };
  const environment = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
  const path = { organization: 'team', slug: 'api', environment: 'staging' };
  const reviews = environment + '/insights/release-reviews';
  const from = '2026-12-12T09:00:00Z';
  const until = '2026-12-15T09:00:00Z';
  const steps = [
    { event: 'export_started', units: 10, conversion_from_first: 1, conversion_from_previous: 1 },
    {
      event: 'export_completed',
      units: 8,
      conversion_from_first: 0.8,
      conversion_from_previous: 0.8,
    },
  ];
  const report = {
    key: 'export-funnel',
    name: 'Export completion',
    kind: 'funnel',
    range_days: 7,
    funnel: { steps: steps.map(({ event }) => ({ event })) },
  };
  const summary = {
    id: '54776b39-b3de-4c7a-a609-1f427114b12d',
    flag: 'export-flow',
    config_version: 3,
    report_name: report.name,
    created_at: until,
  };
  const query = { ...report.funnel, from, until, by: 'flag:export-flow', unit: 'customer' };
  const snapshot = {
    ...summary,
    report_key: report.key,
    requested_from: '2026-12-08T09:00:00Z',
    query,
    funnel: {
      from,
      until,
      by: query.by,
      unit: query.unit,
      steps,
      breakdowns: [{ value: 'new', steps }],
    },
    requests: {
      from,
      until,
      flag: summary.flag,
      variants: [
        { value: 'new', requests: 100, server_errors: 2, server_error_rate: 0.02, p95_ms: 170 },
      ],
    },
  };
  let captured = false;
  const reply = (data: unknown) => ({ data, response: new Response() });
  const get = spyApi('GET').mockImplementation(async (url) => {
    switch (url) {
      case reviews:
        return reply({ reviews: captured ? [summary] : [] });
      case reviews + '/{review}':
        return reply(snapshot);
      case environment + '/flags':
        return reply({ version: 3, flags: [{ key: summary.flag }] });
      case environment + '/insights/saved':
        return reply({
          insights: [report, { key: 'retention', name: 'Retention', kind: 'retention' }],
        });
      default:
        throw new Error('Unexpected GET ' + url);
    }
  });
  const post = spyApi('POST').mockImplementation(async (url) => {
    if (url === reviews) {
      captured = true;
      return reply(snapshot);
    }
    if (url === environment + '/insights/funnel/accounts') {
      return reply({
        from,
        until,
        total: 8,
        truncated: false,
        accounts: [
          {
            customer_id: 'one',
            name: 'Example customer',
            events: [],
          },
        ],
      });
    }
    throw new Error('Unexpected POST ' + url);
  });
  const user = userEvent.setup();
  const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Screen() {
    const [reviewId, setReviewId] = useState<string>();
    return <ProductReleaseReviews scope={scope} reviewId={reviewId} onReview={setReviewId} />;
  }
  const editor = render(
    <QueryClientProvider client={client()}>
      <Screen />
    </QueryClientProvider>
  );
  await user.selectOptions(
    await screen.findByRole('combobox', { name: /feature flag/i }),
    summary.flag
  );
  const savedFunnel = screen.getByRole('combobox', { name: 'Saved funnel' });
  expect(screen.queryByRole('button', { name: 'Release monitoring' })).toBeNull();
  expect(within(savedFunnel).queryByRole('option', { name: 'Retention' })).toBeNull();
  await user.selectOptions(savedFunnel, report.key);
  await user.click(screen.getByRole('button', { name: 'Capture review' }));
  expect(post).toHaveBeenCalledWith(reviews, {
    params: { path },
    body: { flag: summary.flag, config_version: 3, report_key: report.key },
  });
  expect(await screen.findByRole('heading', { name: report.name })).toBeVisible();
  editor.unmount();
  render(
    <QueryClientProvider client={client()}>
      <ProductReleaseReviews scope={scope} reviewId={summary.id} onReview={() => {}} />
    </QueryClientProvider>
  );
  expect(await screen.findByRole('heading', { name: report.name })).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    reviews + '/{review}',
    expect.objectContaining({
      params: { path: { ...path, review: summary.id } },
    })
  );
  const row = within(screen.getByRole('table')).getByRole('row', { name: /new/i });
  for (const value of ['10', '80%', '100', '2%', '170 ms'])
    expect(within(row).getByText(value)).toBeVisible();
  await user.click(
    screen.getByRole('button', { name: /view accounts that reached export_completed/i })
  );
  const drawer = await screen.findByRole('dialog', {
    name: 'Accounts that reached export_completed',
  });
  await waitFor(() => expect(within(drawer).getByText('Example customer')).toBeVisible());
  expect(post).toHaveBeenCalledWith(
    environment + '/insights/funnel/accounts',
    expect.objectContaining({
      params: { path },
      body: { funnel: query, step: 2, outcome: 'reached' },
    })
  );
});

it('enables, updates, and disables the production monitor for a saved funnel', async () => {
  const scope = {
    accountId: 'acct',
    organization: 'team',
    slug: 'shop',
    environment: 'production',
  };
  const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
  const monitorPath = base + '/insights/funnel-release-monitor';
  const path = { slug: 'shop', organization: 'team', environment: 'production' };
  const channel = { id: '87b647dd-aaaa-410c-b01b-398a163d2ab1', name: 'Product', kind: 'slack' };
  const report = {
    key: 'checkout',
    name: 'Checkout funnel',
    kind: 'funnel',
    funnel: { steps: [{ event: 'start' }, { event: 'paid' }] },
  };
  const reply = (data: unknown) => ({ data, response: new Response() });
  const get = spyApi('GET').mockImplementation(async (url) => {
    switch (url) {
      case monitorPath:
        return reply({ monitor: null });
      case base + '/insights/release-reviews':
        return reply({ reviews: [] });
      case base + '/insights/saved':
        return reply({ insights: [report, { key: 'trend', name: 'Paid orders', kind: 'events' }] });
      case base + '/insights/notification-channels':
        return reply([channel]);
      case base + '/flags':
        return reply({ flags: [] });
      default:
        throw new Error('Unexpected GET ' + url);
    }
  });
  const put = spyApi('PUT').mockImplementation(async (_url, options) =>
    reply({
      monitor: { ...(options as { body: object }).body, started_at: '2026-12-17T12:00:00Z' },
    })
  );
  const remove = spyApi('DELETE').mockResolvedValue(reply(undefined));
  const user = userEvent.setup();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ProductReleaseReviews scope={scope} onReview={() => {}} />
    </QueryClientProvider>
  );
  expect(get).not.toHaveBeenCalledWith(monitorPath, expect.anything());
  await user.click(screen.getByRole('button', { name: 'Release monitoring' }));
  const modal = within(
    await screen.findByRole('dialog', { name: 'Production release monitoring' })
  );
  const funnel = await modal.findByRole('combobox', { name: 'Saved funnel' });
  expect(within(funnel).queryByRole('option', { name: 'Paid orders' })).toBeNull();
  await user.selectOptions(funnel, report.key);
  await user.selectOptions(
    modal.getByRole('combobox', { name: 'Notification channel' }),
    channel.id
  );
  const threshold = modal.getByRole('spinbutton', { name: /drop threshold/i });
  const sample = modal.getByRole('spinbutton', { name: 'Minimum entrants per period' });
  await user.clear(threshold);
  await user.type(threshold, '0');
  expect(modal.getByRole('button', { name: 'Enable monitoring' })).toBeDisabled();
  await user.clear(threshold);
  await user.type(threshold, '7.5');
  await user.clear(sample);
  await user.type(sample, '40');
  await user.click(modal.getByRole('button', { name: 'Enable monitoring' }));
  await waitFor(() => expect(modal.getByText('Monitoring is active')).toBeVisible());
  const settings = {
    report_key: report.key,
    channel_id: channel.id,
    threshold: 0.075,
    min_entrants: 40,
  };
  expect(put).toHaveBeenCalledWith(monitorPath, { params: { path }, body: settings });
  const currentSample = modal.getByRole('spinbutton', { name: 'Minimum entrants per period' });
  await user.clear(currentSample);
  await user.type(currentSample, '60');
  await user.click(modal.getByRole('button', { name: 'Save monitoring settings' }));
  expect(put).toHaveBeenLastCalledWith(monitorPath, {
    params: { path },
    body: { ...settings, min_entrants: 60 },
  });
  await waitFor(() =>
    expect(modal.getByRole('button', { name: 'Disable monitoring' })).toBeEnabled()
  );
  await user.click(modal.getByRole('button', { name: 'Disable monitoring' }));
  expect(remove).toHaveBeenCalledWith(monitorPath, { params: { path } });
  expect(await modal.findByText('Monitoring is off')).toBeVisible();
});

it('investigates a release drop and tracks recovery for the captured path accounts', async () => {
  const scope = {
    accountId: 'acct',
    organization: 'team',
    slug: 'shop',
    environment: 'production',
  };
  const base = '/v1/orgs/{organization}/projects/{slug}/environments/{environment}';
  const path = { slug: 'shop', organization: 'team', environment: 'production' };
  const reviewId = 'd328c6a6-cc96-4d81-ae96-f54e948dc0ef';
  const reviewPath = base + '/insights/release-reviews/{review}';
  const pathsPath = reviewPath + '/funnel/drop-off';
  const accountsPath = pathsPath + '/accounts';
  const activityPath = base + '/insights/accounts/{customer}/activity';
  const recoveriesPath = reviewPath + '/recoveries';
  const recoveryPath = recoveriesPath + '/{recovery}';
  const recoveryAccountsPath = recoveryPath + '/accounts';
  const validationPath = recoveryPath + '/validation';
  const scheduleRetentionPath = validationPath + '/retention/schedule';
  const recoveryID = 'd328c6a6-cc96-4d81-ae96-f54e948dc0f0';
  const entriesBefore = { from: '2026-12-13T09:00:00Z', until: '2026-12-14T09:00:00Z' };
  const entriesAfter = { from: '2026-12-15T09:00:00Z', until: '2026-12-16T09:00:00Z' };
  const observedThrough = '2026-12-17T09:00:00Z';
  const accountStarted = '2026-12-15T10:00:00Z';
  const accountDeadline = '2026-12-16T10:00:00Z';
  const retryAt = '2026-12-15T10:20:00Z';
  const events = ['started', 'checkout', 'paid'];
  const steps = (counts: number[], rates: number[]) =>
    events.map((event, index) => ({
      event,
      units: counts[index],
      conversion_from_first: counts[index] / counts[0],
      conversion_from_previous: rates[index],
    }));
  const review = {
    id: reviewId,
    kind: 'funnel_release_comparison',
    release_id: '12345678-aaaa-410c-b01b-398a163d2ab1',
    report_name: 'Checkout',
    report_key: 'checkout',
    created_at: observedThrough,
    query: { steps: events.map((event) => ({ event })) },
    release_comparison: {
      activation: {
        release_id: '12345678-aaaa-410c-b01b-398a163d2ab1',
        recorded_at: entriesAfter.from,
      },
      evaluated_at: observedThrough,
      observation_until: observedThrough,
      comparison: {
        range_days: 1,
        requested_range_days: 1,
        previous: { ...entriesBefore, unit: 'customer', steps: steps([100, 100, 90], [1, 1, 0.9]) },
        current: {
          ...entriesAfter,
          unit: 'customer',
          steps: steps([100, 90, 70], [1, 0.9, 70 / 90]),
        },
        segments: {
          property: 'device',
          rows: [
            {
              filter: { property: 'device', kind: 'value', value: 'mobile' },
              previous: { entrants: 90, converted: 85 },
              current: { entrants: 80, converted: 60 },
            },
          ],
        },
      },
    },
  };
  const cohort = {
    id: recoveryID,
    review_id: reviewId,
    name: 'Mobile checkout retries',
    accounts: 10,
    captured_at: observedThrough,
    step: 1,
    segment_index: 0,
    recovery_event: 'checkout',
    path: 'retry_payment',
  };
  const fix = {
    id: 'd328c6a6-cc96-4d81-ae96-f54e948dc0f1',
    release_id: 'f4805a68-49c5-4a9e-b8a7-4879b6c149f4',
    recorded_at: '2026-12-18T09:00:00Z',
    kind: 'publish',
  };
  const earlier = { ...fix, id: 'earlier', recorded_at: entriesBefore.from };
  const recoveryObservedUntil = '2026-12-19T09:00:00Z';
  const recoveryEnds = '2026-12-25T09:00:00Z';
  const finalizedAt = '2026-12-25T10:00:00Z';
  const validationReadyAt = '2026-12-22T09:00:00Z';
  const validationTarget = { drop_off_reduction_bps: 500, min_accounts: 50 };
  const validation = {
    before: {
      from: '2026-12-14T09:00:00Z',
      until: '2026-12-17T09:00:00Z',
      entrants: 100,
      reached_step: 80,
      completed: 40,
      hit_path: 20,
    },
    after: {
      from: fix.recorded_at,
      until: '2026-12-21T09:00:00Z',
      entrants: 90,
      reached_step: 80,
      completed: 60,
      hit_path: 8,
    },
    observation_until: validationReadyAt,
    saved_at: validationReadyAt,
    segments: {
      property: 'device',
      rows: [
        {
          filter: { property: 'device', kind: 'value', value: 'mobile' },
          before: { reached_step: 60, hit_path: 15 },
          after: { reached_step: 50, hit_path: 5 },
        },
      ],
    },
  };
  const validationHistory = [
    {
      activation_id: 'd328c6a6-cc96-4d81-ae96-f54e948dc103',
      window_days: 1,
      validation: {
        release_id: 'b2431a3a-18fa-4b6c-b66b-6edbd4f594c3',
        before: {
          from: '2026-12-14T09:00:00Z',
          until: '2026-12-15T09:00:00Z',
          entrants: 80,
          reached_step: 60,
          completed: 24,
          hit_path: 18,
        },
        after: {
          from: '2026-12-16T09:00:00Z',
          until: '2026-12-17T09:00:00Z',
          entrants: 70,
          reached_step: 50,
          completed: 25,
          hit_path: 14,
        },
        observation_until: '2026-12-18T09:00:00Z',
        saved_at: '2026-12-18T09:00:00Z',
      },
      target: { drop_off_reduction_bps: 800, min_accounts: 50 },
      assessment: { status: 'target_missed', observed_reduction_pp: 2 },
    },
    {
      activation_id: 'c3131c3c-cc96-4d81-ae96-f54e948dc104',
      window_days: 1,
      validation: {
        before: {
          from: '2026-12-12T09:00:00Z',
          until: '2026-12-13T09:00:00Z',
          entrants: 20,
          reached_step: 10,
          completed: 5,
          hit_path: 5,
        },
        after: {
          from: '2026-12-14T09:00:00Z',
          until: '2026-12-15T09:00:00Z',
          entrants: 15,
          reached_step: 5,
          completed: 3,
          hit_path: 2,
        },
        observation_until: '2026-12-16T09:00:00Z',
        saved_at: '2026-12-16T09:00:00Z',
      },
      target: { drop_off_reduction_bps: 400, min_accounts: 25 },
      assessment: { status: 'insufficient_data', observed_reduction_pp: 10 },
    },
  ] satisfies NonNullable<ReleaseRecoveryDetail['validation_history']>;
  const firstCompletion = '2026-12-18T12:30:00Z';
  const recovered = {
    customer_id: 'd328c6a6-cc96-4d81-ae96-f54e948dc101',
    name: 'Recovered shop',
    recovered_at: firstCompletion,
  };
  const waiting = { customer_id: 'd328c6a6-cc96-4d81-ae96-f54e948dc102', name: 'Quiet shop' };
  let savedCohort = false;
  let selectedFix = false;
  let archived = false;
  let validationReady = false;
  const retentionReadyAt = '2026-12-25T09:00:00Z';
  let retentionCapture: ReleaseRetentionCapture | undefined;
  const retentionTarget = { improvement_bps: 500, min_accounts: 50 };
  const savedRetention: FixRetentionSnapshot = {
    segment: { property: 'device', kind: 'value', value: 'mobile' },
    path: 'retry_payment',
    return: { event: 'paid' },
    follow_up_days: 3,
    as_of: retentionReadyAt,
    captured_at: retentionReadyAt,
    before: {
      from: '2026-12-10T09:00:00Z',
      until: '2026-12-13T09:00:00Z',
      affected: 50,
      eligible: 50,
      returned: 15,
    },
    after: {
      from: validation.after.from,
      until: validation.after.until,
      affected: 50,
      eligible: 50,
      returned: 16,
    },
    overlap: 0,
    gap_pp: 2,
    before_crosses_fix: false,
    full_pre_fix_baseline: true,
    target: retentionTarget,
    assessment: { status: 'target_missed', observed_improvement_pp: 2 },
  };
  const reply = (data: unknown) => ({ data, response: new Response() });
  const get = spyApi('GET').mockImplementation(async (url, options) => {
    switch (url) {
      case reviewPath:
        return reply(review);
      case base + '/insights/release-reviews':
        return reply({ reviews: [] });
      case base + '/insights/event-catalog':
        return reply({ events: [] });
      case recoveriesPath:
        return reply({ recoveries: savedCohort ? [cohort] : [] });
      case recoveryPath:
        if (
          (options as { params: { query?: { validation_activation_id?: string } } }).params.query
            ?.validation_activation_id === fix.id
        ) {
          return reply({
            ...cohort,
            validation_setup: {
              window_days: selectedFix ? 3 : 1,
              locked: validationReady,
              ...(selectedFix && { target: validationTarget }),
              options: [
                { days: 1, available: true, ready_at: '2026-12-20T09:00:00Z' },
                { days: 3, available: true, ready_at: validationReadyAt },
                { days: 7, available: false, ready_at: '2026-12-26T09:00:00Z' },
              ],
            },
          });
        }
        return reply(
          selectedFix
            ? {
                ...cohort,
                fix,
                validation_window_days: 3,
                validation_target: validationTarget,
                validation_history: validationHistory,
                ...(retentionCapture && { retention_captures: [retentionCapture] }),
                validation_schedule: validationReady
                  ? { status: 'ready' }
                  : { status: 'scheduled', ready_at: validationReadyAt },
                ...(validationReady && {
                  validation: {
                    ...validation,
                    ...(retentionCapture?.status === 'ready' && {
                      retention_snapshots: { 0: { 3: savedRetention } },
                    }),
                  },
                  validation_assessment: { status: 'target_met', observed_reduction_pp: 15 },
                }),
                progress: {
                  status: archived ? 'complete' : 'tracking',
                  from: fix.recorded_at,
                  until: recoveryEnds,
                  observed_until: archived ? recoveryEnds : recoveryObservedUntil,
                  counts: { recovered: 4, remaining: 6, unavailable: 0 },
                  ...(archived && {
                    finalized_at: finalizedAt,
                    recovery_rate: 0.4,
                    accounts_available: false,
                  }),
                },
              }
            : cohort
        );
      case recoveryAccountsPath: {
        const request = (options as { params: { query: { outcome: string; after?: string } } })
          .params.query;
        const window = { from: fix.recorded_at, until: recoveryObservedUntil };
        if (request.outcome === 'remaining')
          return reply({ ...window, total: 6, accounts: [waiting] });
        if (request.after) {
          return reply({
            ...window,
            total: 4,
            accounts: [{ ...recovered, customer_id: 'second', name: 'Another shop' }],
          });
        }
        return reply({
          ...window,
          total: 4,
          accounts: [recovered],
          next_cursor: recovered.customer_id,
        });
      }
      case base + '/release-sets/activations':
        return reply({ items: [fix, earlier] });
      case activityPath:
        if (
          (options as { params: { path: { customer: string } } }).params.path.customer ===
          waiting.customer_id
        ) {
          return reply({ from: fix.recorded_at, until: recoveryObservedUntil, events: [] });
        }
        return reply({
          from: accountStarted,
          until: accountDeadline,
          events: [{ id: 'event', event: 'retry_payment', at: retryAt, properties: {} }],
        });
      default:
        throw new Error('Unexpected GET ' + url);
    }
  });
  const paths = (range: typeof entriesBefore, retries: number, noEvent: number) => ({
    ...range,
    total: retries + noEvent,
    open_windows: 0,
    truncated: false,
    paths: [
      { event: 'retry_payment', accounts: retries },
      { event: '', accounts: noEvent },
    ],
  });
  const post = spyApi('POST').mockImplementation(async (url) => {
    if (url === validationPath) {
      return reply({ ready_at: validationReadyAt });
    }
    if (url === recoveriesPath) {
      savedCohort = true;
      return reply(cohort);
    }
    if (url === pathsPath)
      return reply({
        analyzed_at: '2026-12-18T09:00:00Z',
        before: paths(entriesBefore, 2, 8),
        after: paths(entriesAfter, 10, 10),
      });
    if (url === accountsPath)
      return reply({
        ...entriesAfter,
        as_of: observedThrough,
        total: 10,
        accounts: [
          {
            customer_id: 'ced8b561-aaaa-410c-b01b-398a163d2ab1',
            name: 'Edda',
            window_ends_at: accountDeadline,
            events: [{ step: 1, event: 'started', at: accountStarted }],
            next_event: { event: 'retry_payment', at: retryAt },
          },
        ],
      });
    throw new Error('Unexpected POST ' + url);
  });
  const put = spyApi('PUT').mockImplementation(async (url) => {
    if (url === scheduleRetentionPath) {
      retentionCapture = {
        activation_id: fix.id,
        segment_index: 0,
        follow_up_days: 3,
        ready_at: retentionReadyAt,
        status: 'scheduled',
        target: retentionTarget,
      };
      return reply(retentionCapture);
    }
    if (url !== recoveryPath + '/fix') throw new Error('Unexpected PUT ' + url);
    selectedFix = true;
    return reply({
      ...cohort,
      fix,
      validation_window_days: 3,
      validation_target: validationTarget,
    });
  });
  const user = userEvent.setup();
  const recoveryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    withRouter(
      <QueryClientProvider client={recoveryClient}>
        <ProductReleaseReviews scope={scope} reviewId={reviewId} onReview={() => {}} />
      </QueryClientProvider>
    )
  );
  const saved = within(await screen.findByRole('region', { name: 'Saved release review' }));
  const open = saved.getByRole('button', { name: 'Investigate drop-offs' });
  expect(post).not.toHaveBeenCalledWith(pathsPath, expect.anything());
  expect(get).not.toHaveBeenCalledWith(recoveriesPath, expect.anything());
  await user.click(open);
  const modal = within(await screen.findByRole('dialog', { name: 'Investigate drop-offs' }));
  expect(modal.getByRole('combobox', { name: 'Funnel step' })).toHaveValue('2');
  const table = within(
    await modal.findByRole('table', { name: 'Drop-off paths before and after the release' })
  );
  await waitFor(() => expect(table.getByText('+30 pp')).toBeVisible());
  expect(table.getByRole('rowheader', { name: 'No further events recorded' })).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    pathsPath,
    expect.objectContaining({
      params: { path: { ...path, review: reviewId } },
      body: expect.objectContaining({ step: 2 }),
    })
  );
  await user.selectOptions(modal.getByRole('combobox', { name: 'Funnel step' }), '1');
  await user.selectOptions(modal.getByRole('combobox', { name: /entry segment/i }), '0');
  const retry = await modal.findByRole('button', {
    name: 'View after release accounts for retry_payment',
  });
  await user.click(retry);
  expect(post).toHaveBeenCalledWith(
    pathsPath,
    expect.objectContaining({ body: { step: 1, segment_index: 0 } })
  );
  expect(post).toHaveBeenCalledWith(
    accountsPath,
    expect.objectContaining({
      params: { path: { ...path, review: reviewId } },
      body: { step: 1, segment_index: 0, period: 'after', event: 'retry_payment' },
    })
  );
  await user.click(await modal.findByRole('button', { name: 'View activity for Edda' }));
  const activity = within(await modal.findByRole('region', { name: 'Account activity' }));
  expect(await activity.findByText('retry_payment')).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    activityPath,
    expect.objectContaining({
      params: expect.objectContaining({
        path: { ...path, customer: 'ced8b561-aaaa-410c-b01b-398a163d2ab1' },
        query: expect.objectContaining({ from: accountStarted, until: accountDeadline }),
      }),
    })
  );
  await user.click(activity.getByRole('button', { name: 'Back to accounts' }));
  await user.click(await modal.findByRole('button', { name: 'Track recovery' }));
  await user.type(modal.getByRole('textbox', { name: 'Recovery cohort name' }), cohort.name);
  await user.click(modal.getByRole('button', { name: 'Save recovery cohort' }));
  expect(post).toHaveBeenCalledWith(recoveriesPath, {
    params: { path: { ...path, review: reviewId } },
    body: {
      name: cohort.name,
      expected_accounts: 10,
      step: 1,
      segment_index: 0,
      event: 'retry_payment',
    },
  });
  const recovery = within(await saved.findByRole('region', { name: 'Recovery report' }));
  expect(recovery.getByRole('heading', { name: cohort.name })).toBeVisible();
  expect(saved.getByRole('button', { name: 'Copy: recovery report link' })).toBeVisible();
  await user.click(recovery.getByRole('button', { name: 'Choose fix release' }));
  const picker = await recovery.findByRole('combobox', { name: 'Fix release' });
  expect(within(picker).getAllByRole('option')).toHaveLength(2);
  await user.selectOptions(picker, fix.id);
  const windowPicker = await recovery.findByRole('combobox', {
    name: 'Validation window per period',
  });
  expect(windowPicker).toHaveValue('1');
  expect(within(windowPicker).getByRole('option', { name: /7 days/ })).toBeDisabled();
  await user.selectOptions(windowPicker, '3');
  expect(recovery.getByText(/Validation can run after/).querySelector('time')).toHaveAttribute(
    'datetime',
    validationReadyAt
  );
  await user.click(recovery.getByRole('checkbox', { name: 'Set a success target' }));
  await user.type(recovery.getByRole('spinbutton', { name: /target drop-off reduction/i }), '5');
  expect(recovery.getByRole('button', { name: 'Start tracking' })).toBeDisabled();
  await user.type(recovery.getByRole('spinbutton', { name: 'Minimum accounts per period' }), '50');
  await user.click(recovery.getByRole('button', { name: 'Start tracking' }));
  expect(put).toHaveBeenCalledWith(recoveryPath + '/fix', {
    params: { path: { ...path, review: reviewId, recovery: recoveryID } },
    body: { activation_id: fix.id, validation_target: validationTarget, validation_window_days: 3 },
  });
  expect(await recovery.findByText('Recovered')).toBeVisible();
  expect(recovery.getByText('4')).toBeVisible();
  expect(recovery.getByText('Still waiting')).toBeVisible();
  expect(recovery.getByText('6')).toBeVisible();

  expect(get).not.toHaveBeenCalledWith(recoveryAccountsPath, expect.anything());
  await user.click(recovery.getByRole('button', { name: 'View recovered accounts (4)' }));
  const recoveredList = within(await recovery.findByRole('region', { name: 'Recovered accounts' }));
  expect(await recoveredList.findByText(recovered.name)).toBeVisible();
  expect(recoveredList.getByText('First completion').querySelector('time')).toHaveAttribute(
    'datetime',
    firstCompletion
  );
  await user.click(recoveredList.getByRole('button', { name: 'Load more accounts' }));
  expect(await recoveredList.findByText('Another shop')).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    recoveryAccountsPath,
    expect.objectContaining({
      params: {
        path: { ...path, review: reviewId, recovery: recoveryID },
        query: {
          activation_id: fix.id,
          observed_until: recoveryObservedUntil,
          outcome: 'recovered',
          after: recovered.customer_id,
        },
      },
    })
  );

  await user.click(recovery.getByRole('button', { name: 'View accounts still waiting (6)' }));
  const waitingList = within(await recovery.findByRole('region', { name: 'Still waiting' }));
  await user.click(
    await waitingList.findByRole('button', { name: 'View activity for Quiet shop' })
  );
  expect(await waitingList.findByText('No activity was recorded in this window.')).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    activityPath,
    expect.objectContaining({
      params: expect.objectContaining({
        path: { ...path, customer: waiting.customer_id },
        query: expect.objectContaining({ from: fix.recorded_at, until: recoveryObservedUntil }),
      }),
    })
  );
  const fixValidation = within(recovery.getByRole('region', { name: 'Fix validation' }));
  expect(post).not.toHaveBeenCalledWith(validationPath, expect.anything());
  const pendingValidation = await fixValidation.findByRole('status');
  expect(pendingValidation).toHaveTextContent('Scheduled');
  expect(pendingValidation.querySelector('time')).toHaveAttribute('datetime', validationReadyAt);
  expect(fixValidation.getByText('Comparison window of 3 days per period.')).toBeVisible();
  expect(fixValidation.getByText(/at least 5 percentage points, with at least 50/)).toBeVisible();
  const history = within(recovery.getByRole('region', { name: 'Fix validation history' }));
  const retentionHistory = within(
    history.getByRole('region', { name: 'Compare retention across fixes' })
  );
  expect(retentionHistory.getByText(/Save fully pre-fix retention comparisons/)).toBeVisible();
  const [missed, insufficient] = history.getAllByRole('listitem');
  expect(within(missed).getByText('b2431a3')).toBeVisible();
  expect(within(insufficient).getByText('c3131c3')).toBeVisible();
  expect(within(missed).getByText('Target missed')).toBeVisible();
  expect(within(insufficient).getByText('Insufficient data')).toBeVisible();
  const updatesBeforeOpeningHistory = put.mock.calls.length;
  await user.click(within(missed).getByText('b2431a3'));
  expect(within(missed).getByText(/at least 8 percentage points, with at least 50/)).toBeVisible();
  const earlierOutcomes = within(within(missed).getByRole('table'));
  expect(earlierOutcomes.getByRole('cell', { name: '60' })).toBeVisible();
  expect(earlierOutcomes.getByRole('cell', { name: '18 (30%)' })).toBeVisible();
  expect(earlierOutcomes.getByRole('cell', { name: '14 (28%)' })).toBeVisible();
  expect(put).toHaveBeenCalledTimes(updatesBeforeOpeningHistory);
  expect(post).not.toHaveBeenCalledWith(validationPath, expect.anything());
  validationReady = true;
  await act(() => recoveryClient.invalidateQueries());
  expect(await fixValidation.findByText('Ready')).toBeVisible();
  expect(fixValidation.getByText('Target met')).toBeVisible();
  expect(fixValidation.getByText('Drop-off fell by 15 percentage points.')).toBeVisible();
  await user.click(fixValidation.getByRole('button', { name: 'Save when ready for mobile' }));
  const schedule = within(await screen.findByRole('dialog', { name: 'Save when ready' }));
  await user.selectOptions(schedule.getByRole('combobox', { name: 'Follow-up duration' }), '3');
  await user.click(schedule.getByRole('checkbox', { name: 'Set a retention target' }));
  expect(schedule.getByRole('button', { name: 'Schedule capture' })).toBeDisabled();
  await user.type(
    schedule.getByRole('spinbutton', { name: 'Return rate improvement (percentage points)' }),
    '5'
  );
  await user.type(
    schedule.getByRole('spinbutton', { name: 'Minimum eligible accounts per group' }),
    '50'
  );
  await user.click(schedule.getByRole('button', { name: 'Schedule capture' }));
  expect(put).toHaveBeenCalledWith(scheduleRetentionPath, {
    params: {
      path: { ...path, review: reviewId, recovery: recoveryID },
      query: { activation_id: fix.id, segment_index: 0, follow_up_days: 3 },
    },
    body: { target: retentionTarget },
  });
  expect(
    (await fixValidation.findByText('3-day capture scheduled.')).parentElement?.querySelector(
      'time'
    )
  ).toHaveAttribute('datetime', retentionReadyAt);
  expect(fixValidation.getByText(/Return rate target of 5 pp improvement/)).toBeVisible();
  retentionCapture = { ...retentionCapture!, status: 'ready' };
  await act(() => recoveryClient.invalidateQueries());
  const savedCapture = await fixValidation.findByRole('link', {
    name: 'Open saved 3-day comparison for mobile',
  });
  const savedCaptureURL = new URL(savedCapture.getAttribute('href')!, window.location.origin);
  const mobileRow = within(fixValidation.getByRole('row', { name: /mobile/ }));
  expect(mobileRow.getByText('Target missed')).toBeVisible();
  expect(mobileRow.getByText('Observed change +2 pp.')).toBeVisible();
  const compared = within(
    await retentionHistory.findByRole('table', { name: 'Saved retention by fix' })
  );
  expect(compared.getByText('Current fix')).toBeVisible();
  expect(compared.getByText('Target missed')).toBeVisible();
  expect(JSON.parse(savedCaptureURL.searchParams.get('retentionFix')!)).toEqual({
    review: reviewId,
    recovery: recoveryID,
    activation: fix.id,
    segment: 0,
    savedDays: 3,
  });
  const reason =
    'The event history for the fully pre-fix baseline expired before the comparison could be saved.';
  retentionCapture = { ...retentionCapture, follow_up_days: 7, status: 'unavailable', reason };
  await act(() => recoveryClient.invalidateQueries());
  expect(await fixValidation.findByText('7-day capture unavailable.')).toBeVisible();
  expect(fixValidation.getByText(reason, { exact: false })).toBeVisible();
  expect(post).not.toHaveBeenCalledWith(validationPath, expect.anything());
  const outcomes = within(
    await fixValidation.findByRole('table', { name: 'Funnel outcomes before and after the fix' })
  );
  const pathRow = within(outcomes.getByRole('row', { name: /followed drop-off path/i }));
  expect(pathRow.getByRole('cell', { name: '20 (25%)' })).toBeVisible();
  expect(pathRow.getByRole('cell', { name: '8 (10%)' })).toBeVisible();
  expect(outcomes.getByRole('cell', { name: '60 (75%)' })).toBeVisible();
  expect(outcomes.getByRole('cell', { name: '90' })).toBeVisible();

  archived = true;
  await act(() => recoveryClient.invalidateQueries());
  expect(await recovery.findByText('40% final recovery rate')).toBeVisible();
  expect(recovery.getByText('Finalized').querySelector('time')).toHaveAttribute(
    'datetime',
    finalizedAt
  );
  expect(
    recovery.getByText('The final counts are saved. Account activity has expired.')
  ).toBeVisible();
  expect(recovery.getByText('Did not recover')).toBeVisible();
  expect(recovery.getByText('6')).toBeVisible();
  expect(recovery.queryByRole('button', { name: /^View recovered accounts/ })).toBeNull();
  expect(
    await fixValidation.findByRole('table', { name: 'Funnel outcomes before and after the fix' })
  ).toBeVisible();
});

it('opens matching post-fix accounts and preserves saved segment evidence when activity expires', async () => {
  const scope = { accountId: 'acct', slug: 'api', environment: 'production' };
  const base = '/v1/projects/{slug}/environments/{environment}';
  const accountsPath =
    base + '/insights/release-reviews/{review}/recoveries/{recovery}/validation/accounts';
  const capturePath = accountsPath + '/cohort';
  const activityPath = base + '/insights/accounts/{customer}/activity';
  const path = { slug: scope.slug, environment: scope.environment };
  const recovery: ReleaseRecoveryDetail = {
    id: 'recovery',
    review_id: 'review',
    name: 'Checkout retries',
    captured_at: '2026-12-15T09:00:00Z',
    accounts: 5,
    path: 'retry_payment',
    step: 1,
    recovery_event: 'paid',
    validation_target: { drop_off_reduction_bps: 500, min_accounts: 50 },
  };
  const validation: NonNullable<ReleaseRecoveryDetail['validation']> = {
    release_id: 'b2431a3a-18fa-4b6c-b66b-6edbd4f594c3',
    before: {
      from: '2026-12-16T09:00:00Z',
      until: '2026-12-17T09:00:00Z',
      entrants: 150,
      reached_step: 143,
      hit_path: 39,
      completed: 80,
    },
    after: {
      from: '2026-12-18T09:00:00Z',
      until: '2026-12-19T09:00:00Z',
      entrants: 150,
      reached_step: 140,
      hit_path: 35,
      completed: 85,
    },
    observation_until: '2026-12-20T09:00:00Z',
    saved_at: '2026-12-20T09:00:00Z',
    retention_snapshots: {
      0: {
        7: {
          segment: { property: 'device', kind: 'value', value: 'mobile' },
          path: 'retry_payment',
          return: { event: 'paid' },
          follow_up_days: 7,
          as_of: '2026-12-27T09:00:00Z',
          captured_at: '2026-12-27T09:05:00Z',
          before: {
            from: '2026-12-16T09:00:00Z',
            until: '2026-12-17T09:00:00Z',
            affected: 12,
            eligible: 12,
            returned: 3,
          },
          after: {
            from: '2026-12-18T09:00:00Z',
            until: '2026-12-19T09:00:00Z',
            affected: 15,
            eligible: 15,
            returned: 5,
          },
          overlap: 2,
          before_crosses_fix: true,
        },
      },
    },
    segments: {
      property: 'device',
      rows: [
        {
          filter: { property: 'device', kind: 'value', value: 'mobile' },
          before: { reached_step: 60, hit_path: 12 },
          after: { reached_step: 50, hit_path: 15 },
          drop_off_change_pp: 10,
        },
        {
          filter: { property: 'device', kind: 'value', value: 'tablet' },
          before: { reached_step: 30, hit_path: 6 },
          after: { reached_step: 40, hit_path: 10 },
          drop_off_change_pp: 5,
        },
        {
          filter: { property: 'device', kind: 'value', value: 'desktop' },
          before: { reached_step: 50, hit_path: 20 },
          after: { reached_step: 50, hit_path: 10 },
          drop_off_change_pp: -20,
        },
        {
          filter: { property: 'device', kind: 'missing' },
          before: { reached_step: 3, hit_path: 1 },
          after: { reached_step: 0, hit_path: 0 },
        },
      ],
    },
  };
  const accountStart = '2026-12-18T09:30:00Z';
  const accountEnd = '2026-12-19T09:30:00Z';
  const retryAt = '2026-12-18T10:30:00Z';
  const customer = '6a3bfd01-ea89-476f-a773-a28367326193';
  const cohortId = 'e12c9b32-6f3e-4dc3-809e-4d52ab70cf94';
  const unavailable = 'The saved post-fix window is no longer available in retained events.';
  const reply = (data: unknown) => ({ data, response: new Response() });
  const get = spyApi('GET').mockImplementation(async (url, options) => {
    switch (url) {
      case accountsPath: {
        const query = (options as { params: { query: { activation_id: string } } }).params.query;
        if (query.activation_id === 'earlier') {
          return {
            error: {
              code: 'analytics_range_archived',
              title: 'Analytics range archived',
              detail: unavailable,
              status: 422,
            },
            response: new Response(null, { status: 422 }),
          };
        }
        return reply({
          from: validation.after.from,
          until: validation.after.until,
          as_of: validation.observation_until,
          total: 15,
          truncated: false,
          accounts: [
            {
              customer_id: customer,
              name: 'Mobile shop',
              window_ends_at: accountEnd,
              events: [{ step: 1, event: 'checkout', at: accountStart }],
              next_event: { event: 'retry_payment', at: retryAt },
            },
          ],
        });
      }
      case activityPath:
        return reply({
          from: accountStart,
          until: accountEnd,
          events: [{ id: 'event', event: 'retry_payment', at: retryAt, properties: {} }],
        });
      case base + '/insights/event-catalog':
        return reply({ events: [] });
      default:
        throw new Error(`Unexpected GET ${url}`);
    }
  });
  const post = spyApi('POST').mockImplementation(async (url) => {
    if (url !== capturePath) throw new Error(`Unexpected POST ${url}`);
    return reply({
      id: cohortId,
      name: 'Mobile follow-up',
      captured_at: validation.saved_at,
      accounts: 15,
      source: {
        funnel: {
          steps: [{ event: 'checkout' }, { event: 'paid' }],
          from: validation.after.from,
          until: validation.after.until,
        },
        step: 1,
        event: 'retry_payment',
        fix_validation: {
          review_id: recovery.review_id,
          recovery_id: recovery.id,
          activation_id: 'current',
          release_id: validation.release_id,
          segment: { property: 'device', kind: 'value', value: 'mobile' },
          observation_until: validation.observation_until,
        },
      },
    });
  });
  render(
    withRouter(
      <QueryClientProvider client={new QueryClient()}>
        <RecoveryFixValidation
          scope={scope}
          review={recovery.review_id}
          recovery={{ ...recovery, validation }}
          activation="current"
        />
        <RecoveryValidationHistory
          scope={scope}
          review={recovery.review_id}
          recovery={recovery.id}
          history={[
            {
              activation_id: 'earlier',
              window_days: 1,
              validation,
              target: { drop_off_reduction_bps: 500, min_accounts: 60 },
            },
          ]}
        />
      </QueryClientProvider>
    )
  );

  const active = within(await screen.findByRole('region', { name: 'Fix validation' }));
  const segmentRows = within(active.getByRole('table', { name: 'Drop-off by segment' }))
    .getAllByRole('row')
    .slice(1);
  expect(segmentRows.map((row) => within(row).getByRole('rowheader').textContent)).toEqual([
    'mobile',
    'tablet',
    'desktop',
    'Missing property',
  ]);
  const mobile = within(segmentRows[0]);
  expect(mobile.getByText('20%')).toBeVisible();
  expect(mobile.getByText('15 of 50 accounts')).toBeVisible();
  expect(mobile.getByText('+10 pp')).toBeVisible();
  expect(mobile.queryByText('Insufficient data')).toBeNull();
  const compare = mobile.getByRole('link', { name: 'Compare in Retention for mobile' });
  const comparison = new URL(compare.getAttribute('href')!, window.location.origin);
  expect(comparison.pathname).toBe('/dashboard/projects/api');
  expect(comparison.searchParams.get('analyticsView')).toBe('retention');
  expect(comparison.searchParams.get('analyticsAccount')).toBe('acct');
  expect(JSON.parse(comparison.searchParams.get('retentionFix')!)).toEqual({
    review: recovery.review_id,
    recovery: recovery.id,
    activation: 'current',
    segment: 0,
  });
  const savedLink = mobile.getByRole('link', { name: 'Open saved 7-day comparison for mobile' });
  const savedComparison = new URL(savedLink.getAttribute('href')!, window.location.origin);
  expect(JSON.parse(savedComparison.searchParams.get('retentionFix')!)).toEqual({
    review: recovery.review_id,
    recovery: recovery.id,
    activation: 'current',
    segment: 0,
    savedDays: 7,
  });
  expect(within(segmentRows[1]).getByText('Insufficient data')).toBeVisible();
  expect(within(segmentRows[2]).getByText('-20 pp')).toBeVisible();
  expect(within(segmentRows[3]).getByText('Insufficient data')).toBeVisible();
  expect(
    within(segmentRows[3]).queryByRole('button', { name: /View affected accounts/ })
  ).toBeNull();
  expect(
    within(segmentRows[3]).getByRole('link', { name: 'Compare in Retention for Missing property' })
  ).toBeVisible();

  const user = userEvent.setup();
  await user.click(mobile.getByRole('button', { name: 'View affected accounts for mobile' }));
  const currentDialog = within(
    await screen.findByRole('dialog', { name: 'Post-fix affected accounts · mobile' })
  );
  await user.click(await currentDialog.findByRole('button', { name: 'Save as cohort' }));
  await waitFor(() =>
    expect(currentDialog.getByText(/save all 15 affected accounts/i)).toBeVisible()
  );
  await user.type(currentDialog.getByRole('textbox', { name: 'Cohort name' }), 'Mobile follow-up');
  await user.click(currentDialog.getByRole('button', { name: 'Save cohort' }));
  await waitFor(() => expect(currentDialog.getByText('Saved “Mobile follow-up”')).toBeVisible());
  const link = currentDialog.getByRole('link', { name: 'Analyze in Retention' });
  const destination = new URL(link.getAttribute('href')!, window.location.origin);
  expect(destination.pathname).toBe('/dashboard/projects/api');
  expect(Object.fromEntries(destination.searchParams)).toEqual({
    tab: 'analytics',
    analyticsView: 'retention',
    retentionCohort: cohortId,
    analyticsAccount: 'acct',
  });
  expect(currentDialog.getByText('b2431a3')).toBeVisible();
  expect(post).toHaveBeenCalledWith(capturePath, {
    params: { path: { ...path, review: recovery.review_id, recovery: recovery.id } },
    body: { name: 'Mobile follow-up', activation_id: 'current', segment_index: 0 },
  });
  await user.click(
    await currentDialog.findByRole('button', { name: 'View activity for Mobile shop' })
  );
  const activity = within(await currentDialog.findByRole('region', { name: 'Account activity' }));
  expect(await activity.findByText('retry_payment')).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    accountsPath,
    expect.objectContaining({
      params: {
        path: { ...path, review: recovery.review_id, recovery: recovery.id },
        query: { activation_id: 'current', segment_index: 0, after: undefined },
      },
    })
  );
  expect(get).toHaveBeenCalledWith(
    activityPath,
    expect.objectContaining({
      params: expect.objectContaining({
        path: { ...path, customer },
        query: expect.objectContaining({ from: accountStart, until: accountEnd }),
      }),
    })
  );
  await user.click(currentDialog.getByRole('button', { name: 'Close' }));

  const history = within(screen.getByRole('region', { name: 'Fix validation history' }));
  await user.click(history.getByText('b2431a3'));
  const earlier = within(history.getByRole('table', { name: 'Drop-off by segment' }));
  const earlierMobile = within(earlier.getByRole('row', { name: /^mobile/ }));
  expect(earlierMobile.getByText('Insufficient data')).toBeVisible();
  await user.click(
    earlierMobile.getByRole('button', { name: 'View affected accounts for mobile' })
  );
  const earlierDialog = within(
    await screen.findByRole('dialog', { name: 'Post-fix affected accounts · mobile' })
  );
  const notice = await earlierDialog.findByText(unavailable);
  await waitFor(() => expect(notice).toBeVisible());
  expect(earlierDialog.queryByRole('button', { name: 'Save as cohort' })).toBeNull();
  expect(get).toHaveBeenCalledWith(
    accountsPath,
    expect.objectContaining({
      params: {
        path: { ...path, review: recovery.review_id, recovery: recovery.id },
        query: { activation_id: 'earlier', segment_index: 0, after: undefined },
      },
    })
  );
  await user.click(earlierDialog.getByRole('button', { name: 'Close' }));
  expect(earlierMobile.getByText('15 of 50 accounts')).toBeVisible();
});

it('captures an older publication and keeps pending cohorts out of the week-one account drill-down', async () => {
  const scope = { accountId: 'acct', slug: 'api', environment: 'production' };
  const environment = '/v1/projects/{slug}/environments/{environment}';
  const reviews = environment + '/insights/release-reviews';
  const accountPath = reviews + '/{review}/retention/accounts';
  const from = '2026-11-30T00:00:00Z';
  const until = '2026-12-11T09:00:00Z';
  const capturedAt = '2026-12-15T09:00:00Z';
  const report = {
    key: 'repeat-exports',
    name: 'Repeat exports',
    kind: 'retention',
    retention: { start: { event: 'first_export' }, return: { event: 'exported' } },
  };
  const summary = {
    id: 'd79b19ef-738f-426b-9374-59d9dc97c6c4',
    kind: 'retention',
    flag: 'export-flow',
    config_version: 2,
    report_name: report.name,
    created_at: capturedAt,
  };
  const completed = { units: 3, eligible: [3], returned: [2], rates: [2 / 3] };
  const pending = { units: 1, eligible: [], returned: [], rates: [] };
  const overall = { ...completed, units: 4 };
  const snapshot = {
    ...summary,
    report_key: report.key,
    requested_from: from,
    retention: {
      query: {
        ...report.retention,
        from,
        until,
        period: 'week',
        periods: 1,
        by: 'flag:export-flow',
      },
      result: {
        from,
        until,
        unit: 'customer',
        overall,
        cohorts: [
          { ...completed, start: from },
          { ...pending, start: '2026-12-07T00:00:00Z' },
        ],
        breakdowns: [{ ...overall, value: 'new' }],
      },
    },
  };
  const reply = (data: unknown) => ({ data, response: new Response() });
  spyApi('GET').mockImplementation(async (url) => {
    switch (url) {
      case reviews:
        return reply({ reviews: [summary] });
      case environment + '/flags':
        return reply({ version: 3, flags: [{ key: 'other' }] });
      case environment + '/flags/versions':
        return reply([
          { version: 3, created_at: until, flags: [{ key: 'other' }] },
          { version: 2, created_at: from, flags: [{ key: summary.flag }] },
        ]);
      case environment + '/insights/saved':
        return reply({
          insights: [
            report,
            {
              ...report,
              key: 'users',
              name: 'User exports',
              retention: { ...report.retention, unit: 'subject' },
            },
          ],
        });
      default:
        throw new Error('Unexpected GET ' + url);
    }
  });
  const post = spyApi('POST').mockImplementation(async (url, options) => {
    if (url === reviews) return reply(snapshot);
    if (url === accountPath) {
      const body = (options as { body: { outcome: string } }).body;
      const returning = body.outcome === 'returned';
      return reply({
        from,
        until,
        eligible: 3,
        returned: 2,
        truncated: false,
        accounts: [
          {
            customer_id: 'sample',
            name: returning ? 'Returning account' : 'Missed account',
            first_at: from,
            period_from: '2026-12-07T00:00:00Z',
            period_until: '2026-12-14T00:00:00Z',
            return_at: returning ? until : undefined,
          },
        ],
      });
    }
    throw new Error('Unexpected POST ' + url);
  });
  function Screen() {
    const [reviewId, setReviewId] = useState<string>();
    return <ProductReleaseReviews scope={scope} reviewId={reviewId} onReview={setReviewId} />;
  }
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Screen />
    </QueryClientProvider>
  );
  const user = userEvent.setup();
  await user.selectOptions(screen.getByRole('combobox', { name: 'Review type' }), 'retention');
  await user.selectOptions(
    await screen.findByRole('combobox', { name: 'Published flag version' }),
    '2'
  );
  await user.selectOptions(screen.getByRole('combobox', { name: 'Feature flag' }), summary.flag);
  const saved = screen.getByRole('combobox', { name: 'Saved account retention report' });
  expect(within(saved).queryByRole('option', { name: 'User exports' })).toBeNull();
  await user.selectOptions(saved, report.key);
  await user.click(screen.getByRole('button', { name: 'Capture review' }));
  expect(post).toHaveBeenCalledWith(
    reviews,
    expect.objectContaining({
      body: { kind: 'retention', flag: summary.flag, config_version: 2, report_key: report.key },
    })
  );
  const table = await screen.findByRole('table', { name: 'Week-one retention by variant' });
  expect(within(table).getByText('2 of 3 returned')).toBeVisible();
  expect(within(table).getByText('66.7%')).toBeVisible();
  expect(
    within(screen.getByRole('region', { name: 'Pending cohorts' })).getByText('1 pending')
  ).toBeVisible();
  await user.click(within(table).getByRole('button', { name: 'View week-one accounts for new' }));
  const drawer = await screen.findByRole('dialog', { name: 'new · Week 1' });
  await waitFor(() => expect(within(drawer).getByText('Returning account')).toBeVisible());
  expect(within(drawer).getByRole('button', { name: 'Missed (1)' })).toBeVisible();
  await user.click(within(drawer).getByRole('button', { name: 'Missed (1)' }));
  await waitFor(() => expect(within(drawer).getByText('Missed account')).toBeVisible());
  expect(post).toHaveBeenCalledWith(
    accountPath,
    expect.objectContaining({
      params: { path: { slug: scope.slug, environment: scope.environment, review: summary.id } },
      body: { breakdown: 'new', outcome: 'missed' },
    })
  );
});
