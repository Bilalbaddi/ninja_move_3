/**
 * Ayu-theme brand pieces: the four-petal mark, the lockup, and the soft wave
 * lines that run under the hero. Server-safe (no hooks).
 */
import React from 'react';

/** Four curved petals turning about the centre, teal into blue. */
export function AyuMark({ size = 34, id = 'ayu-mark' }: { size?: number; id?: string }): React.ReactElement {
  // One petal, pointing up from the centre with a slight clockwise sweep.
  const petal = 'M50 50 C 30 40, 30 16, 50 4 C 66 14, 68 36, 50 50 Z';
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#19D3AE" />
          <stop offset="1" stopColor="#13A6C9" />
        </linearGradient>
        <linearGradient id={`${id}-b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22B7E8" />
          <stop offset="1" stopColor="#1A6FE0" />
        </linearGradient>
      </defs>
      <g>
        <path d={petal} fill={`url(#${id}-a)`} />
        <path d={petal} fill={`url(#${id}-b)`} transform="rotate(90 50 50)" />
        <path d={petal} fill={`url(#${id}-b)`} transform="rotate(180 50 50)" opacity=".92" />
        <path d={petal} fill={`url(#${id}-a)`} transform="rotate(270 50 50)" opacity=".92" />
      </g>
    </svg>
  );
}

/** Mark + "Ayu Plus". */
export function AyuLockup({ size = 'md' }: { size?: 'sm' | 'md' }): React.ReactElement {
  const s = size === 'sm' ? 26 : 32;
  return (
    <span className="ayu-lockup">
      <AyuMark size={s} id={`ayu-lock-${size}`} />
      <span className="ayu-lockup-word" style={{ fontSize: size === 'sm' ? 18 : 21 }}>
        Ayu <b>Plus</b>
      </span>
    </span>
  );
}

/** The flowing hairlines across the bottom of the hero. */
export function AyuWaves({ className = '' }: { className?: string }): React.ReactElement {
  const lines = [
    { d: 'M0 120 C 240 60, 420 170, 720 110 S 1180 50, 1440 120', o: 0.55, w: 1.4 },
    { d: 'M0 140 C 260 90, 460 190, 760 130 S 1200 80, 1440 150', o: 0.4, w: 1.2 },
    { d: 'M0 100 C 300 150, 520 40, 820 100 S 1240 160, 1440 90', o: 0.35, w: 1.1 },
    { d: 'M0 165 C 220 130, 520 205, 800 160 S 1220 120, 1440 175', o: 0.28, w: 1 },
    { d: 'M0 80 C 280 110, 600 30, 900 80 S 1260 120, 1440 70', o: 0.22, w: 1 },
  ];
  return (
    <svg
      className={`ayu-waves ${className}`}
      viewBox="0 0 1440 220"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="ayu-wave-g" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#4FD8C4" />
          <stop offset=".5" stopColor="#7CC3F0" />
          <stop offset="1" stopColor="#9DB8F5" />
        </linearGradient>
      </defs>
      {lines.map((l, i) => (
        <path
          key={i}
          d={l.d}
          fill="none"
          stroke="url(#ayu-wave-g)"
          strokeWidth={l.w}
          opacity={l.o}
          className={`ayu-wave ayu-wave-${i}`}
        />
      ))}
    </svg>
  );
}

/** Light-theme colour for each movement area. */
export const AYU_AREA_COLOUR: Readonly<Record<string, string>> = Object.freeze({
  Balance: '#1E88E5',
  Mobility: '#0FAE94',
  Reflex: '#7B5CF0',
  Flexibility: '#E59A00',
  Strength: '#F0643F',
  Endurance: '#E0457B',
  Posture: '#5B7A9E',
});

export function areaColour(area: string): string {
  return AYU_AREA_COLOUR[area] ?? '#1E88E5';
}

/** Seconds as a card prints them: "45 sec", "2 min", "2½ min". */
export function ayuSecs(secs: number): string {
  if (secs < 60) return `${secs} sec`;
  const m = secs / 60;
  const whole = Math.floor(m);
  const frac = m - whole;
  if (frac < 0.25) return `${whole} min`;
  if (frac < 0.75) return `${whole}½ min`;
  return `${whole + 1} min`;
}

/** "2–3 min", "45 sec", "1–2½ min". */
export function ayuSecsRange(min: number, max: number): string {
  const a = ayuSecs(min);
  const b = ayuSecs(max);
  if (a === b) return a;
  if (a.endsWith(' min') && b.endsWith(' min')) return `${a.replace(' min', '')}–${b}`;
  return `${a} – ${b}`;
}
