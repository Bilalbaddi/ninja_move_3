/**
 * instruction-world — the scene kit world that plays one clip on the body.
 *
 * ── IT IS A `SceneWorld`, NOT A SECOND RENDERER ──
 *
 * The rule for a new 3D surface is "a world file and a registry row, and the
 * kit imported unchanged". This file is that world. It writes no camera and no
 * lights: `camera-rig.ts` and `lighting.ts` are the kit's and are used as they
 * are. A second camera or a second light setup beside a proven one is worse
 * than a request to change the proven one.
 *
 * The rig frames a standing body without modification: it pins the plane
 * `z = 0` to one world unit per CSS pixel, so "how tall should the body be" is
 * answered in the units the question is asked in — a fraction of the
 * container's height — and needs no field of view, no distance and no
 * `lookAt`.
 *
 * ── WHY THE STUDIO BACKDROP IS THREE FLAT SURFACES ──
 *
 * A ground plane, a horizon gradient and one contact shadow. No textures, no
 * shadow map, no environment. The reader is looking at a HUMAN to learn a
 * movement; anything behind that human competes with it, and this is the
 * screen before calibration on a phone that is about to run MediaPipe.
 *
 * ── THE NAGADA DUEL'S FORT COURTYARD IS DRAWN, NOT A PLATE ──
 *
 * No family film exists of the desert fort at night, so `desert-fort.ts`
 * draws the room itself, the same way `underwater.ts` drew Fish Tap's room in
 * the reference release when no film had an underwater shot.
 */

import * as THREE from 'three';

import type {
  SceneFrame,
  SceneWorld,
  SceneWorldContext,
} from '../scene-kit/scene-host';
import { instantiateBody, type LoadedBody } from './body-loader';
import { tieKacha, type Costume } from './costume';
import { chapterAt, chapterTime, loopTime, poseAt, type SampledPose } from './clip-player';
import { applyPose, preparePoseRig, type PoseRig } from './pose-solver';
import type { InstructionClip } from './clip-types';
import { propsFor } from './props/registry';
import type { StageProps } from './stage-props';
import { buildDesertFortRoom, type DesertFortRoom } from './desert-fort';
import { buildKabaddiPitchRoom, type KabaddiPitchRoom } from './kabaddi-pitch';
import { buildBihuRiverbankRoom, type BihuRiverbankRoom } from './bihu-riverbank';
import { buildBhangraAkharaRoom, type BhangraAkharaRoom } from './bhangra-akhara';
import { buildZanskarChadarRoom, type ZanskarChadarRoom } from './zanskar-chadar';
import { buildStapuLaneRoom, type StapuLaneRoom } from './stapu-lane';
import { buildKathakClassroomRoom, type KathakClassroomRoom } from './kathak-classroom';
import { buildKathakRehearsalRoom } from './kathak-rehearsal';
import { buildKathakStageNightRoom } from './kathak-stage-night';
import { buildMangoOrchardRoom, type MangoOrchardRoom } from './mango-orchard-room';
import { buildMonsoonLaneRoom, type MonsoonLaneRoom } from './monsoon-lane-room';
import { buildShikaraLakeRoom, type ShikaraLakeRoom } from './shikara-lake-room';
import { SHIKARA_L2_MOMENTS } from './clips/shikara-dal-lake-l2';
import { SHIKARA_L3_MOMENTS } from './clips/shikara-dal-lake-l3';
import { buildTeaGardenRoom, type TeaGardenRoom } from './tea-garden-room';
import { TEA_L1_MOMENTS } from './clips/tea-garden-darjeeling-l1';
import { TEA_L2_MOMENTS } from './clips/tea-garden-darjeeling-l2';
import { TEA_L3_MOMENTS } from './clips/tea-garden-darjeeling-l3';
import { buildHampiRiverRoom, type HampiRiverRoom } from './hampi-river-room';
import { HAMPI_L1_MOMENTS } from './clips/boulders-hampi-l1';

// Scratch, reused every frame — see the note on `standAt` for why these two
// rotations are composed explicitly rather than through `Object3D.rotation`'s
// Euler triple: `rotation.x` and `rotation.y` both being non-zero at once
// (only true for this clip) puts the result at the mercy of Euler order,
// which is easy to get backwards. A quaternion product says exactly which
// axis each rotation is about and in which order, with nothing implicit.
const _qYaw = new THREE.Quaternion();
const _qPitch = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3(1, 0, 0);

/**
 * Where the demonstration happens.
 *
 *   studio       Three flat surfaces — a floor, a horizon and a shadow — for a
 *                scene with nothing behind it. The default for any clip with
 *                no more specific setting.
 *   desert-fort  The Nagada Duel: a Jaisalmer fort courtyard at night, drawn
 *                by `desert-fort.ts` (there is no film plate of it to cut).
 *   kabaddi-pitch The Kabaddi Raiders: a floodlit mud kabaddi court at night,
 *                drawn by `kabaddi-pitch.ts` (same reasoning — no plate of an
 *                empty pitch at night exists to cut).
 *   bhangra-akhara The Bhangra Kickback: a village akhara on a golden late
 *                afternoon before Baisakhi, drawn by `bhangra-akhara.ts`.
 *   zanskar-chadar The Zanskar Ice Crossing: a rest stop on the frozen
 *                Zanskar river on a cold winter morning, drawn by
 *                `zanskar-chadar.ts`.
 *   stapu-lane-afternoon Stapu Champion Level 1: a quiet lane on a
 *                summer-holiday afternoon, drawn by `stapu-lane.ts`
 *                (variant `'afternoon'`; Levels 2 and 3 add their own).
 *   stapu-lane-golden Stapu Champion Level 2: the same lane at golden hour,
 *                the champion chalking a bigger court (variant `'golden'`).
 *   stapu-lane-dusk Stapu Champion Level 3: the same lane on the night of
 *                the final, the court lit by the street lamp, the whole lane
 *                watching (variant `'dusk'`).
 *   kathak-classroom Kathak Chakkar Level 1: a Kathak classroom in Lucknow on
 *                a winter morning, drawn by `kathak-classroom.ts`.
 *   kathak-rehearsal Kathak Chakkar Level 2: the school's rehearsal hall in
 *                the late afternoon, drawn by `kathak-rehearsal.ts`.
 *   kathak-stage-night Kathak Chakkar Level 3: a proscenium stage at night
 *                with a full hall, drawn by `kathak-stage-night.ts`.
 *   mango-orchard Mango Season Level 1: Grandfather's Alphonso orchard in
 *                Ratnagiri before the monsoon, drawn by `mango-orchard-room.ts`.
 *   mango-heavy-bough Mango Season Level 2: the same orchard on a fresh
 *                morning, the heavy bough laden over her head and the monkeys
 *                closing in (`mango-orchard-room.ts` variant `'heavy-bough'`).
 *   mango-before-rain Mango Season Level 3: the orchard's last afternoon,
 *                the monsoon rolling in from the sea, eight mangoes left on
 *                the tree (`mango-orchard-room.ts` variant `'before-rain'`).
 *   monsoon-lane Monsoon Lane Level 1: a Mumbai chawl lane at dusk in the
 *                first big rain of the monsoon, drawn by `monsoon-lane-room.ts`.
 *   monsoon-flooded-lane Monsoon Lane Level 2: the same lane at night in the
 *                storm, under water (`monsoon-lane-room.ts` variant `'flooded'`).
 *   monsoon-high-tide Monsoon Lane Level 3: the same lane late that night at
 *                high tide, the moon out and the sea coming up the lane
 *                (`monsoon-lane-room.ts` variant `'tide'`).
 *   shikara-canals Shikara on Dal Lake Level 1: a shikara on the quiet canals of
 *                Dal Lake at first light, drawn by `shikara-lake-room.ts`.
 *   shikara-open-lake Shikara on Dal Lake Level 2: the same shikara out on the
 *                open lake in the wind, Hari Parbat and Char Chinari behind
 *                (`shikara-lake-room.ts` variant `'open'`).
 *   shikara-floating-market Shikara on Dal Lake Level 3: the same shikara in
 *                the crowded floating market in the last blue light, no chair,
 *                sunrise at the end (`shikara-lake-room.ts` variant `'market'`).
 *   tea-lower-slope Tea Garden of Darjeeling Level 1: the path between two
 *                rows of tea on a Darjeeling hillside in the morning, drawn by
 *                `tea-garden-room.ts`; the mist lifts and the snows appear at
 *                the end.
 *   tea-steep-terrace Tea Garden of Darjeeling Level 2: the same path cut
 *                into a steep hillside, the rows stepping up on her right and
 *                the ground falling away past the row on her left to the
 *                valley, the far ridge and the sea of cloud below
 *                (`tea-garden-room.ts` look `'terrace'`); the cloud parts and
 *                the snows appear at the end.
 *   tea-ridge    Tea Garden of Darjeeling Level 3: the same path along the
 *                ridge at the very top of the garden, the ground falling away
 *                on both sides past her two rows into valleys full of cloud
 *                (`tea-garden-room.ts` look `'ridge'`); the cloud parts and
 *                the snows appear at the end.
 *   hampi-river-bank Boulders of Hampi Level 1: the bank of the Tungabhadra
 *                at sunrise, two flat granite rocks at the water's edge, the
 *                ruins and the temple across the river (`hampi-river-room.ts`).
 */
export type InstructionSetting =
  | 'studio' | 'desert-fort' | 'kabaddi-pitch' | 'bihu-riverbank' | 'bhangra-akhara' | 'zanskar-chadar'
  | 'stapu-lane-afternoon' | 'stapu-lane-golden' | 'stapu-lane-dusk' | 'kathak-classroom' | 'kathak-rehearsal'
  | 'kathak-stage-night' | 'mango-orchard' | 'mango-heavy-bough' | 'mango-before-rain' | 'monsoon-lane'
  | 'monsoon-flooded-lane' | 'monsoon-high-tide' | 'shikara-canals' | 'shikara-open-lake' | 'shikara-floating-market'
  | 'tea-lower-slope' | 'tea-steep-terrace' | 'tea-ridge' | 'hampi-river-bank';

/**
 * Which instruction card is up and whether the deck's clock is running. A
 * clip with chapters (`ClipChapter`) is played by this; any other clip
 * ignores it.
 */
export interface DeckState {
  readonly card: number;
  readonly running: boolean;
}

/** Per-setting framing. Everything is a fraction of the container. */
interface Framing {
  /** Body height as a fraction of the container's. */
  readonly bodyHeight: number;
  /** Where the feet sit, as a fraction of the container height below its centre. */
  readonly floor: number;
  /** Degrees the VIEW stands off the demonstrator's front. */
  readonly viewYawDeg: number;
  /** Contact-shadow opacity. */
  readonly shadow: number;
  /**
   * Degrees the whole stage (body and room) tips toward the reader about the
   * floor under the body's middle: the view from a camera raised that much.
   * Absent means the kit's level view, and no stage group at all.
   */
  readonly tiltDeg?: number;
  /**
   * Caps the body height at this fraction of the container's WIDTH, for a
   * body lying across the frame on a wide or a narrow screen alike.
   */
  readonly maxWidthFrac?: number;
  /** Extra sideways shift, in body heights, applied after the pitch recentre. */
  readonly shiftX?: number;
}

/**
 * Stapu Champion Level 1's toe taps: the front view the phone has, chosen on
 * screen at -10, 0 and +10 degrees, which all read. +10 (her left a little
 * toward the reader) turns the crossing leg of the right-leg rounds, most of
 * the clip, slightly toward the reader, so its pass IN FRONT of the standing
 * shin is the clearest of the three; the far (cross) box stays clear of the
 * standing foot at all three. Raised 18 degrees (`tiltDeg`) so the chalk boxes on the
 * floor read as boxes, not lines. 50% of the container's height; `floor`
 * keeps the whole court (the cross box sits in front of her feet) above the
 * card panel even with a two-line headline and the card-3 push-in, with her
 * head clear of the header. `shiftX` must stay 0: the court is placed
 * through `toCamera`/`fromCamera`, which measure from her origin without the
 * sideways recentre.
 */
const STAPU_FRAMING: Framing = {
  bodyHeight: 0.5, floor: 0.08, viewYawDeg: 10, shadow: 0, tiltDeg: 18, shiftX: 0,
};

/**
 * Stapu Champion Level 2's growing court: the same front view as Level 1
 * (the phone's), but the court is much wider. Its farthest boxes, the side
 * box at 0.90 LL (far edge 1.04 LL from the standing ankle, on the viewer's
 * right while she stands on her right leg) and the cross box at 0.70 (far
 * edge 0.84 LL, on the left), span about 1.5 m of floor, nearly symmetric
 * about her. View yaw 0, chosen on screen: at +10 (Level 1's) the side court
 * swings toward the right edge and the far box is cut on a phone; at 0 the
 * two halves of the court balance and the crossing leg still reads in front
 * of the standing shin. Raised 18 degrees, as Level 1, so the boxes read as
 * boxes. 50% of the container's height, but never more than `maxWidthFrac`
 * of its width: on a 390-wide phone that caps her at about 47% of the
 * height, which is what keeps both far boxes inside the frame with a margin;
 * on a tablet she stands at the full 50%. `floor` keeps the cross boxes (the
 * front of the court) above the card panel with a two-line headline and the
 * card-3 push-in. `shiftX` must stay 0, as Level 1's: the court is placed
 * through `toCamera`/`fromCamera`.
 */
const STAPU_GOLDEN_FRAMING: Framing = {
  bodyHeight: 0.5, floor: 0.08, viewYawDeg: 0, shadow: 0, tiltDeg: 18, shiftX: 0, maxWidthFrac: 1.02,
};

/**
 * Stapu Champion Level 3's hops: the same front view as Levels 1 and 2 (the
 * phone's).
 *
 * `viewYawDeg` 0: she hops both ways on both legs (right leg first, then
 * the left, mirrored), so the court and her travel are symmetric about her
 * and any yaw favours one leg's free foot over the other's; at 0 the free
 * foot, hanging behind and at least 3 cm beside the standing calf, shows
 * beside it on either leg, and both boxes sit at the same distance from the
 * frame's edges.
 *
 * `tiltDeg` 18: Levels 1 and 2's raise, so the three levels share a camera;
 * it reads the chalk boxes as boxes on the floor. Higher would foreshorten
 * the hop's height (by its cosine) and spend frame on floor depth the court
 * (about 0.3 m deep) does not need.
 *
 * `bodyHeight` 0.52 with `maxWidthFrac` 0.95: the widest thing in the clip
 * is her, not the chalk. The boxes reach 0.68 LL (about 0.55 m, far edge
 * ~0.64 m from her origin) either side of the standing foot; but with hands
 * on hips her elbows stand 0.31 m out from the pelvis (measured on the rig in
 * the Level 1 hands-on-hips pose), so held over the standing-side box, the
 * pelvis ~0.5 m out, an elbow reaches ~0.81 m from her origin: 0.475 body
 * heights, ~0.505 on screen where the 18-degree tilt brings it toward the
 * reader. The frame must be about 1.01 body heights wide. On a 390-wide
 * phone the cap holds her at 370 px, 44% of an 844-high container, which
 * keeps both elbows (and, with a wide margin, both boxes) inside the frame;
 * at 48% (cap 1.04) the far elbow would cross the edge during every hold in
 * the standing-side box. On a tablet she stands at the full 52%.
 *
 * `floor` 0.08: Levels 1 and 2's, which keeps the front of the court (the
 * boxes reach ~10 cm in front of her toes, the hold ring a little more)
 * above the card panel with a two-line headline and the card-3 push-in, with
 * her head clear of the header; the hop's 6-12 cm rise is far inside that
 * headroom.
 *
 * `shiftX` 0, as Levels 1 and 2: the court is placed through
 * `toCamera`/`fromCamera`, which measure from her origin without the
 * sideways recentre, and the camera never follows her sideways.
 *
 * `shadow` 0: her contact shadow is the room's, in the stage.
 */
const STAPU_DUSK_FRAMING: Framing = {
  bodyHeight: 0.52, floor: 0.08, viewYawDeg: 0, shadow: 0, tiltDeg: 18, shiftX: 0, maxWidthFrac: 0.95,
};

/**
 * Kathak Chakkar Level 1's half turns: the front view the phone has, so she
 * starts and finishes every turn square to the reader, as the brief demands
 * (and her back is square at the stop). `viewYawDeg` 0: she turns both ways,
 * and any yaw would show one turn more side-on than the other. Raised 16
 * degrees (`tiltDeg`) so the painted circle reads as a circle on the floor and
 * the lamp plank in front of it shows its six diyas, not a line. `bodyHeight`
 * leaves headroom above her for the caption card and room at the sides for the
 * teacher and the classmates; `floor` keeps the plank above the card panel.
 * `shiftX` 0: the props are placed through `toCamera`/`fromCamera`.
 */
const KATHAK_FRAMING: Framing = {
  bodyHeight: 0.44, floor: 0.06, viewYawDeg: 0, shadow: 0, tiltDeg: 16, shiftX: 0, maxWidthFrac: 0.9,
};

/**
 * Mango Season Level 1's jump and squat: the front view the phone has
 * (`viewYawDeg` 0), so the jump reads straight up and the squat straight
 * down, both feet together, as the engine reads them. The frame must hold
 * more than her: the mango hangs a hand's length above her reach (2.1 m, its
 * glow to 2.3 m) and her fingertips rise to it at the top of the jump, so
 * she stands smaller than in the other standing settings (`bodyHeight` 0.37)
 * and `floor` puts her feet, the ring of stillness and the basket just above
 * the card panel, with the cue card above the mango. Raised 10 degrees
 * (`tiltDeg`) so the ring and the basket read on the earth without
 * foreshortening the jump. `shiftX` 0: the props are placed through
 * `toCamera`/`fromCamera`.
 */
const MANGO_FRAMING: Framing = {
  bodyHeight: 0.37, floor: 0.13, viewYawDeg: 0, shadow: 0, tiltDeg: 10, shiftX: 0, maxWidthFrac: 0.9,
};

/**
 * Monsoon Lane Level 1's crossings: the front view the phone has (the steps
 * run side to side, the direction it reads best). She crosses from about 0.4
 * m to her right to 0.4 m to her left and back, her feet on dry steps 0.7 m
 * apart with the puddle between them, so the lane needs about 1.2 m across;
 * 36% of the container's height keeps both steps and the chair inside a
 * phone's width. Raised 14 degrees (`tiltDeg`) so the puddle reads as water
 * lying on the ground and the bar as standing over it. `floor` keeps her
 * feet, the puddle and the ring above the card panel, with room over her head
 * for the street lights. `shiftX` must stay 0: the props are placed through
 * `toCamera`/`fromCamera`.
 */
const MONSOON_FRAMING: Framing = {
  bodyHeight: 0.36, floor: 0.09, viewYawDeg: 0, shadow: 0, tiltDeg: 14, shiftX: 0, maxWidthFrac: 0.9,
};

/**
 * Shikara on Dal Lake Level 1's paddle strokes: the front view the phone has
 * (the strokes run side to side and down, the directions it reads best), she
 * seated in the middle of the boat. Raised 12 degrees (`tiltDeg`) so the
 * boat's floor, the chair and the water read as lying under her. She is seated, so
 * her height is under four-fifths of the standing figure the body fraction
 * sizes; the frame holds the paddle's sweep out to either side and the things
 * that float up on the called side. `floor` keeps her feet above the card
 * panel. `shiftX` must stay 0: the props are placed through
 * `toCamera`/`fromCamera`.
 */
const SHIKARA_FRAMING: Framing = {
  bodyHeight: 0.4, floor: 0.02, viewYawDeg: 0, shadow: 0, tiltDeg: 12, shiftX: 0, maxWidthFrac: 0.95,
};

/**
 * Shikara on Dal Lake Level 2's open lake: Level 1's framing, tipped further
 * toward the reader (17 degrees), so the floorboards in front of the chair
 * show over the bow's gunwale and her feet read both flat on them and lifted a
 * hand's width off them, the level's new rule.
 */
const SHIKARA_OPEN_FRAMING: Framing = { ...SHIKARA_FRAMING, tiltDeg: 17 };

/**
 * Shikara on Dal Lake Level 3's floating market: no chair, so she STANDS for
 * the camera check and the rests and holds a sit in the air for the strokes.
 * The frame is sized for the standing figure (her head clear of the header,
 * her feet above the card panel), a little smaller than the seated levels'
 * body fraction; the same raised view as Level 1, so the floorboards under her
 * feet and the bent knees of the sit read.
 */
const SHIKARA_MARKET_FRAMING: Framing = { ...SHIKARA_FRAMING, bodyHeight: 0.38, floor: 0.04 };

/**
 * Tea Garden of Darjeeling Level 1's plucks: the front view the phone has (the
 * reach runs out to the side and the turn reads as the shoulders narrowing,
 * the directions it reads best), she standing in the path between the rows.
 * Raised 10 degrees (`tiltDeg`) so the bushes' flat plucking tables read as
 * tables at her waist and the path as running away behind her. The frame holds
 * her reach to the sprigs either side (0.55 m out) with the rows beyond it;
 * `floor` keeps her feet and the ring round them above the card panel.
 * `shiftX` must stay 0: the props are placed in her frame.
 */
const TEA_FRAMING: Framing = {
  bodyHeight: 0.4, floor: 0.11, viewYawDeg: 0, shadow: 0, tiltDeg: 10, shiftX: 0, maxWidthFrac: 0.9,
};

/**
 * Boulders of Hampi Level 1's sideways steps: the front view the phone has
 * (every step runs side to side, the direction it reads best). The frame's
 * middle is half-way between the two rocks (`hampi-layout.ts`), so she steps
 * out either side of it and `shiftX` stays 0 (the props are placed in that
 * frame). Raised 12 degrees (`tiltDeg`) so the rocks' flat tops read as tops
 * under her feet and the lifted foot reads clear of them; `floor` keeps the
 * rocks above the card panel.
 */
const HAMPI_FRAMING: Framing = {
  bodyHeight: 0.4, floor: 0.1, viewYawDeg: 0, shadow: 0, tiltDeg: 12, shiftX: 0, maxWidthFrac: 0.9,
};

const FRAMING: Readonly<Record<InstructionSetting, Framing>> = Object.freeze({
  studio: { bodyHeight: 0.62, floor: 0.33, viewYawDeg: 0, shadow: 0.32 },
  // Smaller than the studio's standing frame: lying down, her body spans the
  // width of the container rather than its height, and a plank shown too large
  // runs her hands or her feet off the edge. `viewYawDeg` turns the view
  // toward a near side-profile — the angle a plank is read at, the way
  // `kalari`'s 28 degrees in the reference release was chosen to read a kick.
  //
  // A plank is a different shape than a kick: once `bodyPitch` tips the rigid
  // figure forward, its long axis lies in the plane the PRE-yaw anterior axis
  // (+Z, straight at the camera) and the up axis (+Y) share — the same plane
  // `viewYawDeg` turns toward the screen's X. The turn has to be close to a
  // true 75-90 degree profile for that length to actually land ACROSS the
  // screen rather than mostly INTO it: at a shallow angle like `kalari`'s 28
  // degrees, cos(28 deg) still exceeds sin(28 deg), so most of the plank's
  // length foreshortens toward the camera and she reads as a small, compact
  // heap rather than a held line — measured on screen, not guessed.
  'desert-fort': { bodyHeight: 0.34, floor: 0.16, viewYawDeg: 75, shadow: 0.4 },
  // The Kabaddi Raiders' Reverse Crunch: fully supine (bodyPitch is a
  // constant -90, not a partial tip like the plank's), so a near-full
  // profile (84 degrees, closer to 90 than the plank's 75) is what lands her
  // full length across the screen rather than foreshortening it toward the
  // camera — same reasoning as `desert-fort`'s own comment on `viewYawDeg`,
  // just carried further since this body never partially faces the reader.
  // `floor` sits a little higher on screen than the plank's (0.14 vs 0.16)
  // to leave clear headroom above for the knee's rise into frame.
  // `bodyHeight` 0.42: in tabletop her head-to-feet extent is only about 0.65
  // of her standing height, so this is what makes her fill about 60% of a
  // phone's width, with the raised feet at the top of the tuck still in view.
  'kabaddi-pitch': { bodyHeight: 0.42, floor: 0.14, viewYawDeg: 84, shadow: 0.38 },
  // The Bihu Boat Race's prone reach-and-pull: side-on (calibration puts the
  // camera low at the player's side), turned 35 degrees toward the head end
  // and raised 32 degrees (`tiltDeg`), chosen on screen: at a truer profile or
  // a lower angle the far hand, mid-pull, projects onto the top of her head
  // even though it stays 15+ cm clear of it; from here it reads beside it. Sized by width as well as
  // height, because at full reach she spans about 1.2 of her own heights.
  'bihu-riverbank': {
    bodyHeight: 0.3, floor: 0.02, viewYawDeg: -55, shadow: 0, tiltDeg: 32, maxWidthFrac: 0.6, shiftX: 0.1,
  },
  // The Bhangra Kickback's standing kickback: side-on, facing the LEFT edge
  // of the screen as calibration asks (so the yaw is negative in this kit's
  // convention, which turns her left toward the reader at positive angles).
  // -80 rather than a true -90 profile, chosen on screen: the backward travel
  // of the leg still lands across the screen, and the 10-degree turn toward
  // the reader keeps the FAR (right) leg's kick visible behind the standing
  // leg instead of hidden by it. A small raise (`tiltDeg` 5) shows the floor
  // under her feet and gives the card-3 push-in its stage. `floor` keeps her
  // feet clear of the card panel even at the push-in; on a phone the chair
  // in front of her is cut at the seat so that the kicking foot behind her
  // keeps its margin. Her own contact shadow is drawn by the room, in the stage.
  'bhangra-akhara': {
    bodyHeight: 0.56, floor: 0.14, viewYawDeg: -80, shadow: 0, tiltDeg: 5, shiftX: 0,
  },
  // The Zanskar Ice Crossing's Bridge March: supine like the Kabaddi Raiders,
  // head on the LEFT, so the same near profile (84 degrees). Raised only 7
  // degrees (`tiltDeg`), chosen on screen: at 12 the near arm and the blanket
  // filled the space under her seat and the bridge read as a heap; at 7 the
  // arch under her back shows against the blanket and the straight line from
  // shoulders to knees reads, while the far leg's march still clears the near
  // knee (the far knee rises over its own hip, the near knee stays footward).
  // Sized by width on a phone (`maxWidthFrac`), where her 1.4 m lying length
  // then fills about 60% of the frame; `shiftX` centres head-to-toes rather
  // than head-to-ankles. `floor` keeps the knee's and the mark's full rise
  // clear above the card panel, with the pops above her head end.
  'zanskar-chadar': {
    bodyHeight: 0.5, floor: 0.1, viewYawDeg: 84, shadow: 0, tiltDeg: 7, maxWidthFrac: 0.72, shiftX: 0.08,
  },
  // Stapu Champion Level 1's toe taps: see STAPU_FRAMING above.
  'stapu-lane-afternoon': STAPU_FRAMING,
  // Stapu Champion Level 2's growing court: see STAPU_GOLDEN_FRAMING above.
  'stapu-lane-golden': STAPU_GOLDEN_FRAMING,
  // Stapu Champion Level 3's hops: see STAPU_DUSK_FRAMING above.
  'stapu-lane-dusk': STAPU_DUSK_FRAMING,
  // Kathak Chakkar Level 1's half turns: see KATHAK_FRAMING above.
  'kathak-classroom': KATHAK_FRAMING,
  // Kathak Chakkar Level 2's full turns: the same front view and framing as Level 1.
  'kathak-rehearsal': KATHAK_FRAMING,
  // Kathak Chakkar Level 3's stage turns: the same front view and framing as Levels 1 and 2.
  'kathak-stage-night': KATHAK_FRAMING,
  // Mango Season Level 1's jump and squat: see MANGO_FRAMING above.
  'mango-orchard': MANGO_FRAMING,
  'mango-heavy-bough': MANGO_FRAMING,
  'mango-before-rain': MANGO_FRAMING,
  // Monsoon Lane Level 1's crossings: see MONSOON_FRAMING above. Level 2's
  // knee-high step stays inside the same frame (the knee rises to hip height).
  'monsoon-lane': MONSOON_FRAMING,
  'monsoon-flooded-lane': MONSOON_FRAMING,
  // Level 3's wait holds the knee at hip height, inside the same frame.
  'monsoon-high-tide': MONSOON_FRAMING,
  // Shikara on Dal Lake Level 1's strokes: see SHIKARA_FRAMING above.
  'shikara-canals': SHIKARA_FRAMING,
  // Level 2's open lake: the same boat and the same seated strokes, tipped further to show the feet.
  'shikara-open-lake': SHIKARA_OPEN_FRAMING,
  // Level 3's floating market: framed for the standing figure, no chair.
  'shikara-floating-market': SHIKARA_MARKET_FRAMING,
  // Tea Garden of Darjeeling Level 1's plucks: see TEA_FRAMING above.
  'tea-lower-slope': TEA_FRAMING,
  // Level 2's steep terrace: the same path, the same plucks (one foot lifted), the same frame.
  'tea-steep-terrace': TEA_FRAMING,
  // Level 3's ridge: the same path, the same one-leg plucks held through the turn, the same frame.
  'tea-ridge': TEA_FRAMING,
  // Boulders of Hampi Level 1's steps: see HAMPI_FRAMING above.
  'hampi-river-bank': HAMPI_FRAMING,
});

/**
 * A setting's framing: body height and where the feet are, as fractions of
 * the container's height. For the prop layers' planners.
 */
export function framingOf(setting: InstructionSetting): {
  bodyHeight: number; floor: number; viewYawDeg: number; tiltDeg: number; shiftX: number;
} {
  const f = FRAMING[setting];
  return { bodyHeight: f.bodyHeight, floor: f.floor, viewYawDeg: f.viewYawDeg, tiltDeg: f.tiltDeg ?? 0, shiftX: f.shiftX ?? 0 };
}

/**
 * The card-3 push-in for a clip with chapters: 1 outside it, easing up to
 * `PUSH_IN_ZOOM` across the chapter. Keyed to clip time, so a frozen frame
 * and a live one agree.
 */
const PUSH_IN_ZOOM = 1.1;
const PUSH_IN_CARD = 2;
function pushInAt(clip: InstructionClip, tMs: number): number {
  const chapters = clip.chapters;
  if (!chapters || chapters.length <= PUSH_IN_CARD) return 1;
  const ch = chapters[PUSH_IN_CARD];
  if (tMs < ch.fromMs || tMs > ch.toMs) return 1;
  const u = Math.min(1, (tMs - ch.fromMs) / Math.max(1, (ch.toMs - ch.fromMs) * 0.35));
  return 1 + (PUSH_IN_ZOOM - 1) * u * u * (3 - 2 * u);
}

/**
 * Build the world.
 *
 * @param body The already-loaded body. Loading is the CALLER's job and happens
 *             off the critical path — see `body-loader.ts`.
 * @param clip The movement to demonstrate.
 * @param timeOverride Optional: a function returning the millisecond to pose at,
 *        or null to run the loop. It exists for the dev harness's scrub. A
 *        product caller passes nothing and gets the loop.
 */
export function createInstructionWorld(
  body: LoadedBody,
  clip: InstructionClip,
  timeOverride?: () => number | null,
  setting: InstructionSetting = 'studio',
  deck?: () => DeckState | null,
): SceneWorld {
  const framing = FRAMING[setting];
  // A tilted setting stands the body, the room and the props in one group
  // that carries the tilt (and a card's push-in). Every other setting has no
  // group and adds straight to the scene, exactly as before.
  const stage: THREE.Group | null = framing.tiltDeg ? new THREE.Group() : null;
  if (stage) stage.matrixAutoUpdate = false;
  const tilt = THREE.MathUtils.degToRad(framing.tiltDeg ?? 0);
  let stageFocus: THREE.Vector3 | null = null;
  // The deck's card clock: real milliseconds on the current card, advanced
  // only while the deck runs, restarted whenever the card changes.
  let deckCard: number | null = null;
  let cardClockMs = 0;
  let riverbank: BihuRiverbankRoom | null = null;
  let akhara: BhangraAkharaRoom | null = null;
  let chadar: ZanskarChadarRoom | null = null;
  let lane: StapuLaneRoom | null = null;
  let classroom: KathakClassroomRoom | null = null;
  let orchard: MangoOrchardRoom | null = null;
  let monsoon: MonsoonLaneRoom | null = null;
  let lake: ShikaraLakeRoom | null = null;
  let tea: TeaGardenRoom | null = null;
  let hampi: HampiRiverRoom | null = null;
  const viewYaw = THREE.MathUtils.degToRad(framing.viewYawDeg);
  let holder: THREE.Object3D | null = null;
  let poseRig: PoseRig | null = null;
  let ground: THREE.Mesh | null = null;
  let shadow: THREE.Mesh | null = null;
  let backdrop: THREE.Mesh | null = null;
  let still = false;
  let bodyHeight = 1;
  let costume: Costume | null = null;
  let fort: DesertFortRoom | null = null;
  let pitch: KabaddiPitchRoom | null = null;
  // The game's own elements for this activity, if it has any.
  const factory = propsFor(clip.id);
  const props: StageProps | null = factory ? factory() : null;
  let floorWorldY = 0;

  /** Stand the body in the container, sized and floored to it. */
  const place = (width: number, height: number): void => {
    if (!holder) return;
    bodyHeight = height * framing.bodyHeight;
    if (framing.maxWidthFrac) bodyHeight = Math.min(bodyHeight, width * framing.maxWidthFrac);
    const floorY = -height * framing.floor;
    floorWorldY = floorY;

    const scale = bodyHeight / (holder.userData.baseHeight as number);
    holder.scale.setScalar(scale);
    holder.position.set(0, floorY, 0);
    placeStage(1);

    if (ground) {
      ground.position.set(0, floorY, -height * 0.35);
      ground.scale.set(Math.max(width, height) * 4, 1, height * 3);
    }
    if (shadow) {
      shadow.position.set(0, floorY + 0.5, 0);
      shadow.scale.set(bodyHeight * 0.2, 1, bodyHeight * 0.07);
    }
    if (backdrop) {
      backdrop.position.set(0, 0, -height * 1.2);
      backdrop.scale.set(Math.max(width, height) * 5, height * 4, 1);
    }
  };

  /**
   * Put the holder where a sampled pose says the body is: sunk by `rootDrop`,
   * turned by the clip's yaw plus the view's, shifted sideways along the
   * body's OWN lateral axis by `rootShift`, and — for a clip that leaves
   * vertical — pitched about the fixed point at her feet by `bodyPitch`.
   */
  const standAt = (sampled: SampledPose, floorY: number): void => {
    if (!holder) return;
    const heading = sampled.yaw + viewYaw;
    // A standing clip pivots at the feet and is still framed by them — the
    // whole figure sits above one fixed point, so the feet being off-centre
    // is the ordinary "where she is standing" case `rootShift` already
    // handles. A pitched clip does not: once she tips toward horizontal, her
    // FAR end (hands, on a plank) swings a good fraction of a body height
    // sideways from that same pivot, and a camera framed on the feet leaves
    // half of her hanging off the frame's edge. `recenter` is half that
    // sideways swing, pulled back the other way, so the frame holds her
    // MIDDLE the way it holds a standing figure's middle — not exact (a body
    // is not a uniform rod), but close enough that "clear space beside her
    // for two cue markers" is actually true at every pitch.
    const recenter = -0.5 * bodyHeight * Math.sin(sampled.bodyPitch) * Math.sin(heading)
      + (framing.shiftX ?? 0) * bodyHeight;
    holder.position.y = floorY - sampled.rootDrop * bodyHeight;
    holder.position.x = sampled.rootShift * bodyHeight * Math.cos(heading) + recenter
      + sampled.rootForward * bodyHeight * Math.sin(heading);
    holder.position.z = -sampled.rootShift * bodyHeight * Math.sin(heading)
      + sampled.rootForward * bodyHeight * Math.cos(heading);
    // The pivot is the holder's own local origin, which `instantiateBody`
    // places at her feet — so `bodyPitch` swings the whole rigid figure like
    // a board hinged at the floor, never sliding the feet, and every other
    // clip in the release simply never sets it (0, a no-op).
    //
    // It has to be about the BODY's OWN lateral axis, not the world's: she is
    // first turned by `heading` (the clip's own yaw plus the view's), and the
    // hinge at her ankles is about whichever way HER shoulders now point, the
    // same as a real person turned side-on to the camera still tips forward
    // along their own left-right axis, not the camera's. Composed as one
    // quaternion — pitch about world X first, heading about world Y second —
    // rather than as `holder.rotation.x`/`.y`, because with both non-zero at
    // once (only true for this clip) `Object3D.rotation`'s Euler order is
    // easy to get backwards and silently rotates about the WRONG axis once
    // pitched, which reads as a twisted crouch rather than a turned plank.
    _qPitch.setFromAxisAngle(_xAxis, sampled.bodyPitch);
    _qYaw.setFromAxisAngle(_yAxis, heading);
    holder.quaternion.copy(_qYaw).multiply(_qPitch);
  };

  const _tiltQ = new THREE.Quaternion();
  const _pivot = new THREE.Vector3();
  const _focusW = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  const _m2 = new THREE.Matrix4();
  /**
   * The stage's transform: tip it toward the reader about the floor point
   * under her, then scale it about the (tipped) focus for a push-in. Stage
   * space is therefore the untilted world, with the floor at `floorWorldY`.
   */
  const placeStage = (zoom: number): void => {
    if (!stage) return;
    _pivot.set(0, floorWorldY, 0);
    _tiltQ.setFromAxisAngle(_xAxis, tilt);
    // world = pivot + R (p - pivot)
    stage.matrix.makeTranslation(_pivot.x, _pivot.y, _pivot.z)
      .multiply(_m.makeRotationFromQuaternion(_tiltQ))
      .multiply(_m2.makeTranslation(-_pivot.x, -_pivot.y, -_pivot.z));
    if (zoom !== 1 && stageFocus) {
      _focusW.copy(stageFocus).applyMatrix4(stage.matrix);
      _m.makeTranslation(_focusW.x, _focusW.y, _focusW.z)
        .multiply(_m2.makeScale(zoom, zoom, zoom))
        .multiply(new THREE.Matrix4().makeTranslation(-_focusW.x, -_focusW.y, -_focusW.z));
      stage.matrix.premultiply(_m);
    }
    stage.matrixWorldNeedsUpdate = true;
  };

  /**
   * The shoulders at full reach, in stage space: what the push-in closes on.
   */
  const measureFocus = (): void => {
    if (!stage || !holder || !poseRig) return;
    // The bridge march is pushed in on the bridge (card 3's start), not the
    // flat start of card 1.
    const focusCard = setting === 'zanskar-chadar' ? 2 : 0;
    const sampled = poseAt(clip, clip.chapters?.[focusCard]?.fromMs ?? 0);
    applyPose(poseRig, sampled.joints, sampled.pelvisRoll ?? undefined, sampled.bridgeLift ?? undefined);
    standAt(sampled, floorWorldY);
    placeStage(1);
    holder.updateWorldMatrix(true, true);
    // A standing kickback is pushed in on her hips, where the move happens;
    // every other setting on the shoulders at full reach, as before.
    const byHips = setting === 'bhangra-akhara' || setting === 'zanskar-chadar' || setting === 'stapu-lane-afternoon'
      || setting === 'stapu-lane-golden' || setting === 'stapu-lane-dusk' || setting === 'kathak-classroom'
      || setting === 'kathak-rehearsal' || setting === 'kathak-stage-night' || setting === 'mango-orchard'
      || setting === 'mango-heavy-bough' || setting === 'mango-before-rain' || setting === 'monsoon-lane'
      || setting === 'monsoon-flooded-lane' || setting === 'monsoon-high-tide' || setting === 'shikara-canals'
      || setting === 'shikara-open-lake' || setting === 'shikara-floating-market' || setting === 'tea-lower-slope'
      || setting === 'tea-steep-terrace' || setting === 'tea-ridge' || setting === 'hampi-river-bank';
    const nameL = byHips ? body.rig.bones.hipL : body.rig.bones.shoulderL;
    const nameR = byHips ? body.rig.bones.hipR : body.rig.bones.shoulderR;
    const l = nameL ? holder.getObjectByName(nameL) : null;
    const r = nameR ? holder.getObjectByName(nameR) : null;
    if (!l || !r) return;
    const mid = l.getWorldPosition(new THREE.Vector3()).add(r.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
    stageFocus = stage.worldToLocal(mid);
    // Her chair, in her own frame, from where she stands unshifted.
    akhara?.setChair(new THREE.Vector3(holder.position.x, floorWorldY, holder.position.z), sampled.yaw + viewYaw, bodyHeight / 1.7);
    // Her blanket, under her, in her own frame.
    chadar?.setBody(new THREE.Vector3(holder.position.x, floorWorldY, holder.position.z), sampled.yaw + viewYaw, bodyHeight / 1.7);
    // Her chair, in her own frame, from where she stands unshifted.
    lane?.setBody(new THREE.Vector3(holder.position.x, floorWorldY, holder.position.z), sampled.yaw + viewYaw, bodyHeight / 1.7);
    // Her classroom, in her start frame.
    classroom?.setBody(new THREE.Vector3(holder.position.x, floorWorldY, holder.position.z), sampled.yaw + viewYaw, bodyHeight / 1.7);
    // Her orchard, in her start frame.
    orchard?.setBody(new THREE.Vector3(holder.position.x, floorWorldY, holder.position.z), sampled.yaw + viewYaw, bodyHeight / 1.7);
    // Her lane, in her start frame (the lane's middle, where she stood for the camera check).
    monsoon?.setBody(new THREE.Vector3(0, floorWorldY, 0), viewYaw, bodyHeight / 1.7);
    // Her boat, in her start frame (her origin: hips over the chair, feet forward).
    lake?.setBody(new THREE.Vector3(0, floorWorldY, 0), viewYaw, bodyHeight / 1.7);
    // Her garden path, in her start frame (her origin, between her feet).
    tea?.setBody(new THREE.Vector3(0, floorWorldY, 0), viewYaw, bodyHeight / 1.7);
    // The riverbank, in the frame half-way between the two rocks (her origin).
    hampi?.setBody(new THREE.Vector3(0, floorWorldY, 0), viewYaw, bodyHeight / 1.7);
    // Her footprint at full reach, toes to fingertips, for the room's mat.
    const local = (a: string, b: string): THREE.Vector3 | null => {
      const oa = holder?.getObjectByName(a);
      const ob = holder?.getObjectByName(b);
      if (!oa || !ob) return null;
      return stage.worldToLocal(oa.getWorldPosition(new THREE.Vector3()).add(ob.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5));
    };
    const feet = local('Bip01_L_Toe0', 'Bip01_R_Toe0');
    const hands = local('Bip01_L_Finger22', 'Bip01_R_Finger22');
    if (feet && hands) riverbank?.setFootprint(feet, hands, bodyHeight * 0.34);
  };

  return {
    name: `instruction:${clip.id}`,
    lighting: setting === 'desert-fort' ? 'torch'
      : setting === 'kabaddi-pitch' ? 'floodlight'
        // The studio and the Chadar's cold, clear morning: the kit's own valley dawn.
        // The Stapu lane's bright, warm summer afternoon reads best under the same,
        // and so does its golden hour: the warm preset keeps her clearly lit, and the
        // room's own grade (`stapu-lane.ts`, `'golden'`) supplies the low amber sun.
        // Its night of the final too: night must not be dark, and of the presets only
        // this one lights her as brightly as the Level 1 afternoon (`torch` and
        // `floodlight` give her about two-thirds of its key and a dim indigo fill).
        // The night is the room's (`'dusk'`): unlit surfaces painted in their night
        // colours, and the lamp's warm pool on the court as its own decal.
        : setting === 'bihu-riverbank' || setting === 'bhangra-akhara' || setting === 'stapu-lane-afternoon'
          || setting === 'stapu-lane-golden' || setting === 'stapu-lane-dusk' ? 'evening'
          // The classroom's winter morning: warm, and bright enough on her.
          // The rehearsal hall's late afternoon too, and the stage at night (as
          // the Stapu lane's night: the night is the room's, she stays clearly lit).
          // The orchard's warm late afternoon too.
          : setting === 'kathak-classroom' || setting === 'kathak-rehearsal' || setting === 'kathak-stage-night'
            || setting === 'mango-orchard' || setting === 'mango-heavy-bough' || setting === 'mango-before-rain'
            // The lane at dusk in the rain, and at night in the flood: the dark is the room's, she stays clearly lit.
            || setting === 'monsoon-lane' || setting === 'monsoon-flooded-lane' || setting === 'monsoon-high-tide'
            ? 'evening' : 'dawn',

    init(ctx: SceneWorldContext): void {
      still = ctx.reducedMotion;

      // Built at unit height and rescaled in `place`, so a resize never rebuilds
      // the skeleton and the pose rig's cached rest quaternions stay valid —
      // they are orientations, which a uniform scale does not touch.
      holder = instantiateBody(body, 1);
      holder.userData.baseHeight = 1;
      poseRig = preparePoseRig(holder, body.rig);
      // Tied at the rest pose, at unit height, before anything poses or scales
      // the body — the belt is measured off the waist it sits on.
      costume = setting === 'desert-fort' ? tieKacha(holder, body.rig) : null;
      if (stage) {
        ctx.scene.add(stage);
        stage.add(holder);
      } else {
        ctx.scene.add(holder);
      }

      if (setting === 'studio') {
        // A vertical gradient standing far behind the body: the horizon.
        // Vertex colours rather than a shader or a texture, because two
        // triangles and four colours is the whole requirement.
        const gradient = new THREE.PlaneGeometry(1, 1, 1, 1);
        gradient.setAttribute('color', new THREE.Float32BufferAttribute([
          0.10, 0.13, 0.19, 0.10, 0.13, 0.19,
          0.04, 0.05, 0.08, 0.04, 0.05, 0.08,
        ], 3));
        backdrop = new THREE.Mesh(
          gradient,
          new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false }),
        );
        backdrop.renderOrder = -2;
        ctx.scene.add(backdrop);

        const floor = new THREE.PlaneGeometry(1, 1, 1, 1);
        floor.rotateX(-Math.PI / 2);
        ground = new THREE.Mesh(
          floor,
          new THREE.MeshBasicMaterial({ color: 0x141b26, fog: true, depthWrite: false }),
        );
        ground.renderOrder = -1;
        ctx.scene.add(ground);
      }

      if (setting === 'desert-fort') {
        fort = buildDesertFortRoom(ctx, framing.floor);
      }

      if (setting === 'kabaddi-pitch') {
        pitch = buildKabaddiPitchRoom(ctx, framing.floor);
      }

      if (setting === 'bihu-riverbank' && stage) {
        riverbank = buildBihuRiverbankRoom(ctx, stage, framing.floor);
      }

      if (setting === 'bhangra-akhara' && stage) {
        akhara = buildBhangraAkharaRoom(ctx, stage, framing.floor, framing.bodyHeight);
      }

      if (setting === 'stapu-lane-afternoon' && stage) {
        lane = buildStapuLaneRoom(ctx, stage, framing.floor, framing.bodyHeight, 'afternoon');
      }

      if (setting === 'stapu-lane-golden' && stage) {
        lane = buildStapuLaneRoom(ctx, stage, framing.floor, framing.bodyHeight, 'golden');
      }

      if (setting === 'stapu-lane-dusk' && stage) {
        lane = buildStapuLaneRoom(ctx, stage, framing.floor, framing.bodyHeight, 'dusk');
      }

      if (setting === 'kathak-classroom' && stage) {
        classroom = buildKathakClassroomRoom(ctx, stage, framing.floor, framing.bodyHeight);
      }

      if (setting === 'kathak-rehearsal' && stage) {
        classroom = buildKathakRehearsalRoom(ctx, stage, framing.floor, framing.bodyHeight);
      }

      if (setting === 'kathak-stage-night' && stage) {
        classroom = buildKathakStageNightRoom(ctx, stage, framing.floor, framing.bodyHeight);
      }

      if (setting === 'mango-orchard' && stage) {
        orchard = buildMangoOrchardRoom(ctx, stage, framing.floor, framing.bodyHeight);
      }

      if (setting === 'mango-heavy-bough' && stage) {
        orchard = buildMangoOrchardRoom(ctx, stage, framing.floor, framing.bodyHeight, 'heavy-bough');
      }

      if (setting === 'mango-before-rain' && stage) {
        orchard = buildMangoOrchardRoom(ctx, stage, framing.floor, framing.bodyHeight, 'before-rain');
      }

      if (setting === 'monsoon-lane' && stage) {
        monsoon = buildMonsoonLaneRoom(ctx, stage);
      }

      if (setting === 'monsoon-flooded-lane' && stage) {
        monsoon = buildMonsoonLaneRoom(ctx, stage, 'flooded');
      }

      if (setting === 'monsoon-high-tide' && stage) {
        monsoon = buildMonsoonLaneRoom(ctx, stage, 'tide');
      }

      if (setting === 'shikara-canals' && stage) {
        lake = buildShikaraLakeRoom(ctx, stage);
      }

      if (setting === 'shikara-open-lake' && stage) {
        lake = buildShikaraLakeRoom(ctx, stage, {
          floor: framing.floor, bodyHeight: framing.bodyHeight, maxWidthFrac: framing.maxWidthFrac, tiltDeg: framing.tiltDeg ?? 0,
        }, {
          look: 'open', rainbowFrom: SHIKARA_L2_MOMENTS.rainbowFrom, rainbowTo: SHIKARA_L2_MOMENTS.rainbowTo,
        });
      }

      if (setting === 'shikara-floating-market' && stage) {
        lake = buildShikaraLakeRoom(ctx, stage, {
          floor: framing.floor, bodyHeight: framing.bodyHeight, maxWidthFrac: framing.maxWidthFrac, tiltDeg: framing.tiltDeg ?? 0,
        }, {
          look: 'market', sunFrom: SHIKARA_L3_MOMENTS.sunFrom, sunTo: SHIKARA_L3_MOMENTS.sunTo,
        });
      }

      if (setting === 'tea-lower-slope' && stage) {
        tea = buildTeaGardenRoom(ctx, stage, {
          floor: framing.floor, bodyHeight: framing.bodyHeight, maxWidthFrac: framing.maxWidthFrac, tiltDeg: framing.tiltDeg ?? 0,
        }, { peaksFrom: TEA_L1_MOMENTS.peaksFrom, peaksTo: TEA_L1_MOMENTS.peaksTo });
      }

      if (setting === 'tea-steep-terrace' && stage) {
        tea = buildTeaGardenRoom(ctx, stage, {
          floor: framing.floor, bodyHeight: framing.bodyHeight, maxWidthFrac: framing.maxWidthFrac, tiltDeg: framing.tiltDeg ?? 0,
        }, { peaksFrom: TEA_L2_MOMENTS.peaksFrom, peaksTo: TEA_L2_MOMENTS.peaksTo }, 'terrace');
      }

      if (setting === 'tea-ridge' && stage) {
        tea = buildTeaGardenRoom(ctx, stage, {
          floor: framing.floor, bodyHeight: framing.bodyHeight, maxWidthFrac: framing.maxWidthFrac, tiltDeg: framing.tiltDeg ?? 0,
        }, { peaksFrom: TEA_L3_MOMENTS.peaksFrom, peaksTo: TEA_L3_MOMENTS.peaksTo }, 'ridge');
      }

      if (setting === 'hampi-river-bank' && stage) {
        hampi = buildHampiRiverRoom(ctx, stage, {
          floor: framing.floor, bodyHeight: framing.bodyHeight, maxWidthFrac: framing.maxWidthFrac, tiltDeg: framing.tiltDeg ?? 0,
        }, HAMPI_L1_MOMENTS);
      }

      if (setting === 'zanskar-chadar' && stage) {
        chadar = buildZanskarChadarRoom(ctx, stage, framing.floor, framing.bodyHeight, framing.maxWidthFrac, framing.tiltDeg ?? 0);
      }

      // The contact shadow. A flat dark ellipse, not a shadow map.
      if (framing.shadow > 0) shadow = new THREE.Mesh(
        new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0x000000, transparent: true, opacity: framing.shadow, fog: false, depthWrite: false,
        }),
      );
      if (shadow) ctx.scene.add(shadow);

      // Place immediately rather than waiting for the ResizeObserver's first
      // callback. The host draws a frame under reduced motion BEFORE that
      // callback lands, and an unplaced body in that frame is a still of a
      // one-unit-tall figure in the middle of the screen.
      place(ctx.rig.viewport.width, ctx.rig.viewport.height);
      // Needs her placed and sized: the push-in focus and the room's mat.
      measureFocus();

      if (props && holder && poseRig) {
        const h = holder;
        const pr = poseRig;
        props.init({
          scene: ctx.scene,
          stage,
          rig: ctx.rig,
          reducedMotion: ctx.reducedMotion,
          root: h,
          bone: (name) => h.getObjectByName(name) ?? null,
          joint: (id) => {
            const name = body.rig.bones[id];
            return name ? h.getObjectByName(name) ?? null : null;
          },
          poseAt: (tMs) => {
            const sampled = poseAt(clip, Math.max(0, Math.min(clip.durationMs, tMs)));
            applyPose(pr, sampled.joints, sampled.pelvisRoll ?? undefined, sampled.bridgeLift ?? undefined);
            standAt(sampled, floorWorldY);
            placeStage(1);
            h.updateWorldMatrix(true, true);
          },
          bodyHeight: () => bodyHeight,
          floorY: () => floorWorldY,
          toCamera: (w, into = new THREE.Vector3()) => {
            const x = w.x;
            const z = w.z;
            // Undo the view's yaw about the vertical through her origin.
            const c = Math.cos(-viewYaw);
            const s = Math.sin(-viewYaw);
            return into.set(x * c + z * s, w.y - floorWorldY, -x * s + z * c).divideScalar(bodyHeight);
          },
          fromCamera: (cam, into = new THREE.Vector3()) => {
            const c = Math.cos(viewYaw);
            const s = Math.sin(viewYaw);
            const x = cam.x * bodyHeight;
            const z = cam.z * bodyHeight;
            return into.set(x * c + z * s, cam.y * bodyHeight + floorWorldY, -x * s + z * c);
          },
        });
      }
    },

    update(frame: SceneFrame): void {
      if (!holder || !poseRig) return;
      // Under reduced motion the host calls this exactly once, so the still is
      // simply the pose at the author's chosen instant.
      const forced = timeOverride?.() ?? null;
      // A clip with chapters is played by the deck: this card's chapter from
      // its start, on a clock that stops while the deck is held or paused.
      const d = clip.chapters ? deck?.() ?? null : null;
      if (d) {
        if (d.card !== deckCard) {
          deckCard = d.card;
          cardClockMs = 0;
        } else if (d.running) {
          cardClockMs += frame.dtMs;
        }
      }
      const fromDeck = d && !still ? chapterTime(clip, d.card, cardClockMs) : null;
      const t = forced !== null
        ? Math.max(0, Math.min(clip.durationMs, forced))
        : still ? clip.stillAtMs
          : fromDeck ?? (clip.chapters ? chapterTime(clip, 0, frame.elapsedMs % 6000) ?? 0 : loopTime(clip, frame.elapsedMs));
      const sampled: SampledPose = poseAt(clip, t);
      applyPose(poseRig, sampled.joints, sampled.pelvisRoll ?? undefined, sampled.bridgeLift ?? undefined);

      standAt(sampled, -frame.height * framing.floor);
      placeStage(pushInAt(clip, t));
      holder.updateWorldMatrix(true, true);
      costume?.update(still || forced !== null ? 0 : frame.dtMs, bodyHeight);
      fort?.update(forced !== null || still ? t / 1000 : frame.elapsedMs / 1000);
      pitch?.update(forced !== null || still ? t / 1000 : frame.elapsedMs / 1000);
      riverbank?.update(forced !== null || still ? t / 1000 : frame.elapsedMs / 1000);
      akhara?.update(forced !== null || still ? t / 1000 : frame.elapsedMs / 1000);
      chadar?.update(forced !== null || still ? t / 1000 : frame.elapsedMs / 1000);
      lane?.update(forced !== null || still ? t / 1000 : frame.elapsedMs / 1000);
      classroom?.update(forced !== null || still ? t / 1000 : frame.elapsedMs / 1000);
      orchard?.update(forced !== null || still ? t / 1000 : frame.elapsedMs / 1000);
      monsoon?.update(forced !== null || still ? t / 1000 : frame.elapsedMs / 1000);
      lake?.update(forced !== null || still ? t / 1000 : frame.elapsedMs / 1000, t);
      tea?.update(forced !== null || still ? t / 1000 : frame.elapsedMs / 1000, t);
      hampi?.update(forced !== null || still ? t / 1000 : frame.elapsedMs / 1000, t);
      props?.update({
        card: chapterAt(clip, t),
        tMs: t,
        dtMs: still || forced !== null ? 0 : frame.dtMs,
        width: frame.width,
        height: frame.height,
        still: still || forced !== null,
      });
      if (shadow) {
        // The shadow tightens as the body lowers, which is the one cue that
        // says the drop is real rather than the camera moving.
        const k = 1 - sampled.rootDrop * 1.2;
        shadow.scale.set(bodyHeight * 0.2 * k, 1, bodyHeight * 0.07 * k);
        shadow.position.x = holder.position.x;
      }
    },

    resize(width: number, height: number): void {
      place(width, height);
      fort?.resize(width, height);
      pitch?.resize(width, height);
      riverbank?.resize(width, height);
      akhara?.resize(width, height);
      chadar?.resize(width, height);
      lane?.resize(width, height);
      classroom?.resize(width, height);
      orchard?.resize(width, height);
      monsoon?.resize(width, height);
      lake?.resize(width, height);
      tea?.resize(width, height);
      hampi?.resize(width, height);
      measureFocus();
      props?.resize?.(width, height);
    },

    dispose(): void {
      // Every mesh here is in the scene graph, which `scene-host.dispose` walks
      // and frees. Only the references are dropped, so a late frame cannot pose
      // a skeleton whose geometry has already gone.
      holder = null;
      poseRig = null;
      costume = null;
      fort = null;
      pitch = null;
      riverbank = null;
      akhara = null;
      chadar = null;
      lane = null;
      classroom = null;
      orchard = null;
      monsoon = null;
      lake = null;
      tea = null;
      hampi = null;
      ground = null;
      shadow = null;
      backdrop = null;
    },
  };
}
