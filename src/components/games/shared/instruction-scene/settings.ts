/**
 * settings — which body demonstrates an activity, and in which room.
 *
 * One row per family that has a 3D demonstration, keyed by the clip id a
 * caller already has. A family not listed gets the studio defaults and,
 * because it has neither a plate nor a drawn room, `DemonstrationBackdrop`
 * falls straight back to that activity's existing 2D backdrop — nothing
 * about any other game changes by this file existing.
 */

import type { InstructionSetting } from './instruction-world';
import { ADULT_FEMALE, type BodyRig } from './rig-map';

/** A still-and-loop pair, the same shape `IntroMedia` uses. */
export interface ScenePlate {
  /** The looping room, muted. */
  readonly video: string;
  /** Its first frame, for first paint, reduced motion and decode failure. */
  readonly poster: string;
  /** What the room is, for anyone who cannot see it. */
  readonly posterAlt: string;
}

/**
 * A room the world draws itself, for a setting no family film has a shot of.
 * The canvas is opaque; this is only what stands behind it until the
 * demonstrator arrives — a CSS gradient in the room's own colours, so there
 * is nothing to fetch and no empty frame.
 */
export interface DrawnRoom {
  /** A CSS `background` for the first paint. */
  readonly backdropCss: string;
  /** What the room is, for anyone who cannot see it. */
  readonly alt: string;
}

/** How one activity's demonstration is staged. */
export interface InstructionScene {
  readonly rig: BodyRig;
  readonly setting: InstructionSetting;
  /** The room behind a transparent canvas, or null for the studio's own floor. */
  readonly plate: ScenePlate | null;
  /** A room drawn by the world instead of a plate, or null. */
  readonly drawn: DrawnRoom | null;
}

/**
 * The Nagada Duel's desert fort courtyard, drawn by `desert-fort.ts` — no
 * family film has a shot of an empty fort courtyard at night to cut a plate
 * from, so the world draws the room itself, the way `underwater.ts` did for
 * Fish Tap in the reference release.
 */
export const DESERT_FORT_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #0a0d20 0%, #141a38 45%, #2a2445 70%, #241a12 100%)',
  alt: 'A sandstone fort courtyard at night, torches burning at the walls, a low moon over the ramparts.',
});

const NAGADA_DUEL_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'desert-fort',
  plate: null,
  drawn: DESERT_FORT_ROOM,
});

/**
 * The Kabaddi Raiders' floodlit mud pitch, drawn by `kabaddi-pitch.ts` — the
 * same reasoning as `DESERT_FORT_ROOM`: no family film has a shot of an
 * empty pitch at night to cut a plate from.
 */
export const KABADDI_PITCH_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #070a1c 0%, #0b1230 45%, #27366b 75%, #4a3322 100%)',
  alt: 'A floodlit mud kabaddi pitch at night, the white lime mid-line running across the ground.',
});

const KABADDI_RAIDERS_HARYANA_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'kabaddi-pitch',
  plate: null,
  drawn: KABADDI_PITCH_ROOM,
});

/**
 * The Bihu Boat Race's riverbank, drawn by `bihu-riverbank.ts` — the same
 * reasoning again: no family film has a shot of an empty bank of the
 * Brahmaputra at evening to cut a plate from.
 */
export const BIHU_RIVERBANK_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #5f7fa8 0%, #d9a986 40%, #ffd9a8 52%, #3a7d91 58%, #d9c49b 72%, #c9b287 100%)',
  alt: 'A sandy riverbank of the Brahmaputra at early evening, a long painted race boat pulled up on the bank, the wide river calm behind.',
});

const BIHU_BOAT_RACE_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'bihu-riverbank',
  plate: null,
  drawn: BIHU_RIVERBANK_ROOM,
});

/**
 * The Bhangra Kickback's village akhara, drawn by `bhangra-akhara.ts` — the
 * same reasoning again: no family film has a shot of an empty akhara before
 * Baisakhi to cut a plate from.
 */
export const BHANGRA_AKHARA_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #f6a96b 0%, #fbd9a0 38%, #e8c16a 50%, #b8784a 60%, #8a6440 78%, #6b4a2a 100%)',
  alt: 'A village akhara in Punjab on a golden late afternoon before Baisakhi: swept earth, a low mud-brick wall with a painted wooden door, ripe wheat beyond it, a dhol resting on a charpai, and a wooden chair to hold for balance.',
});

const BHANGRA_KICKBACK_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'bhangra-akhara',
  plate: null,
  drawn: BHANGRA_AKHARA_ROOM,
});

/**
 * The Zanskar Ice Crossing's rest stop on the Chadar, drawn by
 * `zanskar-chadar.ts` — the same reasoning again: no family film has a shot
 * of an empty rest stop on the frozen river to cut a plate from.
 */
export const ZANSKAR_CHADAR_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #8fa3b5 0%, #dfe9f1 14%, #3f4a55 18%, #262e37 55%, #9aafbf 62%, #b8c9d6 100%)',
  alt: 'A rest stop on the Chadar, the frozen Zanskar river, on a cold clear winter morning: a blue-white sheet of ice with patches of snow, dark rock walls of the gorge on both sides under a strip of pale sky, a woollen blanket laid on the ice and a trekker’s rucksack and walking pole beside it.',
});

const ZANSKAR_ICE_CROSSING_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'zanskar-chadar',
  plate: null,
  drawn: ZANSKAR_CHADAR_ROOM,
});

/**
 * Stapu Champion Level 1's lane on a summer-holiday afternoon, drawn by
 * `stapu-lane.ts` (variant `'afternoon'`) — the same reasoning again: no
 * family film has a shot of an empty lane to cut a plate from.
 */
export const STAPU_LANE_AFTERNOON_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #9cc9e6 0%, #d8e6e4 30%, #fbe9c2 48%, #78b9b2 56%, #5e9f99 66%, #d9c7a6 72%, #cdb994 100%)',
  alt: 'A quiet lane on a summer-holiday afternoon: pale stone paving with a chalk stapu court, a teal house wall with its stone step where two friends sit watching, an electric pole where the lane champion leans with a little gold crown, paper bunting and a kite caught in a neem branch, and a wooden chair just behind the player.',
});

const STAPU_CHAMPION_L1_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'stapu-lane-afternoon',
  plate: null,
  drawn: STAPU_LANE_AFTERNOON_ROOM,
});

/**
 * Stapu Champion Level 2's lane at golden hour, drawn by `stapu-lane.ts`
 * (variant `'golden'`): the same lane later in the day, the champion down on
 * one knee chalking a bigger court.
 */
export const STAPU_LANE_GOLDEN_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #f2a65a 0%, #f7c97e 28%, #ffe2a6 44%, #c98a5a 54%, #a8704a 64%, #d29a62 72%, #c48a56 100%)',
  alt: 'The same lane at golden hour: a low evening sun with long rays, a marigold garland swagged across the top and bougainvillea spilling over the wall, a kite flying, the lane champion down on one knee chalking a bigger court with a box of chalk beside them, two friends at the other side with a kite spool and a bicycle, and a wooden chair just behind the player.',
});

const STAPU_CHAMPION_L2_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'stapu-lane-golden',
  plate: null,
  drawn: STAPU_LANE_GOLDEN_ROOM,
});

/**
 * Stapu Champion Level 3's lane on the night of the final, drawn by
 * `stapu-lane.ts` (variant `'dusk'`): the same lane after dark, the court lit
 * like a stage by the old street lamp, the whole lane out to watch.
 */
export const STAPU_LANE_DUSK_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #12112b 0%, #2b2f55 24%, #463a68 40%, #334d6f 50%, #2a3a58 62%, #4f4148 70%, #8a6c58 82%, #4f4148 100%)',
  alt: 'The same lane at night, the night of the final: a deep indigo sky with a crescent moon and a few stars, fairy lights strung across the lane, an old cast-iron street lamp whose warm light falls on the chalk court like a spotlight, dadi on her charpai with a little girl beside her, a boy with a sparkler, a boy with a steel thali and spoon, the lane champion standing arms folded with a little gold crown, clay diyas flickering along the kerb, and a wooden chair just behind the player.',
});

const STAPU_CHAMPION_L3_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'stapu-lane-dusk',
  plate: null,
  drawn: STAPU_LANE_DUSK_ROOM,
});

/**
 * Kathak Chakkar Level 1's classroom in Lucknow on a winter morning, drawn by
 * `kathak-classroom.ts` — the same reasoning again: no family film has a shot
 * of an empty Kathak classroom to cut a plate from.
 */
export const KATHAK_CLASSROOM_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #5a361d 0%, #5a361d 12%, #e9d3b2 16%, #f1e1c6 48%, #d9b48f 60%, #6b4026 66%, #5a3219 100%)',
  alt: 'A Kathak classroom in Lucknow on a winter morning: soft gold light through a carved sandstone jaali in a cusped arch, a marigold toran across the limewashed wall, a dark polished wooden floor with a painted alpana circle, the teacher seated cross-legged by the tabla, three classmates sitting on a durrie watching, six brass diyas on a low plank, and a wooden chair within reach.',
});

const KATHAK_CHAKKAR_L1_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'kathak-classroom',
  plate: null,
  drawn: KATHAK_CLASSROOM_ROOM,
});

/**
 * Kathak Chakkar Level 2's rehearsal hall in the late afternoon, drawn by
 * `kathak-rehearsal.ts`: the same school, a bigger day, ankle bells on and the
 * teacher watching.
 */
export const KATHAK_REHEARSAL_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #1a0c10 0%, #5a1420 14%, #b06a43 40%, #e2a861 52%, #4a2814 64%, #3a2012 100%)',
  alt: 'The rehearsal hall of the Kathak school in the late afternoon: dark polished stage boards with a painted alpana circle ringed in gold dots, maroon velvet curtains half drawn at both sides under a gold-fringed valance, a black work-light batten with five bare lamps, warm amber light from high windows at the upper right, the teacher standing with arms folded, a tabla player and a harmonium player seated, three fellow dancers in costume waiting in the wings, six brass diyas on the stage edge, and a wooden chair within reach.',
});

const KATHAK_CHAKKAR_L2_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'kathak-rehearsal',
  plate: null,
  drawn: KATHAK_REHEARSAL_ROOM,
});

/**
 * Kathak Chakkar Level 3's stage at night, drawn by `kathak-stage-night.ts`:
 * the summit of the story, a proscenium stage and a full hall.
 */
export const KATHAK_STAGE_NIGHT_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #12060a 0%, #3a0f18 18%, #5a1420 40%, #2a0c12 62%, #0b0a14 74%, #0b0a14 100%)',
  alt: 'A proscenium stage at night: dark polished boards with a painted alpana circle ringed in gold dots and gold leaves, a warm spotlight from above pooling round the dancer, a deep maroon backcloth with a faint gold arch, maroon velvet curtains at both sides with a gold fringe under a swagged valance and a gold proscenium bar, the tabla player and the harmonium player seated at the side of the stage, six brass diyas on the stage edge above a row of warm footlights, a full hall of seated silhouettes in the dark below, and a wooden chair within reach.',
});

const KATHAK_CHAKKAR_L3_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'kathak-stage-night',
  plate: null,
  drawn: KATHAK_STAGE_NIGHT_ROOM,
});

/**
 * Mango Season Level 1's orchard, drawn by `mango-orchard-room.ts`: Grandfather's
 * Alphonso orchard in Ratnagiri a few days before the monsoon.
 */
export const MANGO_ORCHARD_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #5a6274 0%, #8a8a8e 22%, #e8c79a 46%, #f6d7a0 52%, #c08a5c 60%, #a55a36 78%, #8e4a2c 100%)',
  alt: 'Grandfather’s mango orchard in Ratnagiri on a warm May afternoon under a heavy pre-monsoon sky: red laterite earth dappled with leaf shade, an old Alphonso tree whose low limb reaches overhead with ripe mangoes in its canopy, a red laterite wall with two bonnet macaques sitting on it, Grandfather in a white kurta and cap with a red gamcha, holding a long bamboo picking pole, a straw-lined bamboo basket beside the player, and a coconut palm in the far haze.',
});

const MANGO_SEASON_L1_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'mango-orchard',
  plate: null,
  drawn: MANGO_ORCHARD_ROOM,
});

/**
 * Mango Season Level 2's orchard, The Heavy Bough, drawn by
 * `mango-orchard-room.ts` (variant `'heavy-bough'`): the same orchard on a
 * fresh morning, the best branch laden over her head, the monkeys closing in.
 */
export const MANGO_HEAVY_BOUGH_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #7f97ab 0%, #b9c6c8 22%, #efdcb4 46%, #f8e4bd 52%, #c08a5c 60%, #a55a36 78%, #8e4a2c 100%)',
  alt: 'Grandfather’s mango orchard in Ratnagiri on a fresh May morning a few days before the monsoon: red laterite earth dappled with leaf shade, the best branch of an old Alphonso tree sweeping in from the right and sagging under ripe mangoes in twos and threes, held up by a forked bamboo prop, a bonnet macaque sitting on it and another creeping along it toward the player, a rose-ringed parakeet pecking at the fruit, more macaques gathering on the red laterite wall, Grandfather in a white kurta and cap with a red gamcha and his bamboo picking pole, and a straw-lined bamboo basket beside the player.',
});

const MANGO_SEASON_L2_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'mango-heavy-bough',
  plate: null,
  drawn: MANGO_HEAVY_BOUGH_ROOM,
});

/**
 * Mango Season Level 3's orchard, Before the Rain, drawn by
 * `mango-orchard-room.ts` (variant `'before-rain'`): the last afternoon of the
 * season, the monsoon rolling in from the sea as the tree is cleared.
 */
export const MANGO_BEFORE_RAIN_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #2c3340 0%, #4a5160 22%, #c9a982 46%, #e2c08e 52%, #c08a5c 60%, #a55a36 78%, #8e4a2c 100%)',
  alt: 'Grandfather’s mango orchard in Ratnagiri on the last afternoon of the season: dark monsoon clouds rolling in from the sea on the left, lit cream on their tops by the low sun, grey veils of rain under them and a soft glow of lightning inside, cattle egrets flying ahead of the storm, the old Alphonso tree tossing in the wind with eight ripe mangoes still on it and its low limb over the player’s head, leaves blowing across, the bonnet macaque troop huddled on the red laterite wall, one holding a big teak leaf over its head, Grandfather in a white kurta and cap with a red gamcha, his bamboo picking pole and a furled black umbrella, and a straw-lined bamboo basket beside the player.',
});

const MANGO_SEASON_L3_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'mango-before-rain',
  plate: null,
  drawn: MANGO_BEFORE_RAIN_ROOM,
});

/**
 * Monsoon Lane Level 1's lane, First Showers, drawn by `monsoon-lane-room.ts`:
 * a Mumbai chawl lane at dusk in the first big rain of the monsoon.
 */
export const MONSOON_LANE_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #1f2a3c 0%, #3e4c63 30%, #8d7f86 46%, #e7a46c 52%, #4a4f57 60%, #2a2f36 100%)',
  alt: 'A Mumbai chawl lane at dusk in the first big rain of the monsoon: wet basalt paving shining with rain, a lime-washed chawl on the left with lit windows, laundry on its balconies and a tea stall under a sagging blue tarpaulin, the family’s building on the right with a lit window and a green door under a marigold toran, rangoli on its step, a gutter running with rain at the foot of its wall, overhead wires with two crows and a kite caught in them, a lit tower block and a mobile mast at the far end of the lane under a monsoon sky breaking warm at the horizon, street lamps waiting to come on, rain falling, and a wooden chair in front of the player, a little to one side.',
});

const MONSOON_LANE_L1_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'monsoon-lane',
  plate: null,
  drawn: MONSOON_LANE_ROOM,
});

/**
 * Monsoon Lane Level 2's lane, the Flooded Lane, drawn by
 * `monsoon-lane-room.ts` (variant `'flooded'`): the same chawl lane at night in
 * the storm, under water.
 */
export const MONSOON_FLOODED_LANE_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #0c1322 0%, #1c2638 34%, #3a4658 50%, #22303e 62%, #16222c 100%)',
  alt: 'The same Mumbai chawl lane at night in a monsoon storm, under water: slanting rain, a lightning fork over the far end, a kaali-peeli taxi stranded in the flood up to its wheel arches with its headlamps on, floodwater over the whole lane with the street lights lying on it and a lost chappal, a bottle and marigolds drifting down it, the kirana shop on the left with its rolling shutter pulled half down and a bulb swinging inside, a red-and-white municipal board reading “सावधान ! खड्डा” (caution: pothole) on the family’s wall, the home’s green door under its marigold toran on a raised doorstep behind a wall of sandbags, overhead wires with crows huddled on them, street lamps waiting to come on, and a wooden chair in front of the player, a little to one side.',
});

const MONSOON_LANE_L2_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'monsoon-flooded-lane',
  plate: null,
  drawn: MONSOON_FLOODED_LANE_ROOM,
});

/**
 * Monsoon Lane Level 3's lane, High Tide, drawn by `monsoon-lane-room.ts`
 * (variant `'tide'`): the same chawl lane late on the same night, the moon out
 * and the sea coming up the lane.
 */
export const MONSOON_HIGH_TIDE_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #050a18 0%, #132340 30%, #30486a 46%, #1d3c56 60%, #142434 100%)',
  alt: 'The same Mumbai chawl lane late on the same night, at high tide: the lane opens at its far end onto the sea front, a full moon tearing through the clouds and laying a path of light on the Arabian Sea, the Sea Link strung with lights on the horizon, breakers bursting over the sea wall and the promenade lamps along it; at each wait a scooter rides along the sea road with a pillion under a black umbrella and its wave rolls down the lane; moonlit seawater over the whole lane, a fish shop shuttered against the tide and a blue Koli fishing boat moored to a ring in the left wall with its flags snapping, a lifebuoy on the family’s wall and Aai watching from the lit window upstairs, the home’s green door under its marigold toran on a raised doorstep behind sandbags, street lamps waiting to come on, slanting rain, and a wooden chair in front of the player, a little to one side.',
});

const MONSOON_LANE_L3_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'monsoon-high-tide',
  plate: null,
  drawn: MONSOON_HIGH_TIDE_ROOM,
});

/**
 * Shikara on Dal Lake Level 1's quiet canals, drawn by `shikara-lake-room.ts`:
 * a shikara at first light, the Zabarwan hills in haze behind it.
 */
export const SHIKARA_CANALS_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #1e2346 0%, #4a3d6b 24%, #d98a8e 42%, #f6c28b 50%, #5e5e86 55%, #1f5a63 62%, #123a44 100%)',
  alt: 'A walnut shikara on the quiet canals of Dal Lake at first light: a red-and-gold canopy over the seat, the boatman on a chair in the middle with a heart-shaped paddle, lotus beds and a willow bank, houseboats and the Zabarwan hills in morning haze under a rose and apricot sky, and mist on the water.',
});

const SHIKARA_DAL_LAKE_L1_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'shikara-canals',
  plate: null,
  drawn: SHIKARA_CANALS_ROOM,
});

/**
 * Shikara on Dal Lake Level 2's open lake, drawn by `shikara-lake-room.ts`
 * (variant `'open'`): the same shikara out on the open water in the wind.
 */
export const SHIKARA_OPEN_LAKE_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #3f7fb8 0%, #7fb3d8 30%, #cfe3ec 46%, #6f8f9a 52%, #1d5a6e 60%, #0f3a4a 100%)',
  alt: 'The same walnut shikara out on the open water of Dal Lake on a bright, windy morning: the boatman on a chair in the middle with a heart-shaped paddle and both feet lifted off the floorboards, lake water slopping over the gunwale into the foot well, choppy blue water with whitecaps and blowing spray, the Char Chinari island with its four chinar trees off to one side, Hari Parbat and its fort on the far shore, reeds and a little red pennant bending in the wind, cumulus clouds, and at the end a rainbow over the spray as the wind drops.',
});

const SHIKARA_DAL_LAKE_L2_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'shikara-open-lake',
  plate: null,
  drawn: SHIKARA_OPEN_LAKE_ROOM,
});

/**
 * Shikara on Dal Lake Level 3's floating market, drawn by `shikara-lake-room.ts`
 * (variant `'market'`): the same shikara among the market's boats in the last
 * blue light, no chair, the sun coming up at the end.
 */
export const SHIKARA_FLOATING_MARKET_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #0f1a3a 0%, #24346a 26%, #5a5a8e 42%, #c98a86 50%, #3d4a72 55%, #16304a 62%, #0b2233 100%)',
  alt: 'The same walnut shikara in the floating market on Dal Lake in the last blue light before sunrise: no chair, the boatman standing, then holding a sitting position in the air with hips back and knees bent while sweeping a heart-shaped paddle, vegetable and flower sellers\' boats crowded around with lanterns glowing, a shrine and willows on the bank, snow peaks catching the alpenglow, and at the end the sun coming up over the hills and the market.',
});

const SHIKARA_DAL_LAKE_L3_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'shikara-floating-market',
  plate: null,
  drawn: SHIKARA_FLOATING_MARKET_ROOM,
});

/**
 * Tea Garden of Darjeeling Level 1's lower slope, drawn by `tea-garden-room.ts`:
 * the path between two rows of tea on a Darjeeling hillside in the morning.
 */
export const TEA_LOWER_SLOPE_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #86B3D4 0%, #C3DAE2 22%, #F2E5C6 36%, #9DB4C4 42%, #5E8E66 50%, #245A38 66%, #1E5638 80%, #8A6A48 100%)',
  alt: 'A tea garden on a Darjeeling hillside in the morning: the player stands on a narrow earth path between two rows of clipped tea bushes, their flat tops at waist height and bright with new leaves, a woven bamboo basket on her back; silver oaks for shade, terraces of tea combed across the hills, the estate bungalow and prayer flags, the far blue ranges in haze with mist drifting in the valley, and at the end the mist lifts and the snows of Kanchenjunga appear; a wooden chair stands just behind her.',
});

const TEA_GARDEN_DARJEELING_L1_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'tea-lower-slope',
  plate: null,
  drawn: TEA_LOWER_SLOPE_ROOM,
});

/**
 * Tea Garden of Darjeeling Level 2's steep terrace, drawn by `tea-garden-room.ts`
 * (look `'terrace'`): a narrow terrace high on the hillside, the ground falling
 * away on one side.
 */
export const TEA_STEEP_TERRACE_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #5E9BCB 0%, #9CC3DE 24%, #DCE8E6 38%, #9DB4C4 44%, #5E8E66 52%, #245A38 66%, #1E5638 80%, #8A6A48 100%)',
  alt: 'A steep tea terrace high on a Darjeeling hillside in the morning: the player stands on a narrow earth path between two clipped tea bushes, their flat tops at waist height, a woven bamboo basket on her back; on her right the hillside climbs in rows of tea held up by dry-stone walls, on her left past the bush a stone lip and then nothing, the slope falling away into a valley filled with cloud, a river far below, a hill town strung along the ridge across the valley; at each call she lifts the foot farther from the glowing leaves and plucks on one leg, then puts the foot down and drops the leaves over her shoulder into the basket; at the end the cloud parts and the snows of Kanchenjunga appear; a wooden chair stands just behind her.',
});

const TEA_GARDEN_DARJEELING_L2_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'tea-steep-terrace',
  plate: null,
  drawn: TEA_STEEP_TERRACE_ROOM,
});

/**
 * Tea Garden of Darjeeling Level 3's ridge, drawn by `tea-garden-room.ts`
 * (look `'ridge'`): the very top of the garden, a ledge wide enough for one
 * foot, the valleys falling away on both sides into a sea of cloud.
 */
export const TEA_RIDGE_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #4F8FC4 0%, #94BEDC 24%, #E2ECEE 38%, #C9D6DE 46%, #EEF2F2 54%, #7E9A7C 64%, #2E5E3E 80%, #7A5E42 100%)',
  alt: 'The ridge at the very top of a Darjeeling tea garden in the morning: the player stands on a narrow earth ledge between two clipped tea bushes, their flat tops at waist height, a woven bamboo basket on her back; past the bushes on both sides the ground falls away into valleys filled with a sea of cloud, far ridges standing out of it like islands, prayer flags strung from tall poles snapping in the wind, a white chorten and dark cedars on a knoll; at each call she lifts the foot farther from the glowing leaves and keeps it up while she plucks, turns to look over the same shoulder and drops the leaves into the basket, and only then puts the foot down and faces the front; at the end the cloud parts and the snows of Kanchenjunga appear; a wooden chair stands just behind her.',
});

const TEA_GARDEN_DARJEELING_L3_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'tea-ridge',
  plate: null,
  drawn: TEA_RIDGE_ROOM,
});

/**
 * Boulders of Hampi Level 1's river bank, drawn by `hampi-river-room.ts`: the
 * bank of the Tungabhadra at sunrise, two flat granite rocks at the water's
 * edge, the boulder hills, the ruins and the temple across the river.
 */
export const HAMPI_RIVER_BANK_ROOM: DrawnRoom = Object.freeze({
  backdropCss: 'linear-gradient(180deg, #4B4677 0%, #B7A3C4 18%, #F2A487 34%, #FBC98E 44%, #C98E6E 52%, #5E8C96 62%, #2F5560 74%, #8C5A47 100%)',
  alt: 'Sunrise over the ruins of Hampi: the player stands, hands on hips, on one of two flat granite rocks at the edge of the Tungabhadra river, the rocks close together just above the water; across the river the boulder hills glow pink and gold, a temple gopuram and ruined mandapas stand among palms and banana groves, langur monkeys sit watching on the rocks, and the sun climbs as each landing turns a rock gold; a wooden chair stands on the bank just behind her.',
});

const BOULDERS_HAMPI_L1_SCENE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'hampi-river-bank',
  plate: null,
  drawn: HAMPI_RIVER_BANK_ROOM,
});

/** The studio defaults: no plate and no drawn room, so nothing shows. */
const NONE: InstructionScene = Object.freeze({
  rig: ADULT_FEMALE,
  setting: 'studio',
  plate: null,
  drawn: null,
});

/** Clip id → scene. */
const SCENES: Readonly<Record<string, InstructionScene>> = Object.freeze({
  'nagada-duel': NAGADA_DUEL_SCENE,
  'kabaddi-raiders-haryana': KABADDI_RAIDERS_HARYANA_SCENE,
  'bihu-boat-race': BIHU_BOAT_RACE_SCENE,
  'bhangra-kickback': BHANGRA_KICKBACK_SCENE,
  'zanskar-ice-crossing': ZANSKAR_ICE_CROSSING_SCENE,
  'stapu-champion-l1': STAPU_CHAMPION_L1_SCENE,
  'stapu-champion-l2': STAPU_CHAMPION_L2_SCENE,
  'stapu-champion-l3': STAPU_CHAMPION_L3_SCENE,
  'kathak-chakkar-l1': KATHAK_CHAKKAR_L1_SCENE,
  'kathak-chakkar-l2': KATHAK_CHAKKAR_L2_SCENE,
  'kathak-chakkar-l3': KATHAK_CHAKKAR_L3_SCENE,
  'mango-season-l1': MANGO_SEASON_L1_SCENE,
  'mango-season-l2': MANGO_SEASON_L2_SCENE,
  'mango-season-l3': MANGO_SEASON_L3_SCENE,
  'monsoon-lane-l1': MONSOON_LANE_L1_SCENE,
  'monsoon-lane-l2': MONSOON_LANE_L2_SCENE,
  'monsoon-lane-l3': MONSOON_LANE_L3_SCENE,
  'shikara-dal-lake-l1': SHIKARA_DAL_LAKE_L1_SCENE,
  'shikara-dal-lake-l2': SHIKARA_DAL_LAKE_L2_SCENE,
  'shikara-dal-lake-l3': SHIKARA_DAL_LAKE_L3_SCENE,
  'tea-garden-darjeeling-l1': TEA_GARDEN_DARJEELING_L1_SCENE,
  'tea-garden-darjeeling-l2': TEA_GARDEN_DARJEELING_L2_SCENE,
  'tea-garden-darjeeling-l3': TEA_GARDEN_DARJEELING_L3_SCENE,
  'boulders-hampi-l1': BOULDERS_HAMPI_L1_SCENE,
});

/** The staging for a clip. Never null: an unlisted clip gets `NONE`. */
export function sceneFor(clipId: string): InstructionScene {
  return SCENES[clipId] ?? NONE;
}

/**
 * Whether an activity's instruction screen shows the 3D demonstration.
 *
 * TRUE only where both halves exist — a clip AND a finished room. That is the
 * Nagada Duel, the Kabaddi Raiders of Haryana, the Bihu Boat Race, the Bhangra Kickback, the Zanskar Ice Crossing, Stapu Champion Levels 1, 2 and 3, Kathak Chakkar Levels 1, 2 and 3 and Mango Season Levels 1, 2 and 3, Monsoon Lane Levels 1, 2 and 3, Shikara on Dal Lake Levels 1, 2 and 3, Tea Garden of Darjeeling Levels 1, 2 and 3 and Boulders of Hampi Level 1 today; every other activity
 * keeps its existing 2D backdrop.
 */
export function showsDemonstration(clipId: string): boolean {
  return clipId in SCENES;
}
