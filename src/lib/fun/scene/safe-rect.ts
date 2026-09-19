/**
 * safe-rect.ts — where the painted world is allowed to draw.
 *
 * The scene may only use the top band, the bottom band and the two side strips,
 * and never the declared HUD regions (imported from `hud-regions.ts`, so a move
 * there is a move here) nor the centre region where the cue flash lives.
 * `buildSafeCells` turns that into a list of disjoint allowed rectangles once per
 * resize; the renderer clips to them and `rectWithinCells` lets a test prove no
 * scene element leaves them.
 *
 * Two tiers, both asserted by tests:
 *  - elements (silhouettes, sprites, the goal, cosmetics) are clipped to the safe
 *    cells: bands and strips minus every HUD region and the centre.
 *  - atmosphere (the sky wash, alpha <= ATMOSPHERE_MAX_ALPHA) is clipped to the
 *    bands only. It has no edges, and punching rectangular holes in a soft wash
 *    behind HUD chips would draw exactly the boxes the patient should not notice.
 */
import type { NRect } from './types';
import {
  HUD_REF_WIDTH, HUD_REF_HEIGHT, PAUSE_REGION, HUD_TOP_CENTRE, HUD_TOP_RIGHT, HUD_ROW2_LEFT,
  HUD_ROW2_RIGHT, HUD_BOTTOM_LEFT, HUD_BOTTOM_RIGHT, HUD_MUTE, HUD_DISCLAIMER, MESSAGE_REGION,
  type HudRect,
} from '@/lib/game/hud-regions';

/** Top band: from the screen top down to just above the message slot. */
export const TOP_BAND_END = 0.246;
/** Bottom band: the lowest 34 % of the screen. */
export const BOTTOM_BAND_START = 0.66;
/** Side strips (each) as a fraction of the width. */
export const EDGE_STRIP = 0.14;

/** The centre region the cue flash and the message slot own. Nothing of the scene enters it. */
export const CENTRE_CUE: NRect = { x: EDGE_STRIP, y: TOP_BAND_END, w: 1 - 2 * EDGE_STRIP, h: BOTTOM_BAND_START - TOP_BAND_END };

/** Alpha ceilings, asserted by tests. */
export const BACKDROP_MAX_ALPHA = 0.55;
export const ATMOSPHERE_MAX_ALPHA = 0.35;

/**
 * World-owned HUD elements that hold a place on screen but are not in hud-regions.ts:
 * the body map (bottom-left) and the collect tally (row 2, right — inside HUD_ROW2_RIGHT).
 * The range arc is drawn on the canvas beside the joint and the caption sits in the
 * centre region, so neither needs a fixed slot.
 */
export const SCENE_HUD_EXTRA: readonly HudRect[] = [
  { id: 'body-map', x: 12, y: HUD_REF_HEIGHT - 24 - 112, w: 232, h: 112 },
  { id: 'collect-tally', x: HUD_REF_WIDTH - 12 - 132, y: HUD_ROW2_RIGHT.y, w: 132, h: 48 },
];

/** Where a collectible lands: the tally icon's centre, in reference CSS px. */
export const COLLECT_TARGET_PX = { x: HUD_REF_WIDTH - 12 - 132 + 24, y: HUD_ROW2_RIGHT.y + 24 } as const;

/** Every HUD region the scene keeps clear of, in reference-viewport CSS px. */
export const SCENE_KEEP_OUT_HUD: readonly HudRect[] = [
  PAUSE_REGION, HUD_TOP_CENTRE, HUD_TOP_RIGHT, HUD_ROW2_LEFT, HUD_ROW2_RIGHT,
  HUD_BOTTOM_LEFT, HUD_BOTTOM_RIGHT, HUD_MUTE, HUD_DISCLAIMER, ...SCENE_HUD_EXTRA,
];

/** The message slot sits *below* the top band; exported so a test can prove the band stops above it. */
export const MESSAGE_SLOT_TOP = MESSAGE_REGION.y / HUD_REF_HEIGHT;

function toNorm(r: HudRect, mirrored: boolean): NRect {
  const x = r.x / HUD_REF_WIDTH;
  const w = r.w / HUD_REF_WIDTH;
  return { x: mirrored ? 1 - x - w : x, y: r.y / HUD_REF_HEIGHT, w, h: r.h / HUD_REF_HEIGHT };
}

/** The keep-out list in canvas-normalised space. The canvas is CSS-mirrored, so screen x is flipped. */
export function keepOutRects(mirrored: boolean): NRect[] {
  const out: NRect[] = SCENE_KEEP_OUT_HUD.map((r) => toNorm(r, mirrored));
  out.push(CENTRE_CUE);
  return out;
}

/** Where a screen-space HUD point lands on the (possibly mirrored) canvas, normalised. */
export function screenPointToCanvas(xPx: number, yPx: number, mirrored: boolean): { x: number; y: number } {
  const x = xPx / HUD_REF_WIDTH;
  return { x: mirrored ? 1 - x : x, y: yPx / HUD_REF_HEIGHT };
}

export function rectsIntersect(a: NRect, b: NRect): boolean {
  return a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.h - 1e-9 && b.y < a.y + a.h - 1e-9;
}

function insideBands(cell: NRect): boolean {
  const cy = cell.y + cell.h / 2;
  const cx = cell.x + cell.w / 2;
  return cy <= TOP_BAND_END || cy >= BOTTOM_BAND_START || cx <= EDGE_STRIP || cx >= 1 - EDGE_STRIP;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/**
 * Splits the canvas along every keep-out edge and band edge, then keeps the
 * cells that are inside a band/strip and touch no keep-out. Cells are disjoint,
 * so the renderer can clip to their union with the non-zero rule.
 */
export function buildSafeCells(mirrored: boolean): NRect[] {
  const keep = keepOutRects(mirrored);
  const xs = new Set<number>([0, 1, EDGE_STRIP, 1 - EDGE_STRIP]);
  const ys = new Set<number>([0, 1, TOP_BAND_END, BOTTOM_BAND_START]);
  for (const k of keep) {
    xs.add(clamp01(k.x)); xs.add(clamp01(k.x + k.w));
    ys.add(clamp01(k.y)); ys.add(clamp01(k.y + k.h));
  }
  const xa = Array.from(xs).sort((a, b) => a - b);
  const ya = Array.from(ys).sort((a, b) => a - b);
  const cells: NRect[] = [];
  for (let j = 0; j < ya.length - 1; j++) {
    for (let i = 0; i < xa.length - 1; i++) {
      const cell: NRect = { x: xa[i], y: ya[j], w: xa[i + 1] - xa[i], h: ya[j + 1] - ya[j] };
      if (cell.w <= 1e-6 || cell.h <= 1e-6) continue;
      if (!insideBands(cell)) continue;
      if (keep.some((k) => rectsIntersect(cell, k))) continue;
      cells.push(cell);
    }
  }
  return cells;
}

/** The two bands, for atmosphere (which may sit under HUD chips, never in the centre). */
export function buildBandCells(): NRect[] {
  return [
    { x: 0, y: 0, w: 1, h: TOP_BAND_END },
    { x: 0, y: BOTTOM_BAND_START, w: 1, h: 1 - BOTTOM_BAND_START },
  ];
}

/** True when `r` lies wholly inside the union of `cells` (cells are disjoint, so areas add). */
export function rectWithinCells(r: NRect, cells: readonly NRect[]): boolean {
  let area = 0;
  for (const c of cells) {
    const x0 = Math.max(r.x, c.x); const y0 = Math.max(r.y, c.y);
    const x1 = Math.min(r.x + r.w, c.x + c.w); const y1 = Math.min(r.y + r.h, c.y + c.h);
    if (x1 > x0 && y1 > y0) area += (x1 - x0) * (y1 - y0);
  }
  return area >= r.w * r.h - 1e-6;
}

/** Throws with the element's name when it touches a keep-out. */
export function assertRectSafe(r: NRect, mirrored: boolean, name: string): void {
  for (const k of keepOutRects(mirrored)) {
    if (rectsIntersect(r, k)) throw new Error(`scene element "${name}" intersects a keep-out region`);
  }
}
