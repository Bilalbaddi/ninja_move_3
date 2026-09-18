"use client";
// Ported from kriya-v3-main/src/components/isotropy/trend-line.tsx. Adapted: none.

export interface TrendLineProps {
  /** Oldest reading first. One entry means this is a first reading. */
  history: number[];
  colour: string;
  caption?: string;
}

/**
 * Longitudinal intelligence. With one reading there is nothing to plot, so the
 * empty state sells the second reading rather than apologising for the first.
 */
export default function TrendLine({ history, colour, caption }: TrendLineProps) {
  if (history.length < 2) {
    return (
      <div className="trend trend-empty">
        <div className="trend-k">Your history</div>
        <p className="trend-p">
          This is your <b>first reading</b> here. One reading is a number; the second turns it
          into a direction — and the direction is the whole point.
        </p>
        <div className="trend-dots">
          {[0, 1, 2, 3].map((i) => (
            <i key={i} style={i === 0 ? { background: colour } : undefined} />
          ))}
        </div>
        <span className="trend-cap">Retest in 7 days to start the line</span>
      </div>
    );
  }
  const min = Math.min(...history), max = Math.max(...history);
  const range = Math.max(6, max - min);
  const pt = (v: number, i: number) =>
    `${(i / (history.length - 1)) * 100},${100 - ((v - min) / range) * 100}`;
  const delta = history[history.length - 1] - history[0];
  return (
    <div className="trend">
      <div className="trend-h">
        <span className="trend-k">Your history</span>
        <span className="trend-d" style={{ color: delta >= 0 ? "var(--lp-good)" : "#FF8A6B" }}>
          {delta >= 0 ? "▲" : "▼"} {Math.abs(delta)} across {history.length} readings
        </span>
      </div>
      <svg className="trend-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={history.map(pt).join(" ")} fill="none" stroke={colour}
          strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        {history.map((v, i) => {
          const [x, y] = pt(v, i).split(",");
          return <circle key={i} cx={x} cy={y} r="2.6" fill={colour} />;
        })}
      </svg>
      <div className="trend-f">
        <span>{history.length} readings</span>
        <span>{caption ?? "last 90 days"}</span>
        <b style={{ color: colour }}>{history[history.length - 1]}</b>
      </div>
    </div>
  );
}
