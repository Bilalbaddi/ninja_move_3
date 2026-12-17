# Build the Stapu Champion · Level 1 "How it Works" 3D scene: Lane Practice (one-leg toe taps)

> Read this whole file before you start. Work through the steps in order. Do not skip the checks in Section 11. Do not say "done" unless every check passes.
>
> This is the **first of three** Stapu scenes. Level 2 and Level 3 have their own prompt files and will reuse the shared pieces you build here, so build them cleanly and keep their names exactly as given.

---

## 0. What you are building, and where it goes

Every activity has a **"How it Works" screen**: swipeable instruction cards, with a live 3D character behind them showing exactly how to perform the movement. In the activity flow it is the second "video", after the intro film. It is **not a video file**. It is a clip of joint angles played on the rigged body by the shared instruction-scene kit.

You have already built this for **The Nagada Duel**, **The Kabaddi Raiders of Haryana**, **The Bihu Boat Race**, **The Bhangra Kickback** and **The Zanskar Ice Crossing**. Build the same for **Stapu Champion · Level 1 — Lane Practice** (`stapu-champion-l1`), with the same kit and the same patterns. The quality bar is the **Great Warrior** and **Fish Tap** "How it Works" scenes in kriya-v3, where every step of the movement is shown clearly and correctly.

Today the Stapu instruction screen shows a plain black placeholder (`/games/stapu-champion/placeholder-black.svg`) because `showsDemonstration('stapu-champion-l1')` is false. Registering the scene in `settings.ts` is what switches the 3D demonstration on (`components/games/isotropy-flow/isotropy-flow-shell.tsx` already asks `showsDemonstration(config.id)` and renders `DemonstrationBackdrop`). Leave the black placeholder in place as the fallback.

**Workspace (the only place you edit):**
`C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move\src`

All kit paths below are under `components/games/shared/instruction-scene/`.

### Files to ADD
| New file | What it is | Modelled on |
|---|---|---|
| `clips/stapu-shared.ts` | **Shared by all three Stapu levels.** The measured rig constants, the solved hands-on-hips arms, the solved one-leg stance on either leg, and helpers to build a tap. | `clips/bhangra-kickback.ts` (solved tables, `rootShift` + planted-leg tilt, dense smoothstep keys) |
| `clips/stapu-champion-l1.ts` | The Level 1 clip: the taps, the six chapters, `scoredMovement`. | `clips/bhangra-kickback.ts` (chapters, exported timeline, header style) |
| `props/stapu-court-props.ts` | **Shared by all three levels.** The chalk court drawn on the lane floor, the glowing box, the stone, chalk puffs, the chalk scoreboard, the card highlights. Exports a factory per level; Level 1 only for now. | `props/bhangra-kickback-props.ts` |
| `stapu-lane.ts` | **Shared by all three levels.** The drawn lane, with a `variant` of `'afternoon'` (Level 1). Level 2 adds `'golden'` and Level 3 adds `'dusk'` later. | `bhangra-akhara.ts` / `zanskar-chadar.ts` |
| `__tests__/stapu-champion-l1-physical-rules.test.ts` | Real rig, 50 ms sampling, pass/fail table, detection report. | `__tests__/bhangra-kickback-physical-rules.test.ts` |
| `__tests__/stapu-champion-l1-anatomy.test.ts` | Checks on the authored clip data. | `__tests__/bhangra-kickback-anatomy.test.ts` |

### Files to EDIT (one row or branch each, the way the other five were added)
- `clips/registry.ts` and `props/registry.ts`: add `stapu-champion-l1`.
- `settings.ts`: add `STAPU_LANE_AFTERNOON_ROOM` (`DrawnRoom`) and `STAPU_CHAMPION_L1_SCENE`, and register `'stapu-champion-l1'`.
- `instruction-world.ts`:
  - add the `'stapu-lane-afternoon'` setting to `InstructionSetting`;
  - add its `FRAMING` row (Section 8);
  - add its lighting choice from an existing preset (do not add a new lighting system);
  - add its room-build branch (build `stapu-lane.ts` with `variant: 'afternoon'`) and place the chair the way the Bhangra branch places its chair.
- `src/config/isotropy/instruction-deck.ts`: replace the `STAPU_CHAMPION_L1` deck's `teach` cards with the six chaptered cards in Section 9. Keep its `lengthHeadline` ("About 120 seconds", which must keep matching `durationSeconds`), `lengthDetail` and `reads` as they are.

### Read-only references (never edit)
- `clips/bhangra-kickback.ts`. **This is the key technique file for this activity.** It shows how a standing body moves onto one leg with real physics: `rootShift` paired with a planted-leg tilt solved on the rig (`LEG_SHIFT`), so neither foot slides, lifts or sinks; the measured rest angles of this body (`THIGH_REST_BACK` 12.01, `SHIN_REST_BACK` 12.07, `ANKLE_FLAT`, `HIP_ABDUCT_0`, `SHIFT` 0.045); arms re-solved so the hands stay on a contact point (`ARM_SHIFT`).
- The kriya-v3 reference scenes (Great Warrior, Fish Tap, `clips/one-leg-stance.ts`), if the local copy `C:\Users\BILAL BUDDI\Downloads\kriya_updated\kriya-v3-main` is on this computer. GitLab origin: https://gitlab.com/kriyacare-group/kriya-v3. If the local copy is missing, use the Bhangra clip, which already carries the one-leg technique. Do not download anything.
- The Stapu engine, for every number: `src/lib/stapu/stapu-geometry.ts`, `stapu-taps.ts`, `stapu-slips.ts`, `stapu-control.ts`, `src/games/stapu-champion-l1/activity.ts`, `src/config/games/stapu-champion-l1.config.ts`.
- The Stapu story art, for the look of the lane: `src/components/games/shared/stapu-lane.tsx`, `stapu-lane-art.tsx` (Level 1, afternoon), `src/lib/stapu/stapu-palette.ts`, `src/lib/stapu/stapu-fx.ts` (how the chalk court, stone and puffs are drawn in the activity).

### Do NOT change
- Anything in `src/games/stapu-champion-l1/`, `src/lib/stapu/`, `src/components/games/stapu-champion-l1/` or the shared Stapu components (`stapu-lane*.tsx`, `stapu-overlay.tsx`, `stapu-final-board.tsx`, `stapu-report-view.tsx`).
- How the Nagada Duel, Kabaddi Raiders, Bihu Boat Race, Bhangra Kickback or Zanskar Ice Crossing scenes look or move. Their clips, props, rooms, framing rows and tests must stay exactly as they are. Do not edit the Bhangra clip to export its constants: **copy** the measured numbers you need into `clips/stapu-shared.ts`, with a comment naming where each came from.
- Any other activity. No new npm packages, no new 3D models, no downloads. The body is the existing `ADULT_FEMALE` rig.

---

## 1. Lessons from the last five scenes. Do not repeat these mistakes

The product owner rejected earlier versions for these reasons:

1. **Nagada Duel:** the body floated with the hands beside the hips, a hand sank through the floor, and the body swung like a seesaw.
2. **Kabaddi Raiders:** the character performed a *different exercise* from the steps. It kept the feet on the floor instead of lifting the legs.
3. **All of them at first:** too dark, too small in frame, and the target placed where the body reached it without doing the real movement.

What this means for Stapu:
- **The hands really rest on the hips** for the whole clip: palms on the sides of the pelvis, fingers forward, thumbs back, elbows out. Not floating beside the hips, not sunk into them.
- **The toes really touch the chalk** at every tap. A foot that hovers above the box is the wrong movement.
- **The box is where the engine puts it** (half a leg length from the standing ankle). Never move a box to where the foot happens to land. Move the foot to the box.

**Rule:** perform **exactly** the steps in Section 2. Do not simplify them or swap in an easier or different movement. If the rig makes a step hard, **stop and report**. Do not quietly change it.

---

## 2. The movement: follow EXACTLY

The product owner's steps (from the Seven Camera-Ready Balance Activities document, Level 1 — Lane Practice) are the final authority:

1. I place the phone upright about 3 metres in front of me, with my whole body in view. A chair back stands within arm's reach.
2. I stand on both feet with hands on hips. The camera measures my leg length, so the boxes are set fairly for my height.
3. The screen shows which leg to stand on first.
4. Two chalk boxes appear on the floor: one straight out to the side, and one across the front of my standing leg, on its far side.
5. I lift my free foot, reach out, tap the lit box lightly with my toes, and bring the foot back. I put no weight on the tapping foot.
6. Each clean tap slides the stone into the box. I complete five rounds of the two boxes, then switch legs.
7. A slip is counted if the tapping foot takes my weight, the standing foot moves, I hop, or my hands leave my hips.

Level 1 specifics: the boxes are close, about **half my leg length** away, and the free foot **may rest between taps**.

### Start position (steps 1–2)
- Standing tall, **facing the camera** (front view: the activity reads sideways movement, which the camera measures best).
- Feet hip-width apart, flat, toes forward. Knees straight but not locked. Pelvis level, trunk vertical, head level, eyes forward.
- **Hands on hips**, as described in Section 1, both elbows pointing out to the sides.
- **Chair:** a simple wooden chair, its backrest top at about hip height, **a little behind her on the side of the tapping foot** (her left while she stands on her right leg), within arm's reach. It is never touched in this demo. It must never cover the boxes, the tapping foot's path or her legs.

### Onto one leg (step 3)
- **Right leg first** (`GAME.STANDING = ['right', 'left']`; leg one stands on the RIGHT leg and taps with the LEFT foot).
- SHIFT: the pelvis moves over the right foot, both feet still flat (the Bhangra `rootShift` + solved planted-leg tilt technique).
- LIFT: the left foot leaves the floor, sole clear by at least 5 cm. The standing knee stays soft (not locked), the pelvis stays **level** (no drop on the free side), the trunk stays upright.

### One tap (step 5), in this order
1. **LIT:** the box lights while the free foot is home. She reacts after a short beat.
2. **REACH:** the free foot lifts and travels out, clear of the floor, toward the lit box. To let the toes reach the floor out there, the **standing knee bends a little** and the pelvis lowers, staying level and staying over the standing foot. Nothing else changes.
3. **TOUCH:** the toes land lightly **inside the box**, heel up, a quick touch. No weight goes onto the tapping foot: the pelvis does not move toward it.
4. **RETURN:** the foot lifts and comes straight back.
5. **HOME:** the toes rest lightly on the floor beside the standing foot (Level 1 allows the free foot to rest between taps), then the next box lights.

### The two boxes (step 4)
- **Side box:** straight out to the side of the free foot's own side (her left = the viewer's right while she stands on her right leg), level with her feet.
- **Cross box:** across the front of the standing leg, on its far side (her right = the viewer's left), drawn a little in front of the feet. On the way the free foot passes **in front of** the standing foot and shin, never behind and never through them.
- Order on each leg: **side, cross, side, cross…** (`L1_SEQUENCE`), five rounds.

### Switch legs (step 6)
- After the leg's rounds: both feet down, weight back to the middle, a short pause, then the same on the **left** leg, tapping with the right foot, everything mirrored.

### Controlled
- Smooth ease-in-out on every phase. No snap, no fling, no bounce. Calm, unhurried, never a race (the activity has no clock and nothing rewards speed).

### Never
- Lean the trunk sideways or forward to reach, or let the pelvis drop on the free side (the doctor's report reads trunk lean and hip drop as faults).
- Let the standing foot slide, pivot, lift its heel or sink. No hopping.
- Put weight on the tapping foot, or leave the toes in the box.
- Let the hands leave the hips, slide off them or pass into the body.
- Let the tapping leg touch or pass through the standing leg, the chair or the floor outside a tap.
- Swing the foot behind the standing leg for the cross box.

---

## 3. What the activity actually measures (read this in code, then match it)

Read the code yourself and confirm. If any number here differs from the code, **use the code's** and say so in your report.

| Code | Meaning | What the demo must do |
|---|---|---|
| `bodySizes().LL` (`stapu-geometry.ts`) | leg length: hip–knee + knee–ankle, averaged over both legs, measured in the two-feet calibration stance | compute LL the same way from the demo's projected landmarks in the start pose, and place every box in LL from it |
| `signedGap(freeAnkle.x, plantAnchor, own, aspect, LL)` | `g`: sideways gap from the planted standing ankle to the free **ankle**, in LL; positive on the free foot's own side, negative once it has crossed | side tap: `g` at the touch **0.45–0.55**; cross tap: `g` **−0.45 to −0.55** |
| `L1_BOX_DISTANCE = 0.5`, `L1_BOX_HALF_LL = 0.14`, `L1_BOX_DEPTH_LL = 0.22` | box centre half a leg out; a touch counts from the near edge (0.36 LL) outward | draw the box at exactly this size and place; the toes land inside it |
| `TAP_FLOOR_TOL` (toe 0.12, ankle 0.22 LL), `footAtFloor` | the free foot is "at floor level" | at the touch the toe is truly on the floor (≤ 1 cm in 3D) |
| `HOME_G_MIN 0`, `HOME_G_MAX 0.35` | home: free foot at floor level within 0.35 LL on its own side | between taps the toes rest at `g` **0.15–0.30** |
| `TOUCH_DWELL_MS 60`, `FOOT_IN_BOX_MAX_MS 900` | a touch needs 60 ms in the box; more than 900 ms is weight on the foot | toes in the box **200–350 ms** |
| `HOME_SETTLE_MS 150`, `RELIGHT_MS 500`, `CLEAN_RETURN_MS 3000` | home this long ends an attempt; the next box lights 500 ms later; clean = home within 3 s of the touch | home rest ≥ 300 ms before the next box lights; return well inside 3 s |
| `HIP_SHIFT_LL 0.2` (`stapu-slips.ts`) | the hip mid-point moving toward the tapping foot by this much, with that foot on the floor, = weight on it | hip mid-point toward the free side **≤ 0.08 LL** at all times |
| `FOOT_STILL_LL 0.05`, `FOOT_STILL_MS 300` | a free foot resting on the floor outside home and box = foot down | the free foot never rests on the floor outside home or the box |
| `HOP_LIFT_LL 0.08`, `STAND_MOVE_LL 0.1` | standing ankle rising or sliding | standing ankle drift ≤ 0.5 cm, lift 0 |
| `HANDS_OFF_SW 0.45`, `HANDS_REARM_SW 0.25` | wrist-to-own-hip distance minus its calibration baseline, in shoulder widths | wrist excess **≤ 0.10 SW** all through |
| `GAME.ATTEMPTS_PER_LEG 10`, `L1_SEQUENCE`, `GAME.STANDING` | five rounds of side then cross; right leg first | the demo order follows these exactly |

Landmark mapping for every check: ankle = `Bip01_L/R_Foot` origin, toe = tip of `Bip01_L/R_Toe0`, knee = `Calf` origin, hip = `Thigh` origin, shoulder = `UpperArm` origin, wrist = `Hand` origin, nose = the head's front.

**Which view:** project these points into the **phone's** view, the way the engine sees them: use `PropContext.toCamera` (it undoes the reader's view yaw) and a pinhole camera 3 m in front of her, upright, at about hip height, 2D only. Report the demo camera's numbers too, but the pass/fail uses the phone view.

The prop layer must **copy** the engine constants it uses (as `props/bhangra-kickback-props.ts` does, so the engine never enters this bundle), and the anatomy test must assert each copy equals the engine's value, imported from `src/lib/stapu/*`.

Write what the engine measures, with the numbers you actually used, into the clip's `scoredMovement` string, the way the Bhangra clip does.

---

## 4. Pose targets (measure them on the real rig, do not guess)

Posed joint angles in this kit are **absolute in the body's standing frame** (see `clip-types.ts` and the Bhangra clip header). Solve every pose numerically on the real rig with a throwaway solver, hard-code the results as tables, and have the test re-measure them, exactly as the Bhangra clip did.

| | Two-foot start | One-leg stance | Side tap (touch) | Cross tap (touch) | Home rest |
|---|---|---|---|---|---|
| Standing foot | flat | flat, planted (drift ≤ 0.5 cm) | planted | planted | planted |
| Standing knee interior angle | 175–180° | 170–178° | 150–175° | 140–170° | 170–178° |
| Free foot | flat, hip-width | sole ≥ 5 cm off the floor | toes on the floor (≤ 1 cm), heel up, `g` 0.45–0.55 | toes on the floor, `g` −0.45 to −0.55, 10–20 cm in front of the standing toes | toes resting lightly, `g` 0.15–0.30 |
| Pelvis level (hip-height difference) | ≤ 1 cm | ≤ 2 cm | ≤ 2 cm | ≤ 2 cm | ≤ 2 cm |
| Hip mid-point toward the free side, from the standing ankle | — | ≤ 0.08 LL | ≤ 0.08 LL | ≤ 0.08 LL | ≤ 0.08 LL |
| Trunk tilt from vertical | 0° (±2) | ≤ 3° | ≤ 5° sideways, ≤ 5° forward | ≤ 5° sideways, ≤ 8° forward | ≤ 3° |
| Hands | on hips | on hips (≤ 1 cm) | on hips (≤ 1 cm) | on hips (≤ 1 cm) | on hips |

Notes:
- **Keep the spine, chest and pelvis unposed relative to each other**, so the trunk is rigid and the hands-on-hips contact is true by construction. The reach comes from the legs only: the standing hip, knee and ankle (re-solved for every pelvis drop and shift so the standing foot stays exactly planted) and the free leg.
- The cross tap is the hard one: the free foot crosses about 40 cm past the standing ankle. Expect the standing knee to bend more and the free hip to flex and adduct. If the rig cannot reach the cross box with every rule in Section 5 passing, **stop and report** the closest reach you could make. Do not move the box.
- **Balance must be physically believable.** Compute the whole-body centre of mass from Winter's segment mass fractions (head and neck 0.081, trunk 0.497, upper arm 0.028, forearm 0.016, hand 0.006, thigh 0.100, shank 0.0465, foot 0.0145, each limb per side) at the segments' mid-points. On one leg, its floor projection stays over the standing foot: within 4 cm of the foot's long axis and between heel and toe. Shift the pelvis over the standing foot (a little further than for a plain one-leg stance) to compensate for the free leg reaching out.

---

## 5. Physical rules the animation must obey in every frame

1. **Correct orientation.** She faces the reader. Knees bend forward, never backward or sideways.
2. **Standing foot planted.** Ankle and toe keep the same world position (drift ≤ 0.5 cm), sole at floor height (±0.5 cm), heel never lifts, for the whole leg.
3. **Real taps.** At every touch the free toes are on the floor (≤ 1 cm) inside the drawn box. Between taps the free foot is either clear of the floor (≥ 2 cm, sole) or resting at home.
4. **Nothing below the floor.** No bone and no skinned-mesh vertex goes below the floor.
5. **No self-collision.** The free leg stays at least 3 cm from the standing leg everywhere, and passes **in front** of the standing foot and shin for the cross box. No leg passes through the chair or the body.
6. **Hands on the hips.** Each wrist stays within 1 cm of its contact spot on the pelvis; the palm touches the skin (no gap over 1 cm, no penetration).
7. **Trunk upright, pelvis level.** Within the Section 4 limits; the head stays level.
8. **Balance.** The centre-of-mass rule in Section 4 holds at every one-leg instant.
9. **Smooth.** Ease-in-out (`smooth`), dense keys along each moving phase as in the Bhangra clip. No `launch` or `fall` eases in this level, no snapping, no teleporting. Nothing moves during holds.
10. **Real scale.** Use the rig's measured lengths. She is 1.70 m; convert centimetres to scene units.

---

## 6. The story world: `stapu-lane.ts`, variant `'afternoon'`

From the activity: *It is the summer holidays and the whole lane is playing stapu. The lane champion has challenged me. The rule is simple: one foot stays planted on the ground, and the other foot slides the stone into each chalk box. Level 1: a small court to warm up.*

Match what the player sees in the activity (`stapu-lane-art.tsx`), so the demo and the real screen feel like the same lane:
- A quiet lane on a summer-holiday afternoon, warm sun from the top right, dappled leaf light.
- Packed earth or old stone paving underfoot, pale enough for chalk to read. Painted house walls (the teal wall of the art), a house step (otla), an electric pole.
- A neem branch, paper bunting in the Stapu kite colours, a paper kite caught in the branch.
- Two friends on the house step and the lane champion leaning on the pole, arms folded, a small gold crown: simple low-detail figures, set well back at the edges, never competing with her.
- Colours from `src/lib/stapu/stapu-palette.ts` (`STAPU_CHALK`, `STAPU_MARIGOLD`, `STAPU_TERRACOTTA`, the kite colours).
- The **chair** she keeps within reach is part of the room (Section 2).
- Add `STAPU_LANE_AFTERNOON_ROOM` with a first-paint `backdropCss` gradient in the lane's colours and an `alt` sentence, like the other rooms.
- Lighting: pick the existing preset that reads as bright, warm afternoon light (try `'evening'` and `'dawn'` and choose on screen). Do not add a new lighting system.
- Build the file so Level 2 (`'golden'`) and Level 3 (`'dusk'`) can be added as variants without touching the afternoon look.
- The room must **never** cover or overlap her legs, the tapping foot's path, the chalk court or the stone. She is the hero of the frame and clearly lit.

---

## 7. The chalk court and markers (`props/stapu-court-props.ts`)

Draw the game's own elements in the same colours and shapes the activity uses (`stapu-fx.ts`), so what the reader learns transfers:
- **Chalk court on the floor:** a small hand-drawn chalk centre mark around the standing foot, the **side box** and the **cross box** as chalk rectangles of the engine's size (width `2 × L1_BOX_HALF_LL`, depth `L1_BOX_DEPTH_LL`), centred `L1_BOX_DISTANCE` from the standing ankle in the phone view, the cross box a little in front (`CROSS_DROP_LL` reads as in front). Chalk weight bold enough to read on a phone (`L1_COURT_BOLD`).
- **Lit box:** the box being called glows in marigold when it lights (Section 2 LIT), and dims after its outcome.
- **The stone:** a flat stone (`STAPU_STONE_LIGHT` / `STAPU_STONE_DARK`) slides into the box with a **chalk puff** on each clean tap, at the moment the free foot gets home (a tap counts once the foot is back, as in the engine).
- **Chalk scoreboard** at the top right: "You" and "Champion", the stones counting up for her. Cap the count at the attempts the clip shows.
- **Card highlights** (Section 9): the card-3 glow on the standing hip and seat (the muscles that keep the pelvis level on one leg), the card-4 faint chalk arrow showing the path in front of the standing foot, the card-5 plumb line from the standing ankle up through the hip mid-point.
- No marker may intersect her body. Every prop sits in the stage group so it follows the view's tilt and the card-3 push-in.

---

## 8. Camera and framing (the `'stapu-lane-afternoon'` FRAMING row)

- **Front view**, the way the phone sees her. `viewYawDeg` between −15° and +15°: choose on screen so that the cross-over (free foot passing in front of the standing foot) reads clearly and the far box is not hidden. Write the reason in a comment, as the other rows do.
- **Raised** (`tiltDeg` about 15–25°) so the chalk boxes on the floor read as boxes, not lines.
- Standing body at about **50–58% of the container height**. Her whole body, both boxes, the chair and the tapping foot at every tap stay in frame, clearly above the card panel. Use `shiftX` / `maxWidthFrac` if the court needs room on a narrow phone.
- Camera still, except the kit's existing card-3 push-in.

---

## 9. Cards and chapters

The clip has **chapters**, one per card, played by the deck, exactly like the Bhangra Kickback (`ClipChapter`, `BHANGRA_CHAPTERS`). Between chapters she rests in a still pose, so every chapter starts from it.

Deck rules (from `instruction-deck.ts`): at most 6 cards, **no digits** other than the round length, no clinical claim, only existing `CardMotion` values. Say "activity", never "game". Six teaching cards fill the cap, so like Bhangra there is no separate length or "what we read" card. Give each card an `ms` long enough to play its chapter fully (its span divided by its rate, plus a little).

| # | eyebrow | headline | detail | motion | 3D chapter |
|---|---|---|---|---|---|
| 1 | How it works | **Tap the glowing box** | Stand on one leg, hands on hips. Tap the glowing chalk box lightly with your toes, then bring your foot back. | tap | On the right leg: one round, side then cross, at normal pace. The stone slides in after each clean tap. |
| 2 | Where you stand | **One leg, hands on hips** | Three metres back, whole body in view, a chair back within reach behind you. Right leg first. | approach | Two-foot start, hands on hips, held still; then the SHIFT and LIFT onto the right leg; held still on one leg. The chair is clearly visible. |
| 3 | The move | **Reach, touch, come back** | A quick, light touch with your toes. No weight goes onto the tapping foot. | tap | One side tap at half speed (`rate: 0.5`), with the hip-and-seat glow and the kit's push-in. REACH, TOUCH and RETURN must read as three distinct stages. |
| 4 | The other box | **Across the front** | The second box sits across the front of your standing leg. Pass your foot in front, tap, and come back. | reach | One cross tap at normal pace, with the faint chalk arrow showing the path in front of the standing foot. |
| 5 | Watch for this | **Keep your standing foot still** | Hands stay on your hips and your standing foot stays planted. You may rest your toes between taps. | hold | One round at normal pace, with the plumb line from the standing ankle through the hips staying upright, and the toes resting at home between the taps. |
| 6 | Halfway | **Five rounds, then swap legs** | Every clean tap slides your stone into the box. Then the same on your left leg. | clock | Two rounds at normal pace on the right leg, the scoreboard counting; both feet down, weight to the middle; then onto the **left** leg and one mirrored round (tapping with the right foot). |

**Timing of one tap at normal pace** (choose within these and keep every tap the same):

| Phase | ms |
|---|---|
| LIT, free foot still home (reaction) | 300 |
| REACH (lift, travel out, standing knee bends) | 500–600 |
| TOUCH (toes in the box) | 200–350 |
| RETURN (lift, travel back) | 500–600 |
| HOME rest (toes resting, before the next box can light) | ≥ 650 (covers `HOME_SETTLE_MS` + `RELIGHT_MS`) |

Set the clip's `stillAtMs` (the reduced-motion still) to the middle of a side-tap TOUCH, the position that most needs teaching.

---

## 10. Detection report (report only)

In the physical-rules test, project the demo's landmarks into the phone view (Section 3) every 50 ms and feed them through the **real, unmodified pure engine pieces**: `StapuTapMachine` with `fixedDistancePolicy(L1_BOX_DISTANCE)` and `{ boxHalf: L1_BOX_HALF_LL }`, `startLeg(leg, L1_SEQUENCE, t)`, and `StapuSlipDetector`. Build each `TapFrame` and `SlipFrame` exactly the way `src/games/stapu-champion-l1/activity.ts` builds them (read its frame handler; reproduce the glue, including the floor lines and the calibration baselines taken from the two-foot start). Report per tap:
- `g` at the touch, the peak `g`, and the box;
- the outcome the machine filed (every demo tap must be `clean`);
- any slip event (there must be none);
- the largest hip shift toward the free side and the largest wrist excess.

**Do not change any file in `src/games/stapu-champion-l1/` or `src/lib/stapu/`.**

---

## 11. Prove it is correct (required before saying done)

1. `npx tsc --noEmit`: zero errors.
2. `npx vitest run src/components/games/shared/instruction-scene`: all tests pass, including the **existing** Nagada, Kabaddi, Bihu, Bhangra and Zanskar tests (nothing of theirs may change).
3. The new physical-rules test loads the real `adult-female.glb` (like the Bhangra test), samples every 50 ms across **every chapter**, prints a pass/fail table and asserts every row:

| Check | Pass condition |
|---|---|
| Standing foot planted | ankle and toe drift ≤ 0.5 cm per leg, sole = floor ± 0.5 cm, heel never lifts |
| Taps are real | at every touch the toe is ≤ 1 cm above the floor and inside the drawn box |
| Box distance | side `g` at touch 0.45–0.55; cross `g` −0.45 to −0.55 (phone view) |
| Free foot clear | sole ≥ 2 cm above the floor everywhere except the touch and home rest |
| Nothing below floor | min bone and vertex height ≥ floor |
| No collision | free leg ≥ 3 cm from the standing leg, chair and body; cross path in front of the standing foot |
| Hands | wrists within 1 cm of their contact spots; palm-to-skin gap ≤ 1 cm, no penetration; wrist excess ≤ 0.10 SW |
| Trunk | within the Section 4 limits; head level |
| Pelvis level | hip-height difference ≤ 2 cm |
| No weight on the tap | hip mid-point toward the free side ≤ 0.08 LL |
| Balance | centre of mass over the standing foot (Section 4) at every one-leg instant |
| Touch time | toes in the box 200–350 ms (well under `FOOT_IN_BOX_MAX_MS`) |
| Order | right leg first; side, cross, side, cross…; the mirrored round on the left leg |
| Engine copies | every constant the props or clip copy equals the engine's |
| Detection | Section 10: every demo tap is `clean`, no slips |

4. **Screenshots:** start the dev server and open `/dev/instruction-scene?clip=stapu-champion-l1` (the existing dev harness). Also open the real activity flow up to the instruction screen. Use Playwright; Chromium is pre-installed, so do not run `playwright install`. At 390×844 and at 820×1180, for every card capture the **one-leg stance**, the **middle of the REACH**, the **TOUCH** and **back home**. Save them to `Claude outputs/stapu-l1-how-it-works-check/`.
5. **Look at every screenshot** and write one line each on what it actually shows. Example: "Card 1, side touch: on the right leg, hands on hips, pelvis level, left toes inside the glowing side box, heel up, right foot flat."
   - If any screenshot shows a lean, a dropped hip, a foot hovering above the box, a hand off or through the hip, the free leg behind or through the standing leg, a hidden box, or a dark or tiny character, **fix it and re-run**.

---

## 12. Report back

- Files added and changed, one line each.
- The final pose numbers (Section 4 table with measured values), the centre-of-mass margins, and the `FRAMING` row with its reasoning.
- The pass/fail table and the per-tap detection report.
- The screenshot folder and your one line per screenshot.
- Anything you could not make match, and why. Do not claim it works if any check failed.

---

## 13. Working style (to avoid getting stuck)

- Small steps, in this order, each checked before the next:
  1. hands on hips, solved and measured, in the two-foot start, with a screenshot;
  2. SHIFT and LIFT onto the right leg (one-leg stance), checked by the test and a screenshot;
  3. one side tap;
  4. one cross tap;
  5. mirror everything for the left leg;
  6. chapters and cards;
  7. room, court, stone, scoreboard.
- Reuse the kit and the Bhangra patterns. Do not build a new renderer, camera or lighting system.
- If anything here conflicts with what you find in the code, **stop and report**. Do not guess.
