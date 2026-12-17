// Ported from kriya-v3-main/src/lib/game/hud-regions.ts. Adapted: none.
/**
 * hud-regions — the playing layer's HUD is a set of RESERVED regions, not a
 * race for coordinates (Phase 2D, ADR-184).
 *
 * ── THE DEFECT THIS FILE EXISTS TO MAKE IMPOSSIBLE ──
 *
 * The pause button was given `absolute top-3 left-3` and every one of the
 * twelve had already put something there: a level chip in the ninja layers, a
 * milestone/act cluster in the runner, a timer card in the balance layer. The
 * result on a phone was a chip reading "…DER" with its left half under a 72 px
 * button. Nothing was wrong with either component on its own — they had simply
 * never been introduced, because a Tailwind position class is a private
 * decision that reads like a public one.
 *
 * So the corners are named here, once, and the components read their position
 * out of this file. That is what makes `tests/isotropy/hud-layout.test.ts`
 * meaningful: if a layer went back to hardcoding `top-4 left-4`, the geometry
 * asserted here would be a description of something no longer true — so the
 * test asserts BOTH the arithmetic below AND that no playing-layer source
 * hardcodes a top-left corner.
 *
 * ── WHY A REFERENCE VIEWPORT AND NOT REAL LAYOUT ──
 *
 * The suite is node-only (see `vitest.config.ts`): there is no DOM to measure
 * and no JSX transform to render through. Measuring is therefore not on the
 * table, and "assert it by eye on a phone" is what shipped this defect. A
 * declared geometry at the design viewport — 375 x 812, the primary target —
 * is the strongest statement that can actually be checked, and it is checked
 * for all twelve rather than for the two someone happened to open.
 *
 * The numbers are CSS pixels at that viewport, before safe-area insets. An
 * inset pushes the whole top band down together, so it cannot introduce an
 * overlap the untranslated geometry does not already have.
 */

/** The design viewport every region below is stated at. */
export const HUD_REF_WIDTH = 375;
export const HUD_REF_HEIGHT = 812;

/** An axis-aligned box in reference-viewport CSS pixels. */
export interface HudRect {
  /** Human-readable name, quoted by the layout test when it fails. */
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * A BAND: a named area that holds more than one element (ADR-193, gate A6).
 *
 * ── THE DEFECT THIS ADDS, ONE LEVEL DOWN FROM THE ONE ABOVE ──
 *
 * `HUD_TOP_RIGHT` was declared as a single rect documented as holding "score,
 * AND the exit control". Two components therefore shared one declared box, and
 * a walker found them overlapping on six of the nine ninja rungs:
 *
 *     button[aria-label="Exit game"] x p "SCORE"     32 x 11 px
 *     button[aria-label="Exit game"] x p "<value>"   11 x 20 px
 *
 * The layout test could not fail on it. It compares DECLARED rects pairwise,
 * and there was only one rect there to compare — so its answer was true and
 * useless. That is precisely the defect this file exists to prevent, moved
 * inside one of its own regions, and a guard that cannot fail on a real
 * collision is worse than no guard because it is trusted.
 *
 * So a region that holds more than one thing now says so. Its `members` are
 * the real elements; the band's own rect is the envelope they must stay
 * inside. `tests/isotropy/hud-and-detour.test.ts` compares LEAVES, so two
 * elements inside one band are checked against each other exactly as two
 * elements in different corners always were.
 *
 * A region with ONE element stays a plain `HudRect`. Bands are for the case
 * that caused this — "these two must not overlap even though both live
 * top-right" — and inventing a band for every corner would be ceremony.
 */
export interface HudBand extends HudRect {
  readonly members: readonly HudRect[];
}

/** Whether a declared region holds other elements rather than being one. */
export function isHudBand(r: HudRect): r is HudBand {
  return Array.isArray((r as HudBand).members);
}

/**
 * Every real element a declared region stands for.
 *
 * A band expands to its members (recursively); anything else is itself. This
 * is what a geometry check must walk: comparing bands would compare envelopes
 * and miss a collision inside one, which is the whole of the defect above.
 */
export function leafRegions(r: HudRect): readonly HudRect[] {
  return isHudBand(r) ? r.members.flatMap(leafRegions) : [r];
}

/** Screen-edge inset shared by every corner element. */
export const HUD_EDGE_PX = 12;

/**
 * Pause button edge length.
 *
 * `pause-button.tsx` re-exports this as `SIZE_PX` so the two cannot drift: the
 * button's size IS the region's size, and ADR-175 fixes it at 72 for a player
 * standing three metres from a propped phone. An overlap is fixed by moving
 * the other element, never by shrinking this one.
 */
export const PAUSE_SIZE_PX = 72;

/**
 * The one region no other element may enter.
 *
 * Top-left, because top-right is the exit and distance is the only protection
 * this flow has against a mis-tap that quits a run (ADR-182).
 */
export const PAUSE_REGION: HudRect = {
  id: 'pause',
  x: HUD_EDGE_PX,
  y: HUD_EDGE_PX,
  w: PAUSE_SIZE_PX,
  h: PAUSE_SIZE_PX,
};

/** Breathing room between two regions that sit next to each other. */
export const HUD_GUTTER_PX = 8;

/**
 * The first y a LEFT-aligned HUD element may occupy — under the pause button.
 *
 * Every activity's top-left chip cluster starts here instead of at the screen
 * edge. It is a second row, not a squeeze: the chips keep their size and their
 * corner, they simply begin below the control that was put on top of them.
 */
export const HUD_ROW2_TOP_PX = PAUSE_REGION.y + PAUSE_REGION.h + HUD_GUTTER_PX;

/** `HUD_ROW2_TOP_PX` as a CSS value that also carries the notch inset. */
export const HUD_ROW2_TOP_CSS = `calc(${HUD_ROW2_TOP_PX}px + env(safe-area-inset-top, 0px))`;

/**
 * Height reserved for row 2 before the message slot may begin.
 *
 * Set by the TALLEST row-2 element across the twelve — Humanstand's HUD is a
 * single glass bar carrying Breaches, Timer and Max Sway, and it is about
 * 100 px on a phone. Sizing this to the chip clusters instead and letting the
 * bar spill would reintroduce exactly the class of overlap this file exists to
 * prevent, one row lower down.
 */
export const HUD_ROW2_HEIGHT_PX = 100;

/**
 * THE MESSAGE SLOT — one region, one message, arbitrated by tier.
 *
 * It begins below row 2, centred and full-width, because the tier-1 message
 * ("Step back into frame") has to be legible to someone who has walked out of
 * shot, and the tier-2 action cue is the largest type on the screen. See
 * `game-message.ts` for the arbitration and `game-message-slot.tsx` for the
 * rendering.
 */
export const MESSAGE_REGION: HudRect = {
  id: 'message',
  x: HUD_EDGE_PX,
  y: HUD_ROW2_TOP_PX + HUD_ROW2_HEIGHT_PX + HUD_GUTTER_PX,
  w: HUD_REF_WIDTH - HUD_EDGE_PX * 2,
  h: 176,
};

/** `MESSAGE_REGION.y` as a CSS value carrying the notch inset. */
export const MESSAGE_TOP_CSS = `calc(${MESSAGE_REGION.y}px + env(safe-area-inset-top, 0px))`;

/** The first y an element BELOW the message slot may occupy. */
export const HUD_BELOW_MESSAGE_PX = MESSAGE_REGION.y + MESSAGE_REGION.h + HUD_GUTTER_PX;

/** `HUD_BELOW_MESSAGE_PX` as a CSS value, measured from the BOTTOM edge. */
export const HUD_BELOW_MESSAGE_BOTTOM_CSS = `calc(${
  HUD_REF_HEIGHT - HUD_BELOW_MESSAGE_PX
}px - env(safe-area-inset-bottom, 0px))`;

/** True when two regions share at least one pixel. Touching edges do not count. */
export function intersects(a: HudRect, b: HudRect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/**
 * Top-centre band — the round timer, in every activity that has one.
 *
 * Stated so the layout test proves the pause button is clear of the timer too,
 * not only of the left column.
 */
export const HUD_TOP_CENTRE: HudRect = {
  id: 'timer',
  x: PAUSE_REGION.x + PAUSE_REGION.w + HUD_GUTTER_PX,
  y: HUD_EDGE_PX,
  w: 155,
  h: 60,
};

/**
 * Exit control edge length.
 *
 * `game-shell.tsx`'s `ExitButton` is `absolute top-3 right-3 w-9 h-9`, which is
 * `HUD_EDGE_PX` and this number in Tailwind's scale. The layout test pins those
 * classes to these constants so the two cannot drift.
 */
export const EXIT_SIZE_PX = 36;

/**
 * The exit control's own box, hard against the corner.
 *
 * It keeps the corner rather than moving, for the same reason the pause button
 * keeps its own: the two must stay as far apart as the screen allows, because
 * a mis-tap on exit quits the run (ADR-182). The score reading is what moves.
 */
export const EXIT_REGION: HudRect = {
  id: 'exit',
  x: HUD_REF_WIDTH - HUD_EDGE_PX - EXIT_SIZE_PX,
  y: HUD_EDGE_PX,
  w: EXIT_SIZE_PX,
  h: EXIT_SIZE_PX,
};

/**
 * The score reading, LEFT of the exit control with a gutter between them.
 *
 * 64 px is what a five-character label at 9 px and a four-digit number at
 * 17 px need, right-aligned. It is also all there is: `HUD_TOP_CENTRE` ends at
 * 247 and this begins one gutter later, so the band is full and a WIDER
 * reading would have to take the timer's pixels rather than these.
 */
export const HUD_SCORE_REGION: HudRect = {
  id: 'score',
  x: EXIT_REGION.x - HUD_GUTTER_PX - 64,
  y: HUD_EDGE_PX,
  w: 64,
  h: 40,
};

/**
 * The score reading's `right` offset, for the layers to render from.
 *
 * They used to write `right-4`, which put the reading under the exit button.
 * Reading it from here is what makes the geometry above a fact about the
 * screen rather than a description of it — the same contract `HUD_ROW2_TOP_CSS`
 * already has, and the reason the layout test can also assert that no layer
 * hardcodes the corner again.
 */
export const HUD_SCORE_RIGHT_CSS = `${
  HUD_REF_WIDTH - (HUD_SCORE_REGION.x + HUD_SCORE_REGION.w)
}px`;

/**
 * Top-right BAND — the score reading and the exit control, side by side.
 *
 * Declared as a band rather than a rect because it holds two elements. See
 * {@link HudBand}: this is the region whose single-rect declaration made a real
 * collision unfailable for the layout test.
 */
export const HUD_TOP_RIGHT: HudBand = {
  id: 'status',
  x: HUD_TOP_CENTRE.x + HUD_TOP_CENTRE.w + HUD_GUTTER_PX,
  y: HUD_EDGE_PX,
  w: HUD_REF_WIDTH - (HUD_TOP_CENTRE.x + HUD_TOP_CENTRE.w + HUD_GUTTER_PX) - HUD_EDGE_PX,
  h: 72,
  members: [HUD_SCORE_REGION, EXIT_REGION],
};

/** The row-2 chip cluster, in the corner the pause button used to cover. */
export const HUD_ROW2_LEFT: HudRect = {
  id: 'chips',
  x: HUD_EDGE_PX,
  y: HUD_ROW2_TOP_PX,
  w: 180,
  h: HUD_ROW2_HEIGHT_PX,
};

/** The row-2 right-hand cluster (Kosha, secondary metrics). */
export const HUD_ROW2_RIGHT: HudRect = {
  id: 'metrics',
  x: HUD_REF_WIDTH - HUD_EDGE_PX - 148,
  y: HUD_ROW2_TOP_PX,
  w: 148,
  h: HUD_ROW2_HEIGHT_PX,
};

/**
 * A FULL-WIDTH row-2 bar, for an activity whose whole HUD is one card.
 *
 * Humanstand draws Breaches / Timer / Max Sway as a single glass bar rather
 * than as separate corners, so it occupies row 2 edge to edge instead of
 * `HUD_ROW2_LEFT` plus `HUD_ROW2_RIGHT`.
 */
export const HUD_ROW2_BAR: HudRect = {
  id: 'hud-bar',
  x: HUD_EDGE_PX,
  y: HUD_ROW2_TOP_PX,
  w: HUD_REF_WIDTH - HUD_EDGE_PX * 2,
  h: HUD_ROW2_HEIGHT_PX,
};

/**
 * The Great Warrior's metric tiles, stacked down the left edge.
 *
 * They were vertically centred (`top-1/2 -translate-y-1/2`), which put them
 * straight through the message slot. Progress counters are the thing that
 * moves when they and a scored instruction want the same pixels, so they are
 * anchored BELOW the slot now.
 */
export const HUD_LEFT_EDGE: HudRect = {
  id: 'metric-tiles',
  x: HUD_EDGE_PX,
  y: HUD_BELOW_MESSAGE_PX,
  w: 120,
  h: 176,
};

/** Bottom-left tallies (taps, green/red busts). */
export const HUD_BOTTOM_LEFT: HudRect = {
  id: 'tally',
  x: HUD_EDGE_PX,
  y: HUD_REF_HEIGHT - 50,
  w: 150,
  h: 30,
};

/** Bottom-right meters (Humanstand's reach bar). */
export const HUD_BOTTOM_RIGHT: HudRect = {
  id: 'reach',
  x: HUD_REF_WIDTH - HUD_EDGE_PX - 100,
  y: HUD_REF_HEIGHT - 50,
  w: 100,
  h: 30,
};

/** The runner's mute chip, above its standing disclaimer. */
export const HUD_MUTE: HudRect = {
  id: 'mute',
  x: HUD_REF_WIDTH - HUD_EDGE_PX - 44,
  y: HUD_REF_HEIGHT - 84,
  w: 44,
  h: 44,
};

/** The standing health disclaimer along the bottom edge. */
export const HUD_DISCLAIMER: HudRect = {
  id: 'disclaimer',
  x: HUD_EDGE_PX,
  y: HUD_REF_HEIGHT - 34,
  w: HUD_REF_WIDTH - HUD_EDGE_PX * 2,
  h: 26,
};

/** `HUD_DISCLAIMER`'s `bottom` offset as a CSS value, notch-safe. */
export const HUD_DISCLAIMER_BOTTOM_CSS = `calc(${
  HUD_REF_HEIGHT - (HUD_DISCLAIMER.y + HUD_DISCLAIMER.h)
}px + env(safe-area-inset-bottom, 0px))`;

/**
 * The ghost pace chip's own sub-region (ADR-201, OPEN_GATES B11).
 *
 * ── THE DEFECT THIS CLOSES ──
 *
 * `ghost-pace-chip.tsx` drew at `fixed left-1/2 top-3 -translate-x-1/2` — the
 * pixels {@link HUD_TOP_CENTRE} reserves for the round clock. ADR-199 measured
 * the painted ink the first time anything ever rendered the chip and reported
 * `"25s" x "Asha's pace"  37x15 px`; in `.walk/a199/playing/05-playing.png`
 * the clock is not visible at all. Same family as the pause collision this
 * file opens with, and the same fix: the chip stops choosing its own corner
 * and reads one from here, so `hud-and-detour.test.ts` fails on a collision
 * rather than a person noticing one mid-round.
 *
 * ── WHY HERE AND NOT AT THE TOP ──
 *
 * The top band is FULL at 375: pause ends at 84, the timer runs 92-247, the
 * score reading 255-319 and the exit control 327-363. There is no room for a
 * fifth element there, and taking the timer's pixels to make room is what the
 * bug already did. Row 2 is likewise spoken for on both sides, and full-width
 * on the balance layers.
 *
 * The first genuinely free band across all twelve is below the message slot.
 * The chip takes its RIGHT end: Great Warrior's metric tiles
 * ({@link HUD_LEFT_EDGE}) occupy 12-132 of that row, so a right-anchored chip
 * clears the only occupant, and a centred one would not.
 */
export const HUD_CHALLENGE_WIDTH_PX = 186;
export const HUD_CHALLENGE_HEIGHT_PX = 36;

/** The chip's box: below the message slot, hard against the right gutter. */
export const HUD_CHALLENGE_REGION: HudRect = {
  id: 'ghost-pace',
  x: HUD_REF_WIDTH - HUD_EDGE_PX - HUD_CHALLENGE_WIDTH_PX,
  y: HUD_BELOW_MESSAGE_PX,
  w: HUD_CHALLENGE_WIDTH_PX,
  h: HUD_CHALLENGE_HEIGHT_PX,
};

/** `HUD_CHALLENGE_REGION.y` as a CSS value carrying the notch inset. */
export const HUD_CHALLENGE_TOP_CSS = `calc(${HUD_CHALLENGE_REGION.y}px + env(safe-area-inset-top, 0px))`;

/** The chip's `right` offset, so the component states no corner of its own. */
export const HUD_CHALLENGE_RIGHT_CSS = `${HUD_EDGE_PX}px`;

/**
 * The chip's ceiling.
 *
 * A declared box is only a fact if the element cannot outgrow it, and the one
 * thing on this chip with no natural bound is the challenger's display name.
 * The component truncates against this rather than pushing its own left edge
 * into {@link HUD_LEFT_EDGE}.
 */
export const HUD_CHALLENGE_MAX_WIDTH_CSS = `${HUD_CHALLENGE_WIDTH_PX}px`;
