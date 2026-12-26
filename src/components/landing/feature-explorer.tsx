import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'iconoir-react';
import { HostingDiagram, type HostingDiagramKind } from './hosting-diagrams';
import { ConnectedDiagram, type ConnectedDiagramKind } from './connected-diagrams';
import { ProductDiagram, type ProductDiagramKind } from './product-diagrams';
import './feature-explorer.css';

type Availability = 'Beta' | 'Preview';
type Diagram = 'deploy' | HostingDiagramKind | ConnectedDiagramKind | ProductDiagramKind;
interface Feature {
  id: string;
  title: string;
  description: string;
  availability?: Availability;
  diagram: Diagram;
  caption: string;
  doc?: string;
  /** The product page under `/features`. */
  page?: string;
}

const GROUPS: { title: string; features: Feature[] }[] = [
  {
    title: 'Hosting',
    features: [
      {
        id: 'source',
        title: 'Source deploys',
        description:
          'Take a commit from source to a running API. Follow the build and deployment together, through the CLI, API or console.',
        diagram: 'deploy',
        caption: 'An illustrated path from commit to running app.',
        doc: 'deploy-from-github',
        page: 'deployments',
      },
      {
        id: 'compute',
        title: 'Isolated compute',
        description:
          'Run your API inside its own Firecracker microVM. Bring your code and packages, within your plan’s runtime and resource limits.',
        diagram: 'compute',
        caption: 'Your app. Its own runtime boundary.',
        doc: 'runtime-node',
      },
      {
        id: 'scale',
        title: 'Scale to zero',
        description:
          'Let eligible idle applications park and wake when traffic returns. The first request waits for the wake; long-running workers have different lifecycle behavior.',
        diagram: 'scale',
        caption: 'Idle → wake → serve → park',
        doc: 'scale-to-zero',
        page: 'autoscaling',
      },
      {
        id: 'domains',
        title: 'Custom domains',
        description:
          'Put your API on your own domain. Verify DNS and follow certificate issuance in one place.',
        diagram: 'domain',
        caption: 'Your domain → your application',
        doc: 'custom-domains',
        page: 'custom-domains',
      },
      {
        id: 'logs',
        title: 'Logs',
        description:
          'Follow your app’s output as it happens, go back to an earlier hour and filter by level, from the CLI or the console.',
        diagram: 'logs',
        caption: 'Every line your app writes, live or later.',
        doc: 'logs',
        page: 'metrics-and-logs',
      },
      {
        id: 'secrets',
        title: 'Secrets & config',
        description:
          'Keep secrets out of your repository. Gregale seals stored values and injects them into your runtime as environment variables.',
        diagram: 'secrets',
        caption: 'Configuration outside your source.',
        doc: 'secrets',
        page: 'secrets-and-keys',
      },
      {
        id: 'previews',
        title: 'PR previews',
        description:
          'Review eligible GitHub pull requests at their own preview URLs. Previews update on push and have a separate allowance on your plan.',
        diagram: 'previews',
        caption: 'A separate preview, before the merge.',
        doc: 'preview-environments',
        page: 'pull-request-previews',
      },
      {
        id: 'objects',
        title: 'Object storage',
        description:
          'Store files in private, S3-compatible buckets outside your app’s runtime. Share them with signed URLs and use any S3 SDK.',
        diagram: 'objects',
        doc: 'object-storage',
        page: 'object-storage',
        caption: 'Object buckets, not persistent VM disks.',
      },
    ],
  },
  {
    title: 'Data & tools',
    features: [
      {
        id: 'postgres',
        title: 'Managed Postgres',
        description:
          'Add a PostgreSQL database with one command. Restore it to any second of the last 7 days, or test a migration on a copy. From the Hobby plan up.',
        diagram: 'postgres',
        caption: 'A restore makes a copy and leaves the original alone.',
        doc: 'postgres',
        page: 'managed-postgres',
      },
      {
        id: 'cache',
        title: 'Redis-compatible cache',
        description:
          'Keep sessions and counters in a private cache that works with your Redis library. It sleeps when nobody uses it. From the Hobby plan up.',
        availability: 'Beta',
        diagram: 'cache',
        caption: 'Reached by a private name, never from the internet.',
        doc: 'redis',
        page: 'redis-compatible-cache',
      },
      {
        id: 'data-api',
        title: 'Data API',
        description:
          'Read and write Postgres tables from the browser with supabase-js. Rules in the database decide which rows each user can see. From the Hobby plan up.',
        availability: 'Beta',
        diagram: 'dataApi',
        caption: 'Alice sees her order. Bob does not.',
        doc: 'data-api',
        page: 'data-api',
      },
      {
        id: 'ai-gateway',
        title: 'AI gateway',
        description:
          'Call OpenAI, Anthropic or Gemini without putting the key in your app. Set a daily limit for the app or for each user. From the Hobby plan up.',
        availability: 'Beta',
        diagram: 'aiGateway',
        caption: 'App → limit → model',
        doc: 'ai-gateway',
        page: 'ai-gateway',
      },
      {
        id: 'flags',
        title: 'Feature flags',
        description:
          'Turn a feature on for one customer, then for 10%, then for everyone. Turn it off on the next request, without a deploy.',
        availability: 'Beta',
        diagram: 'flags',
        caption: 'One customer in ten gets the new version.',
        doc: 'flags',
        page: 'feature-flags',
      },
      {
        id: 'errors',
        title: 'Errors & alerts',
        description:
          'Failed requests become one issue with the route and the release that caused it. Get an alert in Slack or PagerDuty. From the Hobby plan up.',
        availability: 'Beta',
        diagram: 'errors',
        caption: 'Errors went up after a release, and the issue says which.',
        doc: 'issues',
        page: 'error-tracking-and-logs',
      },
      {
        id: 'scenarios',
        title: 'Scenario tests',
        description:
          'Run temporary copies of your app and its services, break one of them on purpose and check what a customer would see.',
        availability: 'Beta',
        diagram: 'scenarios',
        caption: 'The stock service is down. The shop still answers.',
        doc: 'scenario-tests',
        page: 'scenario-tests',
      },
      {
        id: 'scans',
        title: 'Deploy scans',
        description:
          'Every deploy is checked for live credentials and known vulnerabilities. A key the scan recognizes stops the deploy.',
        availability: 'Beta',
        diagram: 'scans',
        caption: 'A live key in the source stops the deploy.',
        doc: 'deploy-scans',
        page: 'deploy-scans',
      },
    ],
  },
  {
    title: 'Work & releases',
    features: [
      {
        id: 'services',
        title: 'Service connections',
        description:
          'Declare your service dependencies. Gregale provides stable addresses, checks permitted callers and can wake parked dependencies on request.',
        diagram: 'services',
        caption: 'A declared caller reaches its dependency by name.',
        doc: 'internal-services',
        page: 'docker-compose-projects',
      },
      {
        id: 'schedule',
        title: 'Crons & delayed tasks',
        description:
          'Call a path on your app every night, or once in 30 minutes. A sleeping app wakes for it. Delayed tasks are in beta, from the Hobby plan up.',
        diagram: 'schedule',
        caption: 'A delayed task that fails is tried again.',
        doc: 'crons',
        page: 'scheduled-tasks',
      },
      {
        id: 'webhooks',
        title: 'Webhooks',
        description:
          'Receive webhooks from Stripe, GitHub or Shopify. Gregale checks the signature, stores the request and delivers it to your app. From the Hobby plan up.',
        availability: 'Beta',
        diagram: 'webhooks',
        caption: 'Check → store → deliver',
        doc: 'inbound-webhooks',
        page: 'durable-webhooks-and-workflows',
      },
      {
        id: 'realtime',
        title: 'Realtime',
        description:
          'Keep WebSocket and SSE clients connected while your app sleeps, and send them a message from any request. From the Hobby plan up.',
        availability: 'Beta',
        diagram: 'realtime',
        caption: 'Gregale holds the connection, not your app.',
        doc: 'realtime',
        page: 'realtime-scale-to-zero',
      },
      {
        id: 'workflows',
        title: 'Workflows',
        description:
          'Run a process in steps and wait days for an answer. Finished steps do not run again after a restart. From the Hobby plan up.',
        availability: 'Beta',
        diagram: 'workflows',
        caption: 'Run a step. Wait for a callback. Continue.',
        doc: 'code-workflows',
        page: 'durable-workflows',
      },
      {
        id: 'releases',
        title: 'Safe releases',
        description:
          'A new version starts with 1% of your requests. If it returns more errors than the old one, everyone goes back to the old one by itself.',
        availability: 'Beta',
        diagram: 'canary',
        caption: '1% → 10% → 50% → 100%, or back.',
        doc: 'rollouts-automatic-canary',
        page: 'database-rollbacks',
      },
    ],
  },
];

/** Decorative wiring, not a live system diagram or account data. */
function Wiring() {
  return (
    <svg className="feature-wiring" viewBox="0 0 1100 500" fill="none" aria-hidden="true">
      {Array.from({ length: 14 }, (_, index) => {
        const y = -60 + index * 48;
        return (
          <g key={index}>
            <path d={`M 405 ${y} C 590 ${y}, 630 252, 1090 252`} />
            <circle cx="405" cy={y} r="6" />
            <path d={`M 480 ${y + 18} C 645 ${y + 18}, 690 275, 1150 275`} />
          </g>
        );
      })}
      <circle cx="825" cy="252" r="165" />
      <circle cx="825" cy="252" r="210" />
    </svg>
  );
}

const CONNECTED: ReadonlySet<Diagram> = new Set([
  'services',
  'schedule',
  'webhooks',
  'realtime',
  'workflows',
  'canary',
]);

const PRODUCTS: ReadonlySet<Diagram> = new Set([
  'postgres',
  'cache',
  'dataApi',
  'aiGateway',
  'flags',
  'errors',
  'scenarios',
  'scans',
]);

function FeatureDiagram({ kind }: { kind: Diagram }) {
  if (kind === 'deploy') return <DeploymentDiagram />;
  if (CONNECTED.has(kind)) return <ConnectedDiagram kind={kind as ConnectedDiagramKind} />;
  if (PRODUCTS.has(kind)) return <ProductDiagram kind={kind as ProductDiagramKind} />;
  return <HostingDiagram kind={kind as HostingDiagramKind} />;
}

/** An illustrative deployment, never presented as live account activity. */
function DeploymentDiagram() {
  return (
    <svg viewBox="0 0 420 210" fill="none" aria-hidden="true" className="deployment-diagram">
      <path
        className="deployment-guide"
        d="M 0 178 H 420 M 58 26 V 188 M 210 26 V 188 M 362 26 V 188"
      />
      <path className="deployment-track" d="M 112 103 H 156 M 264 103 H 308" />
      <path
        className="deployment-transfer deployment-transfer-first"
        pathLength="1"
        d="M 112 103 H 156"
      />
      <path
        className="deployment-transfer deployment-transfer-second"
        pathLength="1"
        d="M 264 103 H 308"
      />
      <path className="deployment-arrow" d="m 148 99 4 4 -4 4 M 300 99 l 4 4 -4 4" />

      <g className="deployment-step">
        <rect x="4" y="48" width="108" height="110" rx="8" />
        <path d="M 48 73 V 97 Q 48 105 58 105 H 68 M 48 85 H 58 Q 68 85 68 77" />
        <circle cx="48" cy="73" r="4" />
        <circle cx="68" cy="73" r="4" />
        <circle cx="68" cy="105" r="4" />
        <text x="58" y="138">
          Commit
        </text>
      </g>
      <g className="deployment-step">
        <rect x="156" y="48" width="108" height="110" rx="8" />
        <path d="m 210 70 19 10 -19 10 -19 -10 Z M 191 90 l 19 10 19 -10 M 191 100 l 19 10 19 -10" />
        <text x="210" y="138">
          Build
        </text>
      </g>
      <g className="deployment-step deployment-runtime">
        <rect x="308" y="48" width="108" height="110" rx="8" />
        <rect x="344" y="71" width="36" height="36" rx="5" />
        <path d="m 353 89 6 6 12 -13" />
        <text x="362" y="138">
          Running
        </text>
      </g>
      <g className="deployment-labels">
        <text x="58" y="199">
          Repository
        </text>
        <text x="210" y="199">
          Image
        </text>
        <text x="362" y="199">
          Deployment
        </text>
      </g>
    </svg>
  );
}

function destination(key: string, current: number, length: number, step: number) {
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  if (key === 'ArrowRight') return (current + 1) % length;
  if (key === 'ArrowLeft') return (current - 1 + length) % length;
  if (key === 'ArrowDown') return (current + step) % length;
  if (key === 'ArrowUp') return (current - step + length) % length;
  return null;
}

export function FeatureExplorer() {
  const id = useId();
  const [selection, setSelection] = useState({ group: 0, feature: 0 });
  const [interacted, setInteracted] = useState(false);
  const [connection, setConnection] = useState('');
  const stageRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const categoryRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const featureRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const group = GROUPS[selection.group];
  const feature = group.features[selection.feature];
  const categoryId = `${id}-category-${selection.group}`;
  const panelId = `${id}-features`;
  const detailId = `${id}-detail`;
  const selectGroup = (index: number) => {
    setInteracted(true);
    setSelection({ group: index, feature: 0 });
  };
  const selectFeature = (index: number) => {
    setInteracted(true);
    setSelection({ ...selection, feature: index });
  };

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const tile = featureRefs.current[selection.feature];
    const detail = detailRef.current;
    if (!stage || !tile || !detail) return;
    const measure = () => {
      const bounds = stage.getBoundingClientRect();
      const start = tile.getBoundingClientRect();
      const end = detail.getBoundingClientRect();
      const x = start.right - bounds.left;
      const y = start.top + start.height / 2 - bounds.top;
      const targetX = end.left - bounds.left;
      const targetY = end.top + 40 - bounds.top;
      // On stacked layouts the diagram supplies the connection; no line crosses the text.
      setConnection(
        targetX > x
          ? `M ${x} ${y} C ${targetX - 24} ${y}, ${x + 24} ${targetY}, ${targetX} ${targetY}`
          : ''
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(tile);
    observer.observe(detail);
    return () => observer.disconnect();
  }, [selection]);

  const navigateCategory = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = destination(event.key, index, GROUPS.length, 1);
    if (next === null) return;
    event.preventDefault();
    selectGroup(next);
    categoryRefs.current[next]?.focus();
  };
  const navigateFeature = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = destination(event.key, index, group.features.length, 2);
    if (next === null) return;
    event.preventDefault();
    selectFeature(next);
    featureRefs.current[next]?.focus();
  };

  return (
    <section
      id="why"
      aria-labelledby={`${id}-title`}
      className="feature-explorer relative scroll-mt-24 border-t border-border"
    >
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="feature-explorer-heading">
          <h2
            id={`${id}-title`}
            className="max-w-[32rem] text-balance text-[36px] font-medium leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[46px]"
          >
            Explore the pieces of your backend.
          </h2>
          <p className="max-w-[24rem] text-base leading-relaxed text-muted-foreground">
            Start with hosting. Add a database, a cache or webhooks when you need them, in the same
            account.
          </p>
        </div>
        <div className="feature-categories" role="tablist" aria-label="Feature categories">
          {GROUPS.map((category, index) => (
            <button
              key={category.title}
              ref={(element) => {
                categoryRefs.current[index] = element;
              }}
              id={`${id}-category-${index}`}
              type="button"
              role="tab"
              aria-selected={selection.group === index}
              aria-controls={panelId}
              tabIndex={selection.group === index ? 0 : -1}
              onClick={() => selectGroup(index)}
              onKeyDown={(event) => navigateCategory(event, index)}
            >
              <span>{category.title}</span>
            </button>
          ))}
        </div>
        <div
          ref={stageRef}
          id={panelId}
          role="tabpanel"
          aria-labelledby={categoryId}
          className="feature-stage"
        >
          <Wiring />
          <svg className="feature-connection" aria-hidden="true">
            <path key={feature.id} d={connection} pathLength="1" data-animate={interacted} />
          </svg>
          <div className="feature-selector" role="tablist" aria-label="Features">
            {group.features.map((item, index) => (
              <button
                key={item.id}
                ref={(element) => {
                  featureRefs.current[index] = element;
                }}
                id={`${id}-${item.id}`}
                type="button"
                role="tab"
                aria-selected={selection.feature === index}
                aria-controls={detailId}
                tabIndex={selection.feature === index ? 0 : -1}
                onClick={() => selectFeature(index)}
                onKeyDown={(event) => navigateFeature(event, index)}
                className="feature-choice"
              >
                <span className="feature-choice-heading">
                  <span>{item.title}</span>
                  <span className="feature-number" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </span>
                <ArrowRight className="feature-choice-arrow" aria-hidden="true" />
              </button>
            ))}
          </div>
          <div
            ref={detailRef}
            id={detailId}
            role="tabpanel"
            aria-labelledby={`${id}-${feature.id}`}
            tabIndex={0}
            className="feature-detail"
          >
            <div key={feature.id} className="feature-detail-content" data-animate={interacted}>
              <div className="feature-detail-top">
                <span className="feature-number" aria-hidden="true">
                  {String(selection.feature + 1).padStart(2, '0')}
                </span>
                {feature.availability && (
                  <span className="feature-availability" data-availability={feature.availability}>
                    {feature.availability}
                  </span>
                )}
              </div>
              <h3>{feature.title}</h3>
              <p className="feature-description">{feature.description}</p>
              <div className="feature-illustration">
                <FeatureDiagram kind={feature.diagram} />
                <p>{feature.caption}</p>
              </div>
              <div className="flex flex-wrap gap-x-6">
                {feature.page && (
                  <Link
                    to="/features/$slug"
                    params={{ slug: feature.page }}
                    className="feature-guide"
                  >
                    See how it works <ArrowRight aria-hidden="true" />
                  </Link>
                )}
                {feature.doc && (
                  <Link to="/docs/$slug" params={{ slug: feature.doc }} className="feature-guide">
                    Read the guide <ArrowRight aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
