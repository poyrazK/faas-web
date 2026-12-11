import { createFileRoute } from '@tanstack/react-router';
import { StatusHeader, StatusOverview, StatusUnavailable } from '@/components/status/status-page';
import { usePublicStatus } from '@/lib/api/status';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/status/')({
  component: StatusRoute,
  head: () =>
    pageHead({
      title: 'System Status & Uptime',
      description:
        'Current Gregale platform status for each service, upcoming maintenance windows, and past incidents with their full timelines.',
    }),
});

function StatusRoute() {
  const query = usePublicStatus();
  if (!query.data && query.isError) return <StatusUnavailable />;
  if (!query.data) return <StatusLoading />;
  return (
    <StatusOverview
      snapshot={query.data}
      updatesDelayed={query.isError || query.data.data_status !== 'fresh'}
    />
  );
}

function StatusLoading() {
  const capabilities = [
    {
      name: 'API & Console',
      detail: 'Control plane REST API, dashboard sessions, authentication, and CLI token exchange.',
    },
    {
      name: 'Deployments',
      detail:
        'Source cloning, container image builds, canary traffic shifts, and release rollbacks.',
    },
    {
      name: 'App execution',
      detail:
        'Firecracker microVM scheduling, cold-start wakeups, and managed PostgreSQL clusters.',
    },
    {
      name: 'Networking',
      detail: 'Edge proxy routing, custom domain TLS certificates, rate limits, and internal DNS.',
    },
    {
      name: 'Observability',
      detail:
        'Live log streaming, Prometheus-backed metrics, distributed traces, and alert delivery.',
    },
  ];
  return (
    <div className="status-shell">
      <StatusHeader />
      <main className="status-main status-unavailable" aria-busy="true">
        <p className="status-kicker">Current platform status</p>
        <h1>Checking current status</h1>
        <p>
          Loading capability health, recent incidents, and the latest service indicators from the
          Gregale control plane. Live availability metrics refresh automatically as soon as the
          status snapshot arrives.
        </p>
        <section className="status-section" aria-labelledby="loading-capabilities">
          <div className="status-section-heading">
            <p>Current scope</p>
            <h2 id="loading-capabilities">Platform capabilities</h2>
          </div>
          <div className="status-ledger">
            {capabilities.map((capability) => (
              <article className="status-capability" key={capability.name}>
                <h3>{capability.name}</h3>
                <p>{capability.detail}</p>
                <p className="status-empty">Status data is loading.</p>
              </article>
            ))}
          </div>
        </section>
        <section className="status-section" aria-labelledby="loading-reporting">
          <div className="status-section-heading">
            <p>Availability &amp; incidents</p>
            <h2 id="loading-reporting">How Gregale reports uptime</h2>
          </div>
          <p>
            Each core platform capability above is monitored continuously against synthetic API,
            build, microVM wake, and edge-routing probes. Planned maintenance windows and resolved
            or active incident timelines appear here with start times, affected services, and root
            cause notes. Machine-readable SLO figures are also published at{' '}
            <a href="/status/slo.json">/status/slo.json</a>, and customers can review platform
            documentation at <a href="/docs">/docs</a> or reach support at{' '}
            <a href="/contact">/contact</a>.
          </p>
        </section>
      </main>
    </div>
  );
}
