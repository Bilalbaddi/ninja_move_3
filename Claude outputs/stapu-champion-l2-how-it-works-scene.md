# Build the Stapu Champion · Level 2 "How it Works" 3D scene: The Big Court (the growing reach)

> Read this whole file before you start. Work through the steps in order. Do not skip the checks in Section 11. Do not say "done" unless every check passes.
>
> This is the **second of three** Stapu scenes. It builds on the shared pieces made for Level 1. **Before anything else, check that these exist:** `clips/stapu-shared.ts`, `clips/stapu-champion-l1.ts`, `props/stapu-court-props.ts`, `stapu-lane.ts`, and that `npx vitest run src/components/games/shared/instruction-scene` passes. If any is missing or failing, **stop and tell me to run the Level 1 prompt first.**

---

## 0. What you are building, and where it goes

Every activity has a **"How it Works" screen**: swipeable instruction cards, with a live 3D character behind them showing exactly how to perform the movement. In the activity flow it is the second "video", after the intro film. It is **not a video file**. It is a clip of joint angles played on the rigged body by the shared instruction-scene kit.

You have built this for the Nagada Duel, Kabaddi Raiders, Bihu Boat Race, Bhangra Kickback, Zanskar Ice Crossing and **Stapu Champion · Level 1**. Build the same for **Stapu Champion · Level 2 — The Big Court** (`stapu-champion-l2`), reusing the Level 1 pieces. The quality bar is the **Great Warrior** and **Fish Tap** "How it Works" scenes in kriya-v3.

Level 2 is the same light toe tap as Level 1, standing on one leg with the hands on the hips, but **the court grows**: each box starts at half a leg length and moves further out after every clean tap, until the player can no longer reach it. The demo must teach exactly that: the reach getting longer, the standing knee sinking a little more to allow it, and what happens when a box is out of reach.

Registering the scene in `settings.ts` is what switches the 3D demonstration on (the flow already asks `showsDemonstration(config.id)`). Leave the black placeholder in place as the fallback.

**Workspace (the only place you edit):**
`C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move\src`

All kit paths below are under `components/games/shared/instruction-scene/`.

### Files to ADD
| New file | What it is | Modelled on |
|---|---|---|
| `clips/stapu-champion-l2.ts` | The Level 2 clip: the growing ladder of taps, the misses, the six chapters, `scoredMovement`. Uses `clips/stapu-shared.ts`. | `clips/stapu-champion-l1.ts` |
| `__tests__/stapu-champion-l2-physical-rules.test.ts` | Real rig, 50 ms sampling, pass/fail table, detection report. | `__tests__/stapu-champion-l1-physical-rules.test.ts` |
| `__tests__/stapu-champion-l2-anatomy.test.ts` | Checks on the authored clip data. | `__tests__/stapu-champion-l1-anatomy.test.ts` |

### Files to EDIT (additive only)
- `clips/stapu-shared.ts`: add what the deeper reach needs (deeper solved rows for the standing leg). **Do not change any value Level 1 uses.**
- `props/stapu-court-props.ts`: add a Level 2 factory with the growing court (Section 7). Level 1's factory must draw exactly as before.
- `stapu-lane.ts`: add the `'golden'` variant (Section 6). The `'afternoon'` variant must look exactly as before.
- `clips/registry.ts` and `props/registry.ts`: add `stapu-champion-l2`.
- `settings.ts`: add `STAPU_LANE_GOLDEN_ROOM` (`DrawnRoom`) and `STAPU_CHAMPION_L2_SCENE`, and register `'stapu-champion-l2'`.
- `instruction-world.ts`: add the `'stapu-lane-golden'` setting, its `FRAMING` row (Section 8), its lighting choice from an existing preset, and its room-build branch (with the chair, as Level 1 does).
- `src/config/isotropy/instruction-deck.ts`: replace the `STAPU_CHAMPION_L2` deck's `teach` cards with the six chaptered cards in Section 9. Keep its `lengthHeadline` ("About 180 seconds", which must keep matching `durationSeconds`), `lengthDetail` and `reads`.

### Read-only references (never edit)
- `clips/stapu-champion-l1.ts`, `clips/bhangra-kickback.ts` (one-leg technique, solved tables).
- The kriya-v3 reference scenes (Great Warrior, Fish Tap, `clips/one-leg-stance.ts`) at `C:\Users\BILAL BUDDI\Downloads\kriya_updated\kriya-v3-main` if it is on this computer. GitLab origin: https://gitlab.com/kriyacare-group/kriya-v3. Do not download anything.
- The Stapu engine, for every number: `src/lib/stapu/stapu-geometry.ts`, `stapu-taps.ts`, `stapu-staircase.ts`, `stapu-slips.ts`, `stapu-control.ts`, `src/games/stapu-champion-l2/activity.ts`, `src/config/games/stapu-champion-l2.config.ts`.
- The Stapu story art: `src/components/games/shared/stapu-lane.tsx`, `stapu-lane-golden.tsx` (Level 2), `src/lib/stapu/stapu-palette.ts`, `src/lib/stapu/stapu-fx.ts` (how the growing court, the box moving out and the closed box are drawn in the activity).

### Do NOT change
- Anything in `src/games/stapu-champion-l2/`, `src/lib/stapu/`, `src/components/games/stapu-champion-l2/` or the shared Stapu components.
- How **Stapu Level 1** or any other scene looks or moves. Their clips, props, rooms, framing rows and tests must stay exactly as they are, and the Level 1 tests must still pass unchanged.
- Any other activity. No new npm packages, no new 3D models, no downloads. The body is the existing `ADULT_FEMALE` rig.

---

## 1. Lessons from the earlier scenes. Do not repeat these mistakes

1. **Nagada Duel:** the body floated, a hand went through the floor, and the body swung like a seesaw.
2. **Kabaddi Raiders:** the character performed a *different exercise* from the steps.
3. **Early versions:** too dark, too small, and the target placed where the body reached it without doing the real movement.

What this means for Level 2:
- **The hands really rest on the hips** the whole time, exactly as in Level 1.
- **The toes really touch the chalk** at every clean tap. Only the deliberate misses (Section 2) stop short, and then the foot stays in the air.
- **Every box sits where the engine's staircase puts it.** Never move a box to where the foot happens to land. The farther boxes are reached by the body doing more (a deeper standing knee), not by cheating the box closer.
- **The demo is honest about the limit.** She has a true farthest reach. Boxes inside it are tapped cleanly; a box beyond it is missed. The sequence of boxes must be exactly the one the real `StapuStaircase` produces for her reach.

**Rule:** perform **exactly** the steps in Section 2. If the rig cannot do a step, **stop and report**. Never quietly change the movement.

---

## 2. The movement: follow EXACTLY

The product owner's steps (Seven Camera-Ready Balance Activities, Stapu Champion) are the final authority:

1. I place the phone upright about 3 metres in front of me, with my whole body in view. A chair back stands within arm's reach.
2. I stand on both feet with hands on hips. The camera measures my leg length, so the boxes are set fairly for my height.
3. The screen shows which leg to stand on first.
4. Two chalk boxes appear on the floor: one straight out to the side, and one across the front of my standing leg, on its far side.
5. I lift my free foot, reach out, tap the lit box lightly with my toes, and bring the foot back. I put no weight on the tapping foot.
6. A slip is counted if the tapping foot takes my weight, the standing foot moves, I hop, or my hands leave my hips.

Level 2, The Big Court: *the champion draws a bigger court.* **Boxes move farther out after each clean tap until I cannot reach. This finds my farthest reach.**

### Start, one-leg stance, one tap
Exactly as Level 1 (reuse the Level 1 poses and the shared solved tables):
- Facing the camera, feet hip-width, hands on hips, chair a little behind on the tapping-foot side (her left while she stands on her right leg), never touched.
- **Right leg first**, tapping with the left foot (`GAME.STANDING`).
- One tap: LIT → REACH (foot clear of the floor, standing knee bends, pelvis level and over the standing foot) → TOUCH (toes inside the box, heel up, quick, no weight) → RETURN → HOME (toes resting lightly beside the standing foot).

### What is new: the growing court
- Each box starts at **0.50 LL** and moves **0.10 LL** further out after every clean tap on it (`STAIR_START_LL`, `STAIR_STEP_LL`).
- A miss offers the same distance once more; **two failures in a row close that box** (`STAIR_FAILS_TO_CLOSE`).
- Attempts alternate **side, cross**; once one box has closed, the other carries on alone; the leg is over when both have closed.
- **The farther the box, the deeper the reach:** the standing knee sinks further (a controlled one-leg bend), the pelvis lowers and stays **level**, the trunk stays **upright**, and the free leg reaches further out. This is the movement the doctor wants to see: a long reach with a steady standing leg.

### Her true reach, and the ladder it produces
Give her a fixed farthest reach for each box (the free ankle's sideways gap `g` with the toes on the floor and every rule in Section 5 passing). Suggested starting values, then confirm on the rig:
- **side:** `R_side` ≈ 0.72 LL; **cross:** `R_cross` ≈ 0.52 LL.

A box at distance `d` is **tapped cleanly** when its near edge is comfortably inside her reach (`d − 0.14 + 0.02 ≤ R`); the toes land at `min(d, R)`. A box is **missed** when its near edge is beyond her reach by at least 0.03 LL: she reaches to her limit with the toes **2–4 cm above the floor, short of the box**, and brings the foot straight back home **without putting it down**.

With the suggested reaches, the real `StapuStaircase` produces this sequence on the right leg (generate it by running the real staircase, hard-code it in the clip, and have the test re-derive it and assert it is identical):

| # | Box | Distance (LL) | Outcome |
|---|---|---|---|
| 1 | side | 0.50 | clean |
| 2 | cross | 0.50 | clean |
| 3 | side | 0.60 | clean |
| 4 | cross | 0.60 | clean |
| 5 | side | 0.70 | clean |
| 6 | cross | 0.70 | missed |
| 7 | side | 0.80 | clean |
| 8 | cross | 0.70 | missed → **cross closes** |
| 9 | side | 0.90 | missed |
| 10 | side | 0.90 | missed → **side closes**, leg over |

If the rig cannot pass every rule at `R_side` 0.72 or `R_cross` 0.52, use the largest reaches that pass (not below 0.62 side and 0.46 cross), regenerate the sequence with the real staircase, and report it. Never fake a clean tap.

### Switch legs
- When both boxes have closed: both feet down, weight to the middle, a short pause; then the **left** leg, tapping with the right foot, everything mirrored, and the court starts small again (0.50 LL).

### Never
- Lean the trunk or drop the hip on the free side to get further (those are faults on the doctor's report). The extra reach comes from the standing knee.
- Let the standing foot slide, pivot, lift its heel or sink. No hopping.
- Put weight on the tapping foot, leave the toes in the box, or rest the foot on the floor short of a box on a miss.
- Let the hands leave the hips.
- Let the tapping leg touch or pass through the standing leg, the chair or the body. The cross path passes in front of the standing foot.

---

## 3. What the activity actually measures (read this in code, then match it)

Read the code yourself and confirm. If any number here differs from the code, **use the code's** and say so in your report.

| Code | Meaning | What the demo must do |
|---|---|---|
| `bodySizes().LL`, `signedGap(...)` | leg length from the two-feet start; `g` = free **ankle**'s sideways gap from the planted standing ankle, in LL | as Level 1 |
| `STAIR_START_LL 0.5`, `STAIR_STEP_LL 0.1`, `STAIR_FAILS_TO_CLOSE 2`, `STAIR_TOP_LL` | the ladder | the boxes and the sequence follow the real `StapuStaircase` |
| `L2_BOX_HALF_LL` (= `L1_BOX_HALF_LL` 0.14), `L2_BOX_DEPTH_LL 0.24`, `L2_COURT_BOLD` | the drawn and tested box | draw each box at exactly this size, at its current distance |
| `TAP_FLOOR_TOL`, `footAtFloor` | free foot at floor level | clean touch: toe ≤ 1 cm in 3D; miss: sole 2–4 cm above the floor at the limit, never at floor level outside home |
| `TOUCH_DWELL_MS 60`, `FOOT_IN_BOX_MAX_MS 900` | touch, and weight on the foot | toes in the box 200–350 ms |
| `HOME_G_MAX 0.35`, `HOME_SETTLE_MS 150`, `RELIGHT_MS 500`, `CLEAN_RETURN_MS 3000` | home, relight, clean return | home rest ≥ 650 ms; return well inside 3 s |
| `REACH_WINDOW_MS 6000` | a reach with no touch in this long is a miss | each miss returns home within 3 s, and the machine files it as `missed` on the return |
| `HIP_SHIFT_LL 0.2`, `FOOT_STILL_LL/MS`, `HOP_LIFT_LL`, `STAND_MOVE_LL` | slips | hip mid-point toward the free side ≤ 0.08 LL; free foot never resting outside home or box; standing ankle drift ≤ 0.5 cm |
| `HANDS_OFF_SW 0.45`, `HANDS_REARM_SW 0.25` | hands leaving the hips | wrist excess ≤ 0.10 SW |
| `GAME.STANDING`, `LINE_FURTHER` ("Further out.") | right leg first; the voice line when a box moves out | the demo shows the "Further out" moment after each step out |

Landmark mapping and the **phone view** for every check are exactly as in the Level 1 prompt and test (ankle = `Foot` origin, toe = tip of `Toe0`, …; `PropContext.toCamera` and a pinhole camera 3 m in front at hip height). Reuse the Level 1 test helpers rather than writing new ones.

The prop layer **copies** the engine constants it uses; the anatomy test asserts each copy equals the engine's value imported from `src/lib/stapu/*`.

Write what the engine measures, with the numbers and reaches you actually used, into the clip's `scoredMovement` string.

---

## 4. Pose targets (measure them on the real rig, do not guess)

Solve every pose numerically on the real rig, hard-code the results as tables (added to `clips/stapu-shared.ts` where Level 3 may reuse them), and have the test re-measure them.

| | Tap at 0.50 | Tap at 0.70 | Tap at the farthest clean box | Miss (at her limit) | Home rest |
|---|---|---|---|---|---|
| Standing foot | planted (drift ≤ 0.5 cm) | planted | planted | planted | planted |
| Standing knee interior angle | 150–175° | 130–160° | 110–145° | 110–145° | 170–178° |
| Free toes | on the floor in the box | on the floor in the box | on the floor in the box | 2–4 cm above the floor, short of the near edge | resting lightly, `g` 0.15–0.30 |
| Pelvis level (hip-height difference) | ≤ 2 cm | ≤ 2 cm | ≤ 2.5 cm | ≤ 2.5 cm | ≤ 2 cm |
| Hip mid-point toward the free side | ≤ 0.08 LL | ≤ 0.08 LL | ≤ 0.08 LL | ≤ 0.08 LL | ≤ 0.08 LL |
| Trunk tilt from vertical | ≤ 5° | ≤ 5° | ≤ 5° | ≤ 5° | ≤ 3° |
| Hands | on hips (≤ 1 cm) | on hips | on hips | on hips | on hips |

Notes:
- Keep the spine, chest and pelvis unposed relative to each other (as in Level 1), so the trunk stays upright and the hands stay on the hips by construction. The extra reach comes from the standing hip, knee and ankle (re-solved for every pelvis drop and shift so the standing foot stays exactly planted) and the free leg.
- **Balance must be physically believable:** the Winter centre-of-mass rule from Level 1 (floor projection within 4 cm of the standing foot's long axis, between heel and toe) holds at every one-leg instant, including the deepest reach.
- The standing knee tracks over the standing foot: it does not cave inward. Measure the knee's sideways offset from the hip–ankle line (the doctor's "knee wobble") and keep it under 2 cm.

---

## 5. Physical rules the animation must obey in every frame

1. **Correct orientation.** She faces the reader. Knees bend forward.
2. **Standing foot planted** for the whole leg: drift ≤ 0.5 cm, sole at floor height ± 0.5 cm, heel never lifts.
3. **Real taps, honest misses.** Every clean touch: toes on the floor (≤ 1 cm) inside the drawn box. Every miss: the foot stays in the air (sole ≥ 2 cm) and returns home. Between taps the free foot is clear of the floor (≥ 2 cm) or resting at home.
4. **Nothing below the floor.** No bone and no skinned-mesh vertex.
5. **No self-collision.** Free leg ≥ 3 cm from the standing leg, chair and body; the cross path passes in front of the standing foot and shin.
6. **Hands on the hips.** Wrists within 1 cm of their contact spots; palm-to-skin gap ≤ 1 cm, no penetration.
7. **Trunk upright, pelvis level, knee over foot.** Within the Section 4 limits.
8. **Balance.** The centre-of-mass rule holds at every one-leg instant.
9. **Smooth.** Ease-in-out with dense keys, as Level 1. Deeper reaches take a little longer than shallow ones. No snapping or teleporting. Nothing moves during holds.
10. **Real scale.** She is 1.70 m; convert centimetres to scene units.

---

## 6. The story world: `stapu-lane.ts`, variant `'golden'`

From the activity: *The champion draws a bigger court.* The same lane as Level 1, later in the day, and the story has moved on. Match what the player sees in `stapu-lane-golden.tsx`:
- **Golden hour**: a low evening sun at the top left with long rays and long shadows, a deep amber light.
- A **marigold garland** (genda) swagged across the top, mango leaves at the ties; **bougainvillea** spilling magenta over the wall; an evening kite flying.
- The **lane champion down on one knee with a stick of chalk**, at the side, drawing the court out toward her, the box of chalk beside them. They look up and nod when a box closes.
- Two friends at the other side: one with the kite's spool (charkhi), one perched on a bicycle. They cheer at each new farthest reach and lean in at a miss.
- The same lane surfaces, walls and chair as Level 1, in the golden grade.
- Add `STAPU_LANE_GOLDEN_ROOM` with a first-paint `backdropCss` gradient and an `alt` sentence.
- Lighting: the existing `'evening'` preset (or whichever existing preset reads as golden hour on screen). Do not add a new lighting system. She must stay **clearly lit**, not silhouetted against the low sun.
- The champion and friends are simple low-detail figures set well back at the edges. The room never covers her legs, the reach path, the court or the stone. The golden court is wider than Level 1's, so check it stays clear all the way to the farthest box.

---

## 7. The growing court (Level 2 factory in `props/stapu-court-props.ts`)

Everything from Level 1 (chalk court, lit box, stone, chalk puff, chalk scoreboard), plus:
- **The box moves out.** After each clean tap, the box is redrawn one step further out with a fresh chalk line sweeping outward (as if the champion's chalk drew it), and a chalk "**Further out**" pop.
- **Farthest-reach tick.** For each box, a small chalk tick on the floor marks the farthest distance tapped cleanly so far. It moves out with each clean tap, and the friends cheer each time.
- **Miss.** The lit box stays lit while she reaches; a faint chalk line at the toe's farthest point shows how close she got; a soft "ooh" from the friends. No coral flash (a miss is not a slip).
- **Closed box.** After two failures in a row, the box dims and a chalk cross is drawn through it; its farthest-reach tick stays.
- **Scoreboard:** the farthest reach for the side and the cross, shown as ticks or chalk marks beside the champion's.
- **Card highlights** (Section 9): the card-3 glow on the standing hip, seat and front of the thigh (the muscles that lower and steady her on one leg); the card-5 plumb line from the standing ankle through the hips.
- Every distance comes from the clip's exported sequence, so what is drawn is what the engine would do. No marker intersects her body. Everything sits in the stage group.

---

## 8. Camera and framing (the `'stapu-lane-golden'` FRAMING row)

- **Front view**, as Level 1: `viewYawDeg` between −15° and +15°, chosen on screen; `tiltDeg` about 15–25°.
- The court is wider here: the farthest side box (0.90 + 0.14 LL from the standing ankle, on the viewer's right while she stands on her right leg) and the cross boxes must stay in frame on a 390×844 phone, clearly above the card panel. Use `shiftX` / `maxWidthFrac` as needed; she may sit a little off-centre.
- Standing body at about **48–56% of the container height**, as large as the court allows.
- Write the reason for every value in a comment. Camera still except the kit's card-3 push-in.

---

## 9. Cards and chapters

One chapter per card, played by the deck, exactly as Level 1 and Bhangra (`ClipChapter`). Between chapters she rests in a still pose.

Deck rules: at most 6 cards, **no digits** other than the round length, no clinical claim, only existing `CardMotion` values, "activity" not "game". Six teaching cards fill the cap. Give each card an `ms` long enough to play its chapter fully.

| # | eyebrow | headline | detail | motion | 3D chapter |
|---|---|---|---|---|---|
| 1 | How it works | **Reach for the glowing box** | Stand on one leg, hands on hips. A light toe tap with your other foot, then foot back. | reach | Two-foot start, onto the right leg, then attempts 1–2 (side and cross at half a leg) at normal pace, each box stepping out after its clean tap. |
| 2 | Where you stand | **Room on both sides** | Three metres back, whole body in view. Keep a chair back within reach, on your tapping-foot side. | approach | The free foot comes down; both feet, hands on hips, held still with the chair and the whole court visible; then back onto the right leg, held still. |
| 3 | The move | **Sink to reach further** | Bend your standing knee a little more, keep your hips level and your body tall, and touch lightly. | tap | Attempt 3 (side, one step out) at half speed (`rate: 0.5`), with the hip, seat and thigh glow and the kit's push-in. The standing knee visibly bends more than in card 1. |
| 4 | What changes | **The court grows** | Every clean tap moves that box further out. Your friends cheer each new farthest reach. | tap | Attempts 4–5 at normal pace: each clean tap, the box steps out, "Further out", the farthest-reach tick moves, the friends cheer. |
| 5 | Watch for this | **Two misses close a box** | Cannot reach it? Bring your foot back without putting it down. Two misses in a row close that box. | hold | Attempts 6–10: the misses and the last clean tap, both boxes closing in turn, the farthest-reach ticks staying. The plumb line shows she stays tall even at her limit. |
| 6 | Halfway | **Then swap legs** | When both boxes have closed, the same on your left leg. The court starts small again. | clock | Both feet down, weight to the middle; onto the **left** leg; the court redrawn small; the first two attempts mirrored (side, cross at half a leg), both clean. |

**Timing of one attempt** (choose within these, keep it consistent, and make deeper reaches a little slower):

| Phase | ms |
|---|---|
| LIT, free foot still home | 300 |
| REACH | 500 (at 0.50) to 800 (at the limit) |
| TOUCH (clean) | 200–350 |
| Hover at the limit (miss) | 300–500, toes in the air |
| RETURN | 500–800 |
| HOME rest before the next box can light | ≥ 650 |

Set `stillAtMs` to the middle of the TOUCH of the farthest clean side tap, the position that most needs teaching.

---

## 10. Detection report (report only)

In the physical-rules test, project the demo's landmarks into the phone view every 50 ms and feed them through the **real, unmodified pure engine pieces**: a `StapuStaircase` (`startLeg(leg)` per leg), `StapuTapMachine(staircase, { boxHalf: L2_BOX_HALF_LL })` with `startLeg(leg, staircase, t)`, and `StapuSlipDetector`. Build each frame exactly the way `src/games/stapu-champion-l2/activity.ts` builds it (read its frame handler and reproduce the glue, including the floor lines and the calibration baselines from the two-foot start). Report per attempt:
- the box, the distance offered, `g` at the touch (or the farthest `g` on a miss);
- the outcome filed (must match the Section 2 table exactly);
- when each box closed and its last clean distance;
- any slip (there must be none);
- the largest hip shift toward the free side, the largest wrist excess, and the deepest standing-knee angle.

**Do not change any file in `src/games/stapu-champion-l2/` or `src/lib/stapu/`.**

---

## 11. Prove it is correct (required before saying done)

1. `npx tsc --noEmit`: zero errors.
2. `npx vitest run src/components/games/shared/instruction-scene`: all tests pass, including the **existing** Stapu Level 1, Nagada, Kabaddi, Bihu, Bhangra and Zanskar tests, unchanged.
3. The new physical-rules test loads the real `adult-female.glb`, samples every 50 ms across **every chapter**, prints a pass/fail table and asserts every row:

| Check | Pass condition |
|---|---|
| Standing foot planted | ankle and toe drift ≤ 0.5 cm per leg, sole = floor ± 0.5 cm, heel never lifts |
| Clean taps are real | toe ≤ 1 cm above the floor and inside the drawn box at every clean touch |
| Misses are honest | toes 2–4 cm above the floor at the limit, short of the near edge by ≥ 0.03 LL; foot never rests outside home or box |
| Ladder | the attempt sequence equals the one the real `StapuStaircase` produces for her reaches |
| Free foot clear | sole ≥ 2 cm above the floor except at a touch or the home rest |
| Nothing below floor | min bone and vertex height ≥ floor |
| No collision | free leg ≥ 3 cm from the standing leg, chair and body; cross path in front |
| Hands | wrists within 1 cm of their contact spots; no gap over 1 cm, no penetration; wrist excess ≤ 0.10 SW |
| Trunk, pelvis, knee | Section 4 limits; standing knee over the foot (sideways offset ≤ 2 cm) |
| No weight on the tap | hip mid-point toward the free side ≤ 0.08 LL |
| Balance | centre of mass over the standing foot at every one-leg instant |
| Order | right leg first; side and cross alternating per the staircase; left leg mirrored |
| Engine copies | every copied constant equals the engine's |
| Level 1 untouched | Level 1's tests pass unchanged; its clip, props and room output are byte-identical to before |
| Detection | Section 10: outcomes match the table, no slips |

4. **Screenshots:** `/dev/instruction-scene?clip=stapu-champion-l2` and the real activity flow up to the instruction screen, with Playwright (Chromium is pre-installed; do not run `playwright install`), at 390×844 and 820×1180. For every card capture the one-leg stance, the middle of the REACH, the TOUCH (or the limit of a miss) and back home; plus every "Further out" moment and both box closings. Save to `Claude outputs/stapu-l2-how-it-works-check/`.
5. **Look at every screenshot** and write one line each on what it actually shows. If any shows a lean, a dropped hip, a knee caving in, a clean tap hovering above the box, a miss with the foot put down, a hand off or through the hip, a box off screen, or a dark or tiny character, **fix it and re-run**.

---

## 12. Report back

- Files added and changed, one line each, with a clear note of every addition to the shared Level 1 files and how you proved Level 1 is unchanged.
- Her reaches (`R_side`, `R_cross`), the final ladder, the Section 4 table with measured values, the centre-of-mass margins, and the `FRAMING` row with its reasoning.
- The pass/fail table and the per-attempt detection report.
- The screenshot folder and your one line per screenshot.
- Anything you could not make match, and why. Do not claim it works if any check failed.

---

## 13. Working style (to avoid getting stuck)

- Small steps, each checked before the next:
  1. the deeper one-leg bend: solve the standing leg at three depths and screenshot each;
  2. the farthest clean side tap, then the farthest clean cross tap;
  3. one honest miss;
  4. the full right-leg ladder from the real staircase;
  5. the mirrored left leg;
  6. chapters and cards;
  7. the golden lane, the growing court, the ticks, the closings.
- Reuse the Level 1 and Bhangra patterns. Do not build a new renderer, camera or lighting system.
- If anything here conflicts with what you find in the code, **stop and report**. Do not guess.
