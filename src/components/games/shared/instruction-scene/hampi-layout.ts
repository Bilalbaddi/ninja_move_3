/**
 * hampi-layout — where things stand around the Boulders of Hampi
 * demonstrator, in metres of her 1.70 m body, shared by the room
 * (`hampi-river-room.ts`), the props (`props/boulders-hampi-l1-props.ts`),
 * the clip (`clips/boulders-hampi-l1.ts`) and the pose check, so all four
 * agree.
 *
 * The frame: her left +X, the reader at +Z, up +Y, the origin on the floor
 * HALF-WAY BETWEEN THE TWO ROCKS (the middle of everything she does, so the
 * world's `shiftX` stays 0 and the props stay in this frame). She stands for
 * the camera check `startX` to the left of it (her ankles at startX ±0.085,
 * z 0.11; her hips at z 0.12): the clip carries her there by `rootShift`.
 *
 * The rocks are the game's (`src/lib/hampi/hampi-geometry.ts`,
 * `hampi-round.ts` `LEVEL1_SCRIPT`): the first boulder (`A`, on her left)
 * settles under her LEFT foot, and the second (`B`) stands 0.55 of her leg
 * length to her right, centre to centre, as the phone sees it (0.438 m of
 * floor for this body: `STAPU_HOP_D` is 0.5 LL in the same phone view). Each
 * rock's flat top is 0.26 LL either side of its centre (`BOULDER_HALF_LL`),
 * so with this gap their tops almost touch: "flat rocks close together at the
 * water's edge".
 *
 * Her feet stand on the rocks' tops, which are the floor (y = 0). The
 * riverbank round them (wet sand and the shallows) lies `ground` lower, so
 * the two rocks rise a hand's height out of it.
 */

/** Centre to centre, metres: 0.55 LL in the phone's view (`STAPU_HOP_D` x 1.1 x 1.70 m). */
const GAP = 0.438436;
/** Her ankles' half-spacing in the two-foot start (`STAPU_RIG.ankleX`). */
const ANKLE_X = 0.08528;
/** Half the crack between the two rocks' tops, metres. */
const CRACK = 0.006;

export const HAMPI_LAYOUT = Object.freeze({
  /** Rock centre to rock centre, metres. */
  gap: GAP,
  /** Where she stands for the camera check: her origin, this far to her left of the frame's (metres). Her left ankle is then over rock A's centre. */
  startX: GAP / 2 - ANKLE_X,
  /**
   * The two rocks: `A` on her left under her left foot, `B` on her right.
   * `x`/`z` the top's centre (z a little ahead of the ankles, so the whole foot
   * stands on it), `hw`/`hd` the flat top's half width and half depth, `y`
   * its height (the floor she stands on).
   */
  rockA: Object.freeze({ x: GAP / 2, z: 0.14, hw: 0.207, hd: 0.2, y: 0 }),
  rockB: Object.freeze({ x: -GAP / 2, z: 0.14, hw: 0.207, hd: 0.2, y: 0 }),
  /** The riverbank round the rocks, this far below their tops (metres, negative is down). */
  ground: -0.11,
  /**
   * A sturdy wooden chair standing on the bank just behind her, between the
   * two rocks, its back toward her within reach (the game's own placement:
   * "A sturdy chair back within reach, just behind you"). `seat`/`back` are
   * heights above the bank it stands on.
   */
  chair: Object.freeze({ x: 0, z: -0.68, seat: 0.46, back: 0.92, width: 0.42, depth: 0.42 }),
  /** Her hips' and shoulders' height standing tall. */
  hipY: 0.895,
  shoulderY: 1.34,
});

export type HampiLayout = typeof HAMPI_LAYOUT;

/**
 * Where a point stands against a rock's flat top: below 1 inside it. The top
 * is a rounded slab (a superellipse, exponent 6), `hw` out from its centre on
 * the outer side and reaching the crack 6 mm from the frame's middle on the
 * inner side, `hd` front and back. Shared by the props that draw it and the
 * pose check that stands her feet on it.
 */
export function hampiRockTop(r: { x: number; z: number; hw: number; hd: number }, x: number, z: number): number {
  const out = Math.sign(r.x);
  const dx = (x - r.x) * out;
  const half = dx >= 0 ? r.hw : Math.abs(r.x) - CRACK;
  return Math.abs(dx / half) ** 6 + Math.abs((z - r.z) / r.hd) ** 6;
}
