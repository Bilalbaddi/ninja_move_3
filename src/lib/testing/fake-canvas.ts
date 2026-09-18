/**
 * fake-canvas.ts — shared synthetic-trace test harness (Section 8.1).
 *
 * A permissive stand-in for CanvasRenderingContext2D so a game's activity/
 * calibration engine can be driven in a plain test environment without a
 * real <canvas>. Every drawing call is a no-op; every settable property is
 * writable. Deliberately untyped against the real DOM interface (games only
 * ever call a small, stable subset of it) — cast at the call site.
 */
export function createFakeCanvasContext(): CanvasRenderingContext2D {
  const noop = () => {};
  const ctx: Record<string, unknown> = {
    save: noop, restore: noop,
    beginPath: noop, closePath: noop,
    moveTo: noop, lineTo: noop, arc: noop, arcTo: noop, roundRect: noop,
    fill: noop, stroke: noop, clearRect: noop, fillRect: noop,
    fillText: noop, measureText: () => ({ width: 0 }),
    scale: noop, translate: noop, rotate: noop, setLineDash: noop,
    strokeStyle: '', fillStyle: '', lineWidth: 0, lineCap: 'butt',
    font: '', textAlign: 'left', textBaseline: 'alphabetic',
    globalAlpha: 1, shadowColor: '', shadowBlur: 0,
  };
  return ctx as unknown as CanvasRenderingContext2D;
}
