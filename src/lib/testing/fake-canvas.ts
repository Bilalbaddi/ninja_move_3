/**
 * fake-canvas.ts — shared synthetic-trace test harness (Section 8.1).
 *
 * A permissive stand-in for CanvasRenderingContext2D so a game's activity/
 * calibration engine can be driven in a plain test environment without a
 * real <canvas>. Every drawing call is a no-op; every settable property is
 * writable. Deliberately untyped against the real DOM interface (games only
 * ever call a small, stable subset of it) — cast at the call site.
 */
/** A permissive stand-in for CanvasGradient — `addColorStop` is a no-op, same
 *  as every other drawing call on the fake context (Phase 2 addition, needed
 *  by zanskar-ice-crossing's ui.ts, which draws its hip line with a real
 *  linear gradient; backward-compatible — every existing caller that never
 *  touches gradients is unaffected). */
function _fakeGradient(): CanvasGradient {
  return { addColorStop: () => {} } as unknown as CanvasGradient;
}

export function createFakeCanvasContext(): CanvasRenderingContext2D {
  const noop = () => {};
  const ctx: Record<string, unknown> = {
    save: noop, restore: noop,
    beginPath: noop, closePath: noop,
    moveTo: noop, lineTo: noop, arc: noop, ellipse: noop, quadraticCurveTo: noop, bezierCurveTo: noop, arcTo: noop, roundRect: noop,
    fill: noop, stroke: noop, clearRect: noop, fillRect: noop,
    fillText: noop, strokeText: noop, rect: noop, clip: noop, strokeRect: noop, measureText: () => ({ width: 0 }),
    scale: noop, translate: noop, rotate: noop, setLineDash: noop,
    createLinearGradient: () => _fakeGradient(),
    createRadialGradient: () => _fakeGradient(),
    strokeStyle: '', fillStyle: '', lineWidth: 0, lineCap: 'butt',
    font: '', textAlign: 'left', textBaseline: 'alphabetic',
    lineJoin: 'miter', globalAlpha: 1, shadowColor: '', shadowBlur: 0,
  };
  return ctx as unknown as CanvasRenderingContext2D;
}
