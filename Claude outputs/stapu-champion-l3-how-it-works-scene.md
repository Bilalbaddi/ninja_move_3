# Build the Stapu Champion · Level 3 "How it Works" 3D scene: The Final (one-leg hops)

> Read this whole file before you start. Work through the steps in order. Do not skip the checks in Section 11. Do not say "done" unless every check passes.
>
> This is the **third of three** Stapu scenes. It builds on the shared pieces made for Levels 1 and 2. **Before anything else, check that these exist:** `clips/stapu-shared.ts`, `clips/stapu-champion-l1.ts`, `clips/stapu-champion-l2.ts`, `props/stapu-court-props.ts`, `stapu-lane.ts`, and that `npx vitest run src/components/games/shared/instruction-scene` passes. If any is missing or failing, **stop and tell me which prompt to run first.**

---

## 0. What you are building, and where it goes

Every activity has a **"How it Works" screen**: swipeable instruction cards, with a live 3D character behind them showing exactly how to perform the movement. In the activity flow it is the second "video", after the intro film. It is **not a video file**. It is a clip of joint angles played on the rigged body by the shared instruction-scene kit.

You have built this for the Nagada Duel, Kabaddi Raiders, Bihu Boat Race, Bhangra Kickback, Zanskar Ice Crossing and **Stapu Champion Levels 1 and 2**. Build the same for **Stapu Champion · Level 3 — The Final** (`stapu-champion-l3`), reusing the shared Stapu pieces. The quality bar is the **Great Warrior** and **Fish Tap** "How it Works" scenes in kriya-v3.

Level 3 is a **different movement** from Levels 1 and 2: no toe taps. She **hops on one leg** into a chalk box, **holds the landing still for two seconds**, and **hops back** to the centre, the other foot kept in the air the whole time. The demo must show a real hop: a small crouch, a push-off, a flight that obeys gravity, and a soft, quiet landing that becomes still.

Registering the scene in `settings.ts` is what switches the 3D demonstration on (the flow already asks `showsDemonstration(config.id)`). Leave the black placeholder in place as the fallback.

**Workspace (the only place you edit):**
`C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move\src`

All kit paths below are under `components/games/shared/instruction-scene/`.

### Files to ADD
| New file | What it is | Modelled on |
|---|---|---|
| `clips/stapu-champion-l3.ts` | The Level 3 clip: the hops, the holds, the six chapters, `scoredMovement`. Uses `clips/stapu-shared.ts`. | `clips/stapu-champion-l1.ts`, `clips/bhangra-kickback.ts` |
| `__tests__/stapu-champion-l3-physical-rules.test.ts` | Real rig, 50 ms sampling (20 ms inside every flight), pass/fail table, detection report. | `__tests__/stapu-champion-l1-physical-rules.test.ts` |
| `__tests__/stapu-champion-l3-anatomy.test.ts` | Checks on the authored clip data. | `__tests__/stapu-champion-l1-anatomy.test.ts` |

### Files to EDIT (additive only)
- `clips/stapu-shared.ts`: add what the hop needs (the solved crouch, push-off and landing rows for the hopping leg, the held free-leg pose). **Do not change any value Levels 1 or 2 use.**
- `props/stapu-court-props.ts`: add a Level 3 factory with the hop court (Section 7). The Level 1 and 2 factories must draw exactly as before.
- `stapu-lane.ts`: add the `'dusk'` variant (Section 6). The other variants must look exactly as before.
- `clips/registry.ts` and `props/registry.ts`: add `stapu-champion-l3`.
- `settings.ts`: add `STAPU_LANE_DUSK_ROOM` (`DrawnRoom`) and `STAPU_CHAMPION_L3_SCENE`, and register `'stapu-champion-l3'`.
- `instruction-world.ts`: add the `'stapu-lane-dusk'` setting, its `FRAMING` row (Section 8), its lighting choice from an existing preset, and its room-build branch (with the chair, as Level 1 does).
- `src/config/isotropy/instruction-deck.ts`: replace the `STAPU_CHAMPION_L3` deck's `teach` cards with the six chaptered cards in Section 9. Keep its `lengthHeadline` ("About 180 seconds", which must keep matching `durationSeconds`), `lengthDetail` and `reads`.

### Read-only references (never edit)
- `clips/stapu-champion-l1.ts`, `clips/stapu-champion-l2.ts`, `clips/bhangra-kickback.ts`, and `clip-types.ts` (read the `launch` and `fall` eases: they are there for movement against gravity).
- The kriya-v3 reference scenes (Great Warrior, Fish Tap, `clips/one-leg-stance.ts`) at `C:\Users\BILAL BUDDI\Downloads\kriya_updated\kriya-v3-main` if it is on this computer. GitLab origin: https://gitlab.com/kriyacare-group/kriya-v3. Do not download anything.
- The Stapu engine, for every number: `src/lib/stapu/stapu-hops.ts` (the hop court, `StapuHopMachine`, `SteadyDetector`), `stapu-geometry.ts`, `stapu-slips.ts`, `stapu-control.ts`, `src/games/stapu-champion-l3/activity.ts`, `src/config/games/stapu-champion-l3.config.ts`.
- The Stapu story art: `src/components/games/shared/stapu-lane.tsx`, `stapu-lane-dusk.tsx` (Level 3), `src/lib/stapu/stapu-palette.ts`, `src/lib/stapu/stapu-fx.ts` (how the hop court, the stone's hop and the hold are drawn in the activity).

### Do NOT change
- Anything in `src/games/stapu-champion-l3/`, `src/lib/stapu/`, `src/components/games/stapu-champion-l3/` or the shared Stapu components.
- How **Stapu Levels 1 and 2** or any other scene look or move. Their clips, props, rooms, framing rows and tests must stay exactly as they are.
- Any other activity. No new npm packages, no new 3D models, no downloads. The body is the existing `ADULT_FEMALE` rig.

---

## 1. Lessons from the earlier scenes. Do not repeat these mistakes

1. **Nagada Duel:** the body floated, a hand went through the floor, and the body swung like a seesaw.
2. **Kabaddi Raiders:** the character performed a *different exercise* from the steps.
3. **Early versions:** too dark, too small, and the target placed where the body reached it without doing the real movement.

What this means for Level 3:
- **A real hop, not a slide.** The hopping foot truly leaves the floor, the whole body is in the air for a moment, and it comes down under gravity. A foot that glides sideways along the floor, or a body that floats up and drifts across, is the wrong movement.
- **A soft landing.** The knee bends to absorb the landing and then the body becomes still. A stiff-legged landing, a bounce, or a body that sinks into the floor is wrong.
- **The free foot never touches down**, and **the hands never leave the hips**.
- **Night is not dark.** This level is set at night under a street lamp, but she must be lit like a stage: her face, legs, feet and the chalk court must read as clearly as in the Bhangra and Stapu Level 1 screenshots. Compare them side by side.
- **The box is where the engine puts it.** She hops to the box; the box never moves to where she lands.

**Rule:** perform **exactly** the steps in Section 2. If the rig cannot do a step, **stop and report**. Never quietly change the movement.

---

## 2. The movement: follow EXACTLY

The product owner's steps (Seven Camera-Ready Balance Activities, Stapu Champion) are the final authority:

1. I place the phone upright about 3 metres in front of me, with my whole body in view. A chair back stands within arm's reach.
2. I stand on both feet with hands on hips. The camera measures my leg length, so the boxes are set fairly for my height.
3. The screen shows which leg to stand on first.
4. **Level 3, The Final:** *the real stapu: I hop from box to box with the whole lane watching.* Boxes return to the Level 1 distance. I hop on one leg into the lit box, **hold the landing still for 2 seconds** and **hop back to the centre**, with the other foot kept in the air.
5. A slip is counted if my free foot touches down, I take an extra hop, or my hands leave my hips.

Safety (from the activity): a chair back stays within reach; touching it is counted, not punished. Level 3 opens only after a clean Level 2 and is not for anyone with a recent leg injury unless a clinician has cleared it.

### Start position
- Facing the camera, feet hip-width, **hands on hips** (the Level 1 solved arms), standing in the **centre** chalk mark.
- **Chair:** a little behind her, within arm's reach, never touched. It must never cover a box, her legs or the hop path.
- **Right leg first** (`GAME.STANDING`): she stands and hops on the RIGHT leg; the LEFT foot is the free foot.

### Onto one leg (the ready stance)
- SHIFT the pelvis over the right foot (the shared Level 1 technique), then LIFT the left foot: knee bent about 60–80°, thigh slightly forward, the foot hanging behind and beside the standing calf, **sole at least 8 cm above the floor**, at least 3 cm from the standing leg, and **visible to the camera** (not tucked fully behind the standing leg). This free-leg pose stays the same through every hop.
- Standing knee soft, pelvis level, trunk upright, hands on hips. Still for at least 500 ms before the box lights (the engine needs `HOP_READY_MS`).

### One attempt, in this order
1. **LIT:** the box lights. She reacts after a short beat.
2. **GATHER:** a small crouch on the standing leg: knee bends, pelvis lowers a few centimetres, staying level.
3. **PUSH-OFF:** knee and ankle extend; the heel rises with the toes pinned; the toes leave the floor last.
4. **FLIGHT:** the whole body travels sideways to the box and rises and falls **under gravity** (Section 4). The free foot stays up; the hands stay on the hips.
5. **LANDING:** the ball of the foot touches first, then the heel, **inside the box**; the knee bends to absorb the landing, then rises back to soft.
6. **HOLD:** completely still on one leg in the box for **two seconds from touchdown**. No second hop, no shuffle, no free foot down.
7. **HOP BACK:** the same GATHER, PUSH-OFF, FLIGHT, LANDING back into the **centre** mark.
8. **STOP:** still in the centre for at least 700 ms (the engine needs `HOP_BACK_MS` 500) before the next box lights.

### The boxes and the order
- Two boxes, each centred **half a leg length** (0.50 LL) from the centre mark: one on the **free leg's side** (her left = the viewer's right while she stands on her right leg), one on the **standing leg's side** (her right = the viewer's left).
- Each round is the **free-side box, then the standing-side box** (`hopBoxFor`). Five rounds per leg.

### Switch legs
- After the leg's rounds: free foot down, both feet in the centre, weight to the middle, a short pause; then the **left** leg, the right foot in the air, everything mirrored (the free-side box is now her right).

### Never
- Slide the foot along the floor, step instead of hopping, or let the body float without gravity.
- Land stiff-legged, bounce, or take a second hop to settle (that is an extra-hop slip).
- Let the free foot touch the floor or the standing leg at any moment.
- Let the hands leave the hips, flail the arms, or reach for the chair.
- Lean the trunk or drop the hip on the free side.
- Land outside the box or between the box and the centre.

---

## 3. What the activity actually measures (read this in code, then match it)

Read the code yourself and confirm. If any number here differs from the code, **use the code's** and say so in your report.

| Code (`stapu-hops.ts` unless named) | Meaning | What the demo must do |
|---|---|---|
| `bodySizes().LL` (`stapu-geometry.ts`) | leg length from the two-feet start | compute LL the same way, from the phone view |
| `HOP_BOX_LL 0.5`, `HOP_ZONE_HALF_LL 0.18`, `HOP_CENTRE_HALF_LL 0.15`, `hopBoxP` | box centres ±0.50 LL from the centre mark; landing zone ±0.18; centre zone ±0.15 | the hopping **ankle** lands within **±0.06 LL** of the box centre, and within **±0.06 LL** of the centre mark on the way back |
| `hopBoxFor(i)` | free-side box, then standing-side box | the demo order follows it |
| `HOP_READY_MS 400` | on one leg at the centre, steady, before the box lights | ≥ 500 ms still before each box lights |
| `HOP_LAND_FLOOR_LL 0.05`, `HOP_LAND_MS 80` | landed: hopping ankle within 0.05 LL of the floor line for 80 ms | after touchdown the ankle is truly at floor height (sole ± 0.5 cm) |
| `HOP_HOLD_MS 2000` | the hold after landing | still in the box ≥ 2000 ms from touchdown before the gather for the hop back |
| `HOP_BACK_MS 500` | back in the centre zone this long ends the attempt | ≥ 700 ms still in the centre |
| `EXTRA_HOP_GRACE_MS 250`, `EXTRA_HOP_LIFT_LL 0.08`, `EXTRA_HOP_SHIFT_LL 0.1` | a second hop during the hold | after touchdown the hopping ankle never rises or slides (drift ≤ 0.5 cm) |
| `STEADY_SPEED_LL_S 0.2`, `STEADY_DRIFT_LL 0.04`, `STEADY_HOLD_MS 400` (`SteadyDetector`) | time to steady: hip mid-point sideways speed and drift | the hip mid-point is steady (speed < 0.1 LL/s, drift < 0.02 LL) within **600 ms of touchdown** and stays so to the end of the hold |
| `FOOT_LIFTED_MS`, `FOOT_DOWN_MS`, `FREE_UNSEEN_VIS 0.4`, the shared floor test | which foot is up; the free foot touching down | the free foot is never at floor level (sole ≥ 8 cm) and stays visible |
| `HANDS_OFF_SW 0.45` (`stapu-slips.ts`) | hands leaving the hips | wrist excess ≤ 0.10 SW |
| `GAME.ATTEMPTS_PER_LEG 10`, `GAME.STANDING`, `GAME.REST_AFTER` | five rounds per leg, right leg first | the demo order follows these |

Landmark mapping and the **phone view** are exactly as in the Level 1 prompt and test (ankle = `Foot` origin, toe = tip of `Toe0`, …; `PropContext.toCamera` and a pinhole camera 3 m in front at hip height). Reuse the Level 1 test helpers.

The prop layer **copies** the engine constants it uses; the anatomy test asserts each copy equals the engine's value imported from `src/lib/stapu/*`.

Write what the engine measures, with the numbers you actually used, into the clip's `scoredMovement` string.

---

## 4. Pose targets and hop physics (measure on the real rig, do not guess)

Solve every pose numerically on the real rig, hard-code the results as tables (in `clips/stapu-shared.ts` where useful), and have the test re-measure them.

| | Ready | Gather (deepest) | Toe-off | Flight apex | Landing (deepest) | Hold | Back in centre |
|---|---|---|---|---|---|---|---|
| Hopping knee interior angle | 170–178° | 145–160° | 170–180° | 160–178° | 135–155° | 165–178° | 165–178° |
| Hopping foot | flat, planted | flat, planted | toes pinned, heel up | sole 6–12 cm above the floor | ball then heel; ankle at box centre ± 0.06 LL | flat, planted (drift ≤ 0.5 cm) | flat, in the centre ± 0.06 LL |
| Free foot | sole ≥ 8 cm up | ≥ 8 cm | ≥ 8 cm | ≥ 8 cm | ≥ 8 cm | ≥ 8 cm | ≥ 8 cm |
| Pelvis level | ≤ 2 cm | ≤ 2 cm | ≤ 2 cm | ≤ 2 cm | ≤ 2.5 cm | ≤ 2 cm | ≤ 2 cm |
| Trunk tilt | ≤ 3° | ≤ 5° | ≤ 5° | ≤ 5° | ≤ 5° | ≤ 3° | ≤ 3° |
| Hands | on hips (≤ 1 cm) | on hips | on hips | on hips | on hips | on hips | on hips |

### Hop physics (the part that makes it look real)
- **Ballistic flight.** From toe-off to touchdown the body is in free fall: its vertical path is a parabola with acceleration **g = 9.81 m/s²** (measured on the pelvis, within 10%), and its sideways speed is **constant** (within 5%). Flight time follows from the rise: `T = 2·√(2h / g)` for a rise `h` of the pelvis from toe-off to apex, within 10%. For a 6–10 cm rise that is about 0.22–0.29 s.
- **Do not rely on one eased key per flight.** A keyframe's `ease` applies to every channel at once, so it cannot give a linear sideways path and a ballistic vertical one together. Build each flight from dense keys (every 20 ms or less) sampled from the analytic path, joined `linear`, as the Bhangra clip does for its sweeps.
- **Take-off and landing are re-solved legs.** During GATHER, PUSH-OFF and LANDING the hopping foot is pinned (whole sole, or toes only during push-off and heel-strike) while the pelvis moves, so solve the hopping leg for every pelvis position, as the shared one-leg tables do. No foot slides while it is on the floor.
- **Landing absorbs.** The knee bends to its deepest within 150–300 ms of touchdown and rises back to soft within the next 300–450 ms. The pelvis decelerates smoothly; no snap to rest, no rebound above the landing height.
- **Balance.** Use the Winter centre-of-mass rule from Level 1. On the floor, its projection stays within 4 cm of the hopping foot's long axis (within 6 cm during the first 250 ms after touchdown, while the landing is absorbed). In flight it follows the parabola above.
- Keep the spine, chest and pelvis unposed relative to each other (as in Levels 1 and 2), so the trunk stays upright and the hands stay on the hips by construction. The free leg holds its ready pose relative to the pelvis throughout.

---

## 5. Physical rules the animation must obey in every frame

1. **Correct orientation.** She faces the reader. Knees bend forward.
2. **Planted means planted.** Whenever the hopping foot is on the floor it does not slide (drift ≤ 0.5 cm), and while flat its sole is at floor height ± 0.5 cm.
3. **Real hops.** Every hop leaves the floor (sole ≥ 6 cm at the apex) and follows the Section 4 physics.
4. **Landings in the zone.** Every landing ankle within ± 0.06 LL of the box centre or the centre mark.
5. **Nothing below the floor.** No bone and no skinned-mesh vertex.
6. **Free foot up.** Sole ≥ 8 cm above the floor and ≥ 3 cm from the hopping leg at every frame of the leg.
7. **Hands on the hips.** Wrists within 1 cm of their contact spots; palm-to-skin gap ≤ 1 cm, no penetration.
8. **Still means still.** During each hold and each stop in the centre, after the absorb, nothing moves.
9. **No collision** with the chair or the body.
10. **Real scale.** She is 1.70 m; convert centimetres and metres to scene units, and use real seconds for gravity.

---

## 6. The story world: `stapu-lane.ts`, variant `'dusk'`

From the activity: *The real stapu: I hop from box to box with the whole lane watching.* The same lane, after dark, and everyone has come out. Match what the player sees in `stapu-lane-dusk.tsx`:
- Deep indigo sky (`STAPU_DUSK_INDIGO`) with a crescent moon and a few stars.
- **Fairy-light swags** across the lane, twinkling out of step.
- The old cast-iron **street lamp**, its warm cone falling on the court like a stage spotlight.
- The whole lane round the edges, as simple low-detail figures set well back: **dadi on her charpai** with a little girl beside her, a boy with a **sparkler** (phuljhadi), a boy with a **steel thali** and spoon, the **lane champion** standing arms folded, crowned. Clay **diyas** flickering at the kerb.
- The same lane surfaces, walls and chair as Levels 1 and 2, now at night.
- Add `STAPU_LANE_DUSK_ROOM` with a first-paint `backdropCss` gradient and an `alt` sentence.
- Lighting: choose the existing preset (`'torch'`, `'floodlight'` or `'evening'`) that makes the court read as lit by the lamp **and keeps her brightly lit**. Do not add a new lighting system. If no preset keeps her clearly visible, stop and report rather than shipping a dark scene.
- The room never covers her legs, the hop path, the boxes, the stone or the hold ring.

---

## 7. The hop court and markers (Level 3 factory in `props/stapu-court-props.ts`)

Draw the activity's own elements in its colours and shapes (`stapu-fx.ts`, the hop court):
- **Chalk court:** the **centre mark** (a box of `2 × HOP_CENTRE_HALF_LL`), and the two boxes of `2 × HOP_ZONE_HALF_LL` centred ± `HOP_BOX_LL` from it, on the floor, in chalk bold enough to read on a phone.
- **Lit box:** glows in marigold when it lights; dims after the attempt.
- **The stone hops with her:** at each landing the stone hops into the box with a chalk puff; it hops home when she is back in the centre.
- **Hold ring:** a chalk ring around the box fills over the two-second hold, from touchdown. When the hip mid-point becomes steady, a small "steady" tick appears.
- **The lane reacts:** during each hold the lane holds its breath (the fairy lights stop twinkling, the lamp's light narrows on the court); a clean round brings a cheer (bulbs chase, the thali rings, the sparkler flares, a few marigold petals).
- **Chalk scoreboard** at the top right, as Levels 1 and 2: her clean landings beside the champion's.
- **Card highlights** (Section 9): the card-3 glow on the hopping calf, thigh and seat (the muscles that push off and absorb the landing); the card-5 soft ring following the free ankle in the air, and the plumb line from the hopping ankle through the hips.
- No marker intersects her body. Everything sits in the stage group, so it follows the view's tilt and the card-3 push-in.

---

## 8. Camera and framing (the `'stapu-lane-dusk'` FRAMING row)

- **Front view**, as Levels 1 and 2: `viewYawDeg` between −15° and +15°, chosen on screen so that the free foot stays visible behind the hopping leg; `tiltDeg` about 15–25° so the boxes read on the floor.
- The whole court (both boxes, 0.50 + 0.18 LL each side of the centre) and the full height of every hop stay in frame on a 390×844 phone, clearly above the card panel.
- Standing body at about **48–56% of the container height**.
- Write the reason for every value in a comment. Camera still except the kit's card-3 push-in. The camera never follows her sideways; she moves across a still court.

---

## 9. Cards and chapters

One chapter per card, played by the deck, exactly as Levels 1 and 2 (`ClipChapter`). Between chapters she rests in a still pose.

Deck rules: at most 6 cards, **no digits** other than the round length, no clinical claim, only existing `CardMotion` values, "activity" not "game". Six teaching cards fill the cap. Give each card an `ms` long enough to play its chapter fully.

| # | eyebrow | headline | detail | motion | 3D chapter |
|---|---|---|---|---|---|
| 1 | How it works | **Hop into the glowing box** | On one leg, your other foot in the air, hands on hips. One hop in, hold still, one hop back. | jump | Two-foot start in the centre; onto the right leg; attempt 1 (free-side box) complete at normal pace: hop in, hold, hop back, stop. |
| 2 | Before you start | **Chair within reach** | Three metres back, on a floor that is not slippery. Not for a leg that has been sore lately. | approach | The free foot comes down; both feet in the centre, hands on hips, held still with the chair and the whole court visible; then back onto the right leg, held still. |
| 3 | The move | **Soft knee, quiet landing** | Bend a little, push off, and land on the ball of your foot with a soft knee. | jump | Attempt 2 (standing-side box), from LIT through the landing absorb, at half speed (`rate: 0.5`), with the calf, thigh and seat glow and the kit's push-in. GATHER, PUSH-OFF, FLIGHT and LANDING must read as four distinct stages. |
| 4 | Then | **Land and hold still** | Stay steady for two seconds while the chalk ring fills, then hop back to the middle. | hold | The rest of attempt 2 at normal pace: the two-second hold (ring filling, lane holding its breath, "steady" tick), the hop back and the stop in the centre. |
| 5 | Watch for this | **Free foot stays up** | Your other foot never touches down and your hands stay on your hips, from take-off to the hop back. | hold | Attempt 3 (free-side box) at normal pace, with the free-ankle ring and the plumb line. |
| 6 | Halfway | **Then swap legs** | Five rounds on your right leg, then five on your left. | clock | Attempt 4 (standing-side box) completes the round: the lane cheers. Free foot down, both feet in the centre; onto the **left** leg; one mirrored attempt to the free-side box (now her right), hold, and back. |

**Timing of one attempt at normal pace** (choose within these; flight times come from the physics, not from this table):

| Phase | ms |
|---|---|
| Still in the centre before the box lights | ≥ 500 |
| LIT, reaction | 300 |
| GATHER | 250–350 |
| PUSH-OFF (heel rises, toes last) | 100–150 |
| FLIGHT | from `T = 2·√(2h / g)` |
| LANDING absorb and rise to soft | 450–700 |
| HOLD (from touchdown) | ≥ 2000 in total |
| Hop back (GATHER, PUSH-OFF, FLIGHT, LANDING) | as above |
| STOP in the centre | ≥ 700 |

Set `stillAtMs` to the middle of the first hold, the position that most needs teaching.

---

## 10. Detection report (report only)

In the physical-rules test, project the demo's landmarks into the phone view every 50 ms (every 20 ms inside flights) and feed them through the **real, unmodified pure engine pieces**: `StapuHopMachine` (with each `HopFrame` built exactly the way `src/games/stapu-champion-l3/activity.ts` builds it: read its frame handler and reproduce the glue, including the floor lines, the centre placement and the calibration baselines from the two-foot start) and its `SteadyDetector`. Report per attempt:
- the box, the take-off and landing times, the landing ankle position (LL from the box centre), the peak hopping-ankle lift;
- the time to steady after landing (`steady` event), and whether the hold ended steady;
- the outcome filed (every demo attempt must be `clean`) and any slip (there must be none);
- the free foot's lowest sole height, and the largest wrist excess.

**Do not change any file in `src/games/stapu-champion-l3/` or `src/lib/stapu/`.**

---

## 11. Prove it is correct (required before saying done)

1. `npx tsc --noEmit`: zero errors.
2. `npx vitest run src/components/games/shared/instruction-scene`: all tests pass, including the **existing** Stapu Level 1 and 2, Nagada, Kabaddi, Bihu, Bhangra and Zanskar tests, unchanged.
3. The new physical-rules test loads the real `adult-female.glb`, samples every 50 ms across **every chapter** (20 ms inside flights), prints a pass/fail table and asserts every row:

| Check | Pass condition |
|---|---|
| Planted foot | on the floor, drift ≤ 0.5 cm; flat sole at floor height ± 0.5 cm |
| Real hops | sole ≥ 6 cm above the floor at every apex |
| Gravity | pelvis vertical acceleration in flight = −9.81 m/s² ± 10%; flight time matches `2·√(2h/g)` ± 10% |
| Straight flight | sideways speed constant within 5% in every flight |
| Landing zone | landing ankle within ± 0.06 LL of the box centre or the centre mark |
| Soft landing | knee 135–155° at its deepest, 150–300 ms after touchdown; no rebound above the landing height |
| Steady | hip mid-point speed < 0.1 LL/s and drift < 0.02 LL within 600 ms of touchdown, to the end of the hold |
| Hold length | ≥ 2000 ms in the box from touchdown; ≥ 700 ms still in the centre |
| Free foot up | sole ≥ 8 cm above the floor and ≥ 3 cm from the hopping leg at every frame |
| Nothing below floor | min bone and vertex height ≥ floor |
| Hands | wrists within 1 cm of their contact spots; no gap over 1 cm, no penetration; wrist excess ≤ 0.10 SW |
| Trunk, pelvis | Section 4 limits |
| Balance | centre of mass over the hopping foot on the floor (Section 4) |
| Order | right leg first; free-side box, then standing-side box; the left leg mirrored |
| Engine copies | every copied constant equals the engine's |
| Levels 1 and 2 untouched | their tests pass unchanged; their clip, props and room output are byte-identical to before |
| Detection | Section 10: every attempt `clean`, steady, no slips |

4. **Screenshots:** `/dev/instruction-scene?clip=stapu-champion-l3` and the real activity flow up to the instruction screen, with Playwright (Chromium is pre-installed; do not run `playwright install`), at 390×844 and 820×1180. For every card capture the ready stance, the deepest GATHER, the flight apex, the deepest landing, mid-hold and back in the centre. Save to `Claude outputs/stapu-l3-how-it-works-check/`. Also put one Level 3 mid-hold screenshot beside one Stapu Level 1 screenshot and one Bhangra screenshot, and confirm she is as clearly lit.
5. **Look at every screenshot** and write one line each on what it actually shows. Example: "Card 3, flight apex: in the air between the centre and the left box, right sole about 9 cm up, left foot up behind the right calf, hands on hips, body upright." If any shows a foot sliding, a stiff or bouncing landing, a free foot down, a hand off or through the hip, a landing outside the box, a lean, or a dark or tiny character, **fix it and re-run**.

---

## 12. Report back

- Files added and changed, one line each, with a clear note of every addition to the shared Stapu files and how you proved Levels 1 and 2 are unchanged.
- The Section 4 table with measured values, the hop physics numbers (rise, flight time, sideways speed, measured acceleration), the centre-of-mass margins, and the `FRAMING` row and lighting choice with their reasoning.
- The pass/fail table and the per-attempt detection report.
- The screenshot folder and your one line per screenshot.
- Anything you could not make match, and why. Do not claim it works if any check failed.

---

## 13. Working style (to avoid getting stuck)

- Small steps, each checked before the next:
  1. the ready stance with the free leg up, with a screenshot;
  2. GATHER and PUSH-OFF with the foot pinned, checked by the test;
  3. one flight and landing into the free-side box, with the physics checks and a screenshot at the apex;
  4. the hold and the hop back;
  5. the standing-side box;
  6. the mirrored left leg;
  7. chapters and cards;
  8. the dusk lane, the hop court, the stone, the hold ring, the lane's reactions.
- Reuse the Level 1, Level 2 and Bhangra patterns. Do not build a new renderer, camera or lighting system.
- If anything here conflicts with what you find in the code, **stop and report**. Do not guess.
