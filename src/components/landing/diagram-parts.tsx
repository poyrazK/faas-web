/** A labelled box in the Hosting figures' style. */
export function Box({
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

export function Note({ x, y, children }: { x: number; y: number; children: string }) {
  return (
    <text className="hosting-note" x={x} y={y}>
      {children}
    </text>
  );
}

/** A route and the animated signal that follows it. */
export function Signal({ d }: { d: string }) {
  return (
    <>
      <path className="hosting-route" d={d} />
      <path className="hosting-signal hosting-draw" pathLength="1" d={d} />
    </>
  );
}
