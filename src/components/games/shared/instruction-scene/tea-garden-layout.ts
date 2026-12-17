/**
 * tea-garden-layout — where things stand around the Tea Garden of Darjeeling
 * demonstrator, in metres of her 1.70 m body, shared by the room
 * (`tea-garden-room.ts`), the props (`props/tea-garden-darjeeling-l1-props.ts`)
 * and the pose check, so all three agree.
 *
 * Her frame: her left +X, the reader at +Z, up +Y, the origin on the floor
 * between her feet (her ankles stand at z 0.11, her hips at z 0.12, her back
 * at about z 0.03 between the shoulder blades).
 *
 * The garden is the game's (`src/lib/tea-garden/tea-rig.ts`, `RIG`): she
 * stands in the narrow path between two rows of tea, the bushes' flat
 * plucking tables at waist height either side, their inner edges clear of the
 * hands hanging by her sides (0.66 of an arm from the mid-line), the glowing
 * leaves on top of each a little beyond arm's length (1.06 arms out, just above
 * the hip line). Her arm (shoulder to elbow to wrist) is 0.476 m, so the
 * engine's leaves would stand 0.50 m out; the sprig stands where her
 * fingertips close on it, 0.535 m out.
 */

export const TEA_LAYOUT = Object.freeze({
  /** The path she stands in: packed earth, this wide either side of the mid-line. */
  path: Object.freeze({ halfWidth: 0.3, zNear: 1.8, zFar: -7.5 }),
  /**
   * The nearest row either side: inner edge, outer edge and the flat plucking
   * table's height. The rows run along Z, from in front of her to far behind.
   * Beyond each outer edge another path (`gap`) and another row of the same
   * width, and so on out to `count` rows a side.
   */
  row: Object.freeze({ inner: 0.32, outer: 1.2, top: 0.9, zNear: 1.6, zFar: -7, gap: 0.32, count: 3 }),
  /**
   * The sprig on her LEFT (two leaves and a bud), its base on the table; the
   * right one mirrors it (x negated). Where her fingertips close at the pluck.
   */
  leaf: Object.freeze({ x: 0.535, y: 0.935, z: 0.24 }),
  /**
   * A sturdy wooden chair on the path just behind her and a little to her
   * right, its back toward her within reach (the game's own placement: beside
   * her it would stand in the bush, and in the way of the reach).
   */
  chair: Object.freeze({ x: -0.06, z: -0.95, seat: 0.46, back: 0.92, width: 0.42, depth: 0.42 }),
  /** Her arm, shoulder to elbow to wrist (the engine's arm length), and her hips' height. */
  arm: 0.476,
  hipY: 0.895,
  shoulderY: 1.34,
});

export type TeaLayout = typeof TEA_LAYOUT;
