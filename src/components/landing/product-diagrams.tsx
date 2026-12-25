export type ProductDiagramKind =
  'postgres' | 'cache' | 'dataApi' | 'aiGateway' | 'flags' | 'errors' | 'scenarios' | 'scans';

/** A labelled box in the Hosting figures' style. */
function Box({
  x,
  y,
  width,
  label,
  accent = false,
}: {
  x: number;
  y: number;
  width: number;
  label: string;
  accent?: boolean;
}) {
  return (
    <>
      <rect
        className={accent ? 'hosting-surface hosting-accent' : 'hosting-surface'}
        x={x}
        y={y}
        width={width}
        height="48"
        rx="7"
      />
      <text className="hosting-label" x={x + width / 2} y={y + 30}>
        {label}
      </text>
    </>
  );
}

function Note({ x, y, children }: { x: number; y: number; children: string }) {
  return (
    <text className="hosting-note" x={x} y={y}>
      {children}
    </text>
  );
}

/** A route and the animated signal that follows it. */
function Signal({ d }: { d: string }) {
  return (
    <>
      <path className="hosting-route" d={d} />
      <path className="hosting-signal hosting-draw" pathLength="1" d={d} />
    </>
  );
}

/**
 * Data, AI and release products, drawn in the Hosting figures' language
 * (`hosting-diagrams.tsx`, same classes and 420×210 frame). Explanatory
 * schematics: names and numbers are illustrations, not account data.
 */
export function ProductDiagram({ kind }: { kind: ProductDiagramKind }) {
  return (
    <svg viewBox="0 0 420 210" fill="none" aria-hidden="true" className="hosting-diagram">
      {kind === 'postgres' && (
        <>
          <path className="hosting-grid" d="M 0 177 H 420" />
          <path className="hosting-route" d="M 24 66 H 396" />
          {[24, 86, 148, 210, 272, 334, 396].map((x) => (
            <circle key={x} className="hosting-surface" cx={x} cy="66" r="6" />
          ))}
          <Note x={62} y={36}>
            7 days ago
          </Note>
          <Note x={388} y={36}>
            Now
          </Note>
          <Signal d="M 272 72 V 100 Q 272 128 244 128 H 230" />
          <circle className="hosting-surface hosting-accent" cx="272" cy="66" r="9" />
          <g className="hosting-arrive">
            <Box x={90} y={104} width={140} label="Copy" accent />
          </g>
          <Note x={210} y={200}>
            The original database stays as it is
          </Note>
        </>
      )}
      {kind === 'cache' && (
        <>
          <path className="hosting-grid" d="M 0 177 H 420" />
          <Box x={20} y={72} width={110} label="App" />
          <Signal d="M 130 90 H 268" />
          <path className="hosting-route hosting-return" d="M 268 104 H 130" />
          <path className="hosting-ink-accent" d="m 260 85 6 5 -6 5" />
          <Note x={199} y={76}>
            INCR visits
          </Note>
          <g className="hosting-arrive">
            <Box x={270} y={72} width={130} label="Cache" accent />
          </g>
          <Note x={335} y={146}>
            Private name
          </Note>
          <Note x={210} y={200}>
            Sleeps when idle, keeps its keys
          </Note>
        </>
      )}
      {kind === 'dataApi' && (
        <>
          <path className="hosting-grid" d="M 0 177 H 420" />
          <Box x={12} y={34} width={90} label="Alice" />
          <Box x={12} y={108} width={90} label="Bob" />
          <path className="hosting-route" d="M 102 58 H 168 M 102 132 H 168" />
          <rect className="hosting-boundary" x="168" y="30" width="84" height="132" rx="7" />
          <path className="hosting-ink-accent" d="m 199 58 7 7 13 -15" />
          <path className="hosting-ink" d="m 203 125 14 14 m 0 -14 -14 14" />
          <Note x={210} y={102}>
            Row rules
          </Note>
          <Signal d="M 252 58 H 296" />
          <g className="hosting-arrive">
            <Box x={296} y={34} width={114} label="Order" accent />
          </g>
          <Note x={353} y={110}>
            Alice’s row
          </Note>
          <Note x={210} y={200}>
            The database decides who sees a row
          </Note>
        </>
      )}
      {kind === 'aiGateway' && (
        <>
          <path className="hosting-grid" d="M 0 177 H 420" />
          <Box x={12} y={72} width={90} label="App" />
          <Signal d="M 102 96 H 150" />
          <rect
            className="hosting-surface hosting-accent"
            x="150"
            y="44"
            width="126"
            height="104"
            rx="7"
          />
          <text className="hosting-label" x="213" y="76">
            Limit
          </text>
          <path className="hosting-route" d="M 168 96 H 258" strokeWidth="8" />
          <path className="hosting-signal hosting-draw" pathLength="1" d="M 168 96 H 240" />
          <Note x={213} y={130}>
            Key kept here
          </Note>
          <path className="hosting-route" d="M 276 96 H 318" />
          <g className="hosting-arrive">
            <Box x={318} y={72} width={92} label="Model" />
          </g>
          <Note x={210} y={200}>
            Checked before the call is sent
          </Note>
        </>
      )}
      {kind === 'flags' && (
        <>
          <path className="hosting-grid" d="M 0 177 H 420" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((index) => (
            <circle
              key={index}
              className={index === 0 ? 'hosting-surface hosting-accent' : 'hosting-surface'}
              cx={34 + (index % 5) * 30}
              cy={78 + Math.floor(index / 5) * 34}
              r="10"
            />
          ))}
          <Note x={94} y={150}>
            10 customers
          </Note>
          <Signal d="M 34 68 C 40 30 200 44 270 44" />
          <path className="hosting-route" d="M 170 112 H 270" />
          <g className="hosting-arrive">
            <Box x={270} y={22} width={136} label="New" accent />
          </g>
          <Box x={270} y={94} width={136} label="Current" />
          <Note x={210} y={200}>
            One version of the app, two behaviors
          </Note>
        </>
      )}
      {kind === 'errors' && (
        <>
          <path
            className="hosting-grid"
            d="M 0 177 H 420 M 20 50 H 230 M 20 92 H 230 M 20 134 H 230"
          />
          <path className="hosting-route" d="M 20 130 H 118" />
          <path className="hosting-boundary" d="M 122 34 V 148" />
          <Signal d="M 118 130 C 136 130 138 58 160 56 H 230" />
          <Note x={122} y={24}>
            Release v3
          </Note>
          <path className="hosting-route" d="M 230 56 H 268" />
          <g className="hosting-arrive">
            <Box x={268} y={32} width={140} label="1 issue" accent />
          </g>
          <Note x={338} y={104}>
            GET /checkout
          </Note>
          <Note x={338} y={128}>
            60 failed
          </Note>
          <Note x={210} y={200}>
            Failures grouped, release named
          </Note>
        </>
      )}
      {kind === 'scenarios' && (
        <>
          <path className="hosting-grid" d="M 0 177 H 420" />
          <rect className="hosting-boundary" x="118" y="22" width="294" height="140" rx="7" />
          <Note x={56} y={62}>
            Order
          </Note>
          <Signal d="M 12 86 H 138" />
          <Box x={138} y={62} width={96} label="Shop" accent />
          <path className="hosting-route hosting-return" d="M 234 86 H 256 M 284 86 H 304" />
          <path className="hosting-ink" d="m 263 79 14 14 m 0 -14 -14 14" />
          <Box x={304} y={62} width={96} label="Stock" />
          <Note x={265} y={144}>
            Temporary copies
          </Note>
          <Note x={210} y={200}>
            What does the customer see?
          </Note>
        </>
      )}
      {kind === 'scans' && (
        <>
          <path className="hosting-grid" d="M 0 177 H 420" />
          <path className="hosting-surface" d="M 20 44 H 108 L 130 66 V 148 H 20 Z" />
          <path className="hosting-route" d="M 36 74 H 96 M 36 92 H 112 M 36 128 H 84" />
          <path className="hosting-ink-accent" d="M 36 110 H 112" strokeWidth="3" />
          <Signal d="M 130 96 H 196" />
          <circle className="hosting-surface hosting-accent" cx="218" cy="92" r="22" />
          <path className="hosting-ink-accent" d="M 234 108 L 248 122" />
          <path className="hosting-ink" d="m 211 85 14 14 m 0 -14 -14 14" />
          <path className="hosting-route hosting-return" d="M 254 96 H 300" />
          <rect className="hosting-boundary" x="300" y="68" width="106" height="56" rx="7" />
          <text className="hosting-label" x="353" y="102">
            Live
          </text>
          <Note x={218} y={52}>
            Key found
          </Note>
          <Note x={210} y={200}>
            The deploy stops, with file and line
          </Note>
        </>
      )}
    </svg>
  );
}
