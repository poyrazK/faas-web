import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'iconoir-react';
import { HostingDiagram, type HostingDiagramKind } from './hosting-diagrams';
import { ConnectedDiagram, type ConnectedDiagramKind } from './connected-diagrams';
import { ProductDiagram, type ProductDiagramKind } from './product-diagrams';
import { GROUPS, type Diagram } from './feature-groups';
import './feature-explorer.css';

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

/** The commands that run a product, with their comments set back. */
function CommandSample({ code }: { code: string }) {
  return (
    <pre className="feature-code">
      <code>
        {code.split('\n').map((text, index) => (
          <span key={index} data-comment={/^(#|--) /.test(text) || undefined}>
            {text}
            {'\n'}
          </span>
        ))}
      </code>
    </pre>
  );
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
  // The detail sits below every tile on a phone and can be above the lower tiles on wider
  // screens, so choosing a product has to bring its start into view.
  const revealDetail = (animated: boolean) => {
    const detail = detailRef.current;
    if (!detail) return;
    const { top } = detail.getBoundingClientRect();
    if (top >= 0 && top <= window.innerHeight - 160) return;
    const smooth = animated && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    detail.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' });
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
    // No animation: a held arrow key would queue one scroll after another.
    revealDetail(false);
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
          <div className="max-w-[24rem]">
            <p className="text-base leading-relaxed text-muted-foreground">
              Start with hosting. Add a database, a cache or webhooks when you need them, in the
              same account.
            </p>
            <Link
              to="/features"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand underline-offset-4 hover:underline"
            >
              See the full list
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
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
                aria-label={item.title}
                aria-describedby={`${id}-${item.id}-line`}
                aria-selected={selection.feature === index}
                aria-controls={detailId}
                tabIndex={selection.feature === index ? 0 : -1}
                onClick={() => {
                  selectFeature(index);
                  revealDetail(true);
                }}
                onKeyDown={(event) => navigateFeature(event, index)}
                className="feature-choice"
              >
                <span className="feature-choice-heading">
                  <span>{item.title}</span>
                  <span className="feature-number" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </span>
                <span id={`${id}-${item.id}-line`} className="feature-choice-line">
                  {item.line}
                </span>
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
              </div>
              <h3>{feature.title}</h3>
              <p className="feature-description">{feature.description}</p>
              <div className="feature-illustration">
                {feature.code !== undefined ? (
                  <CommandSample code={feature.code} />
                ) : (
                  <FeatureDiagram kind={feature.diagram} />
                )}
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
                {feature.hub && (
                  <Link to={feature.hub} className="feature-guide">
                    Pick your agent <ArrowRight aria-hidden="true" />
                  </Link>
                )}
                {feature.doc && (
                  <Link
                    to="/docs/$slug"
                    params={{ slug: feature.doc }}
                    hash={feature.section}
                    className="feature-guide"
                  >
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
