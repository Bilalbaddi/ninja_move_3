K = 'src/components/games/shared/instruction-scene/'


def edit(p, pairs):
    s = open(p, encoding='utf8', newline='').read()
    assert '\r\n' not in s, p
    for a, b in pairs:
        assert s.count(a) == 1, (p, a[:70], s.count(a))
        s = s.replace(a, b)
    open(p, 'w', encoding='utf8', newline='\n').write(s)


edit(K + '__tests__/stapu-champion-l2-physical-rules.test.ts', [
    ("l1Hash === '2a8e8a4e'", "l1Hash === 'b92eef09'"),
    ("(before: 2a8e8a4e)", "(before: b92eef09)"),
])

edit(K + 'instruction-world.ts', [
    ("""                (variant `'afternoon'`; Levels 2 and 3 add their own).
 */""", """                (variant `'afternoon'`; Levels 2 and 3 add their own).
 *   stapu-lane-golden Stapu Champion Level 2: the same lane at golden hour,
 *                the champion chalking a bigger court (variant `'golden'`).
 */"""),
    ("""  | 'stapu-lane-afternoon';""", """  | 'stapu-lane-afternoon' | 'stapu-lane-golden';"""),
    ("""  // Stapu Champion Level 1's toe taps: see STAPU_FRAMING above.
  'stapu-lane-afternoon': STAPU_FRAMING,
});""", """  // Stapu Champion Level 1's toe taps: see STAPU_FRAMING above.
  'stapu-lane-afternoon': STAPU_FRAMING,
  // Stapu Champion Level 2's growing court: see STAPU_GOLDEN_FRAMING above.
  'stapu-lane-golden': STAPU_GOLDEN_FRAMING,
});"""),
    ("""const FRAMING: Readonly<Record<InstructionSetting, Framing>> = Object.freeze({""", """/**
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

const FRAMING: Readonly<Record<InstructionSetting, Framing>> = Object.freeze({"""),
    ("""    const byHips = setting === 'bhangra-akhara' || setting === 'zanskar-chadar' || setting === 'stapu-lane-afternoon';""",
     """    const byHips = setting === 'bhangra-akhara' || setting === 'zanskar-chadar' || setting === 'stapu-lane-afternoon'
      || setting === 'stapu-lane-golden';"""),
    ("""        // The Stapu lane's bright, warm summer afternoon reads best under the same.
        : setting === 'bihu-riverbank' || setting === 'bhangra-akhara' || setting === 'stapu-lane-afternoon' ? 'evening' : 'dawn',""",
     """        // The Stapu lane's bright, warm summer afternoon reads best under the same,
        // and so does its golden hour: the warm preset keeps her clearly lit, and the
        // room's own grade (`stapu-lane.ts`, `'golden'`) supplies the low amber sun.
        : setting === 'bihu-riverbank' || setting === 'bhangra-akhara' || setting === 'stapu-lane-afternoon'
          || setting === 'stapu-lane-golden' ? 'evening' : 'dawn',"""),
    ("""      if (setting === 'stapu-lane-afternoon' && stage) {
        lane = buildStapuLaneRoom(ctx, stage, framing.floor, framing.bodyHeight, 'afternoon');
      }""", """      if (setting === 'stapu-lane-afternoon' && stage) {
        lane = buildStapuLaneRoom(ctx, stage, framing.floor, framing.bodyHeight, 'afternoon');
      }

      if (setting === 'stapu-lane-golden' && stage) {
        lane = buildStapuLaneRoom(ctx, stage, framing.floor, framing.bodyHeight, 'golden');
      }"""),
])

edit(K + 'settings.ts', [
    ("""/** The studio defaults: no plate and no drawn room, so nothing shows. */""", """/**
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

/** The studio defaults: no plate and no drawn room, so nothing shows. */"""),
    ("""  'stapu-champion-l1': STAPU_CHAMPION_L1_SCENE,
});""", """  'stapu-champion-l1': STAPU_CHAMPION_L1_SCENE,
  'stapu-champion-l2': STAPU_CHAMPION_L2_SCENE,
});"""),
    ("the Zanskar Ice Crossing and Stapu Champion Level 1 today;", "the Zanskar Ice Crossing and Stapu Champion Levels 1 and 2 today;"),
])

edit(K + 'clips/registry.ts', [
    ("import { STAPU_CHAMPION_L1_CLIP } from './stapu-champion-l1';", "import { STAPU_CHAMPION_L1_CLIP } from './stapu-champion-l1';\nimport { STAPU_CHAMPION_L2_CLIP } from './stapu-champion-l2';"),
    ("  [STAPU_CHAMPION_L1_CLIP.id]: STAPU_CHAMPION_L1_CLIP,\n});", "  [STAPU_CHAMPION_L1_CLIP.id]: STAPU_CHAMPION_L1_CLIP,\n  [STAPU_CHAMPION_L2_CLIP.id]: STAPU_CHAMPION_L2_CLIP,\n});"),
])
edit(K + 'props/registry.ts', [
    ("import { stapuChampionL1StageProps } from './stapu-court-props';", "import { stapuChampionL1StageProps, stapuChampionL2StageProps } from './stapu-court-props';"),
    ("  'stapu-champion-l1': stapuChampionL1StageProps(),\n});", "  'stapu-champion-l1': stapuChampionL1StageProps(),\n  'stapu-champion-l2': stapuChampionL2StageProps(),\n});"),
])

edit('src/config/isotropy/instruction-deck.ts', [
    ("""const STAPU_CHAMPION_L2: TeachingDeck = {
  teach: [
    { id: 'reach', eyebrow: 'How it works', headline: 'Reach for the glowing box', detail: 'Stand on one leg, hands on hips. A light toe tap with your other foot, then foot back.', motion: 'reach' },
    { id: 'grows', eyebrow: 'What changes', headline: 'The court grows', detail: 'Every clean tap moves that box further out. Two misses in a row close it.', motion: 'tap' },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Three metres back', detail: 'Whole body in view, with room on both sides. Keep a chair back within reach, on your tapping-foot side.', motion: 'approach' },
    { id: 'swap', eyebrow: 'Halfway', headline: 'Then swap legs', detail: 'When both boxes have closed on your right leg, the same on your left.', motion: 'clock' },
  ],""", """// Six teaching cards, each with its own 3D chapter (`clips/stapu-champion-l2.ts`'s
// STAPU_L2_CHAPTERS) and a duration long enough to show it. Six fills the cap, so
// this deck has no length or "what we read" card.
const STAPU_CHAMPION_L2: TeachingDeck = {
  teach: [
    { id: 'reach', eyebrow: 'How it works', headline: 'Reach for the glowing box', detail: 'Stand on one leg, hands on hips. A light toe tap with your other foot, then foot back.', motion: 'reach', ms: 6500 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Room on both sides', detail: 'Three metres back, whole body in view. Keep a chair back within reach, on your tapping-foot side.', motion: 'approach', ms: 5800 },
    { id: 'sink', eyebrow: 'The move', headline: 'Sink to reach further', detail: 'Bend your standing knee a little more, keep your hips level and your body tall, and touch lightly.', motion: 'tap', ms: 6100 },
    { id: 'grows', eyebrow: 'What changes', headline: 'The court grows', detail: 'Every clean tap moves that box further out. Your friends cheer each new farthest reach.', motion: 'tap', ms: 5800 },
    { id: 'misses', eyebrow: 'Watch for this', headline: 'Two misses close a box', detail: 'Cannot reach it? Bring your foot back without putting it down. Two misses in a row close that box.', motion: 'hold', ms: 13600 },
    { id: 'swap', eyebrow: 'Halfway', headline: 'Then swap legs', detail: 'When both boxes have closed, the same on your left leg. The court starts small again.', motion: 'clock', ms: 10000 },
  ],"""),
])
print('ok')
