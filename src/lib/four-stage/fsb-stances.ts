/**
 * fsb-stances.ts — the four stances of the 4-Stage Balance Test (CDC STEADI;
 * Code X p.12), as the game names and teaches them. Pure data.
 *
 *   1 side by side   feet together, touching;
 *   2 half forward   the instep of one foot touching the big toe of the other;
 *   3 heel to toe    the heel touching the toes of the back foot;
 *   4 one leg        stand on one leg.
 *
 * Each is held 10 s; a stance is tried only after the one before it was held
 * the full 10 s (Code X p.13).
 */

export type StanceId = 'sideBySide' | 'halfForward' | 'heelToToe' | 'oneLeg';

export interface StanceDef {
  id: StanceId;
  /** Its place in the test, 1–4. */
  stage: 1 | 2 | 3 | 4;
  /** The name on screen. */
  name: string;
  /** What Dadi Nat says as she shows it (spoken and shown). */
  teach: string;
  /** The short line while the player places their feet. */
  place: string;
  /**
   * The widest sideways gap between the ankle centres, as a share of hip
   * width, at which the feet count as placed. Side by side with the feet
   * touching puts the ankle centres about a third of hip width apart.
   */
  maxGapHW: number;
  /** True when the feet must be seen to change from the stance before. */
  mustChange: boolean;
  /**
   * The largest difference in ankle height in the picture, as a share of leg
   * length, at which both feet count as on the floor. Seen from the front, a
   * foot nearer the camera shows a little lower: half a foot forward hardly
   * at all, a whole foot forward (heel to toe) about a tenth of leg length.
   */
  levelLL: number;
  /** One leg: placed when one foot is seen raised, not when both are level. */
  oneLeg: boolean;
  /**
   * The legs overlap from the front (heel to toe, one foot raised behind the
   * other leg), so one knee or ankle may be hidden: the round reads the
   * stance while at least one of each is seen.
   */
  relaxedLegs: boolean;
}

export const STANCES: Readonly<Record<StanceId, StanceDef>> = Object.freeze({
  sideBySide: {
    id: 'sideBySide',
    stage: 1,
    name: 'Feet side by side',
    teach: 'Stand with your feet side by side, touching. Arms free. Hold still for ten beats of the drum.',
    place: 'Bring your feet together, side by side.',
    maxGapHW: 0.65,
    mustChange: false,
    levelLL: 0.09,
    oneLeg: false,
    relaxedLegs: false,
  },
  halfForward: {
    id: 'halfForward',
    stage: 2,
    name: 'One foot half forward',
    teach: 'Now slide one foot half a step forward, so its instep touches the big toe of the other foot. Hold for ten beats.',
    place: 'Slide one foot half forward: instep against the big toe.',
    maxGapHW: 0.75,
    mustChange: true,
    levelLL: 0.09,
    oneLeg: false,
    relaxedLegs: false,
  },
  heelToToe: {
    id: 'heelToToe',
    stage: 3,
    name: 'Heel to toe',
    teach: 'Put one foot right in front of the other, the heel touching the toes of the back foot. Hold for ten beats.',
    place: 'Heel to toe, as if on a line.',
    maxGapHW: 0.5,
    mustChange: true,
    levelLL: 0.22,
    oneLeg: false,
    relaxedLegs: true,
  },
  oneLeg: {
    id: 'oneLeg',
    stage: 4,
    name: 'One leg',
    teach: 'Now stand on one leg, like the master on the rope. Hold for ten beats.',
    place: 'Lift one foot off the floor and stand on the other.',
    maxGapHW: 2,
    mustChange: true,
    levelLL: 2,
    oneLeg: true,
    relaxedLegs: true,
  },
});
