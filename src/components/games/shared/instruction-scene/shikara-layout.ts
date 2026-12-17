/**
 * shikara-layout — where things are in the boat, shared by the room
 * (`shikara-lake-room.ts`) and the prop layer (`props/shikara-dal-lake-l1-props.ts`)
 * so the two agree.
 *
 * Her frame, in metres of her 1.70 m body (the world scales it by
 * `bodyHeight / 1.7`): her LEFT is +X, the phone is at +Z, up is +Y; the
 * origin is under her hips on the boat's floorboards, where her soles rest.
 *
 * Measured on the solved seat (`clips/shikara-dal-lake-l1.ts`): hip joints
 * 52.5 cm up at x = ±8.5 cm, z = 12 cm; knees 53 cm forward; ankles 48 cm
 * forward, 12.8 cm either side of the middle; toes about 58 cm forward;
 * shoulders 97 cm up, 33 cm apart; head top about 1.31 m. In a stroke her
 * hands travel out to 20 cm either side of the middle at 60 to 66 cm up,
 * 31 cm forward; the paddle's shaft leans out to the stroke side by 24 degrees
 * and its blade enters the water about 52 cm out, outside the hull.
 */

export const SHIKARA_LAYOUT = Object.freeze({
  /** The floorboards (her soles), and the lake's surface a hand's width below. */
  floorY: 0,
  waterY: -0.12,
  /** The chair she sits on, standing on the floorboards. */
  seat: Object.freeze({ top: 0.43, halfWidth: 0.23, zBack: -0.18, zFront: 0.3, backTop: 0.9 }),
  /**
   * The hull. It is low and narrow where she sits, so the paddle's lean
   * clears the gunwale (the shaft is 41 cm out at gunwale height), and
   * nothing near her hides her shins, her feet or her paddle hand.
   */
  hull: Object.freeze({
    /** The gunwale's top, above the floorboards, and the hull's half-width at the seat. */
    gunwaleY: 0.12,
    halfBeam: 0.34,
    /** From the stern to the bow's tip (toward the phone). Nothing in the hull rises above `gunwaleY` for |z| < 1.2 on the bow side. */
    sternZ: -2.2,
    bowZ: 2.0,
    /** The bow's tip curls up to this height. */
    bowTipY: 0.5,
  }),
  /** Where the bow's finial perches the kingfisher, and where flower baskets are stacked aboard. */
  perch: Object.freeze({ x: 0, y: 0.3, z: 1.55 }),
  foredeck: Object.freeze({ xHalf: 0.16, zFrom: 0.85, zTo: 1.4, y: 0.0 }),
  /** The paddle's blade enters the water about here, either side of the hull. */
  paddleWaterX: 0.52,
  /** Where the things that float up on the called side drift, either side of the hull. */
  items: Object.freeze({ x: 0.88, zFrom: -1.2, zTo: 1.2 }),
  /** What the demonstrator and the paddle must never be hidden by (the camera looks from +Z, raised about 12 degrees). */
  keepClear: Object.freeze({ halfWidth: 0.75, yFrom: 0.0, yTo: 1.55 }),
  /**
   * Level 3 (the floating market): no chair, she stands and holds a sit in the
   * air, so the canopy is set back and raised clear of a standing head. Its
   * roof's front edge stands at `frontZ`, its underside there `edgeY` up at the
   * sides (higher in the middle, the crown), the valance's tassels hanging
   * `valanceDrop` below that; nothing in |x| < 0.75 between the floorboards and
   * 1.95 m from z = -0.6 forward. The boat's own lantern hangs from the roof's
   * front corner on the reader's right, its glass's middle at `lantern`.
   */
  market: Object.freeze({
    canopy: Object.freeze({ frontZ: -0.55, edgeY: 2.17, valanceDrop: 0.17 }),
    lantern: Object.freeze({ x: 0.84, y: 1.66, z: -0.6 }),
    keepClear: Object.freeze({ halfWidth: 0.75, yFrom: 0.0, yTo: 1.95, zFrom: -0.6 }),
  }),
});
