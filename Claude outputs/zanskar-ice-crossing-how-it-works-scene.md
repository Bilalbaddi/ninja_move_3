# Build the Zanskar Ice Crossing "How it Works" 3D scene: the Bridge March

> Read this whole file before you start. Work through the steps in order. Do not skip the checks in Section 12. Do not say "done" unless every check passes.

---

## 0. What you are building, and where it goes

Every activity has a **"How it Works" screen**: swipeable instruction cards with a live 3D character behind them showing exactly how to perform the movement. It is **not a video file**. It is a clip of joint angles played on the rigged body by the shared instruction-scene kit.

You have already built this for **The Nagada Duel**, **The Kabaddi Raiders of Haryana**, **The Bihu Boat Race** and **The Bhangra Kickback**. Build the same for **The Zanskar Ice Crossing**, with the same kit and the same patterns. The quality bar is the Fish Tap and Great Warrior scenes in kriya-v3, where every step of the movement is shown clearly and correctly.

**Workspace (the only place you edit):**
`C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move\src`

All kit paths below are under `components/games/shared/instruction-scene/`.

### Files to ADD
| New file | Modelled on |
|---|---|
| `clips/zanskar-ice-crossing.ts` | `clips/kabaddi-raiders-haryana.ts` (supine body, arms, feet-flat solve, header style) and `clips/bhangra-kickback.ts` / `clips/bihu-boat-race.ts` (chapters, one per card) |
| `props/zanskar-ice-crossing-props.ts` | `props/kabaddi-raiders-haryana-props.ts` and `props/bhangra-kickback-props.ts` (marker, tally, `DEMO_STREAK_WINDOW` mirrored from `GAME`) |
| `zanskar-chadar.ts` | `kabaddi-pitch.ts` / `bihu-riverbank.ts` / `bhangra-akhara.ts` (a drawn room) |
| `__tests__/zanskar-ice-crossing-physical-rules.test.ts` | `__tests__/kabaddi-raiders-haryana-physical-rules.test.ts` and `__tests__/bhangra-kickback-physical-rules.test.ts` (real rig, 50 ms sampling, pass/fail table) |
| `__tests__/zanskar-ice-crossing-anatomy.test.ts` | `__tests__/kabaddi-raiders-haryana-anatomy.test.ts` |

### Files to EDIT (one row or branch each, the way the other four were added)
- `clips/registry.ts` and `props/registry.ts`: add Zanskar.
- `settings.ts`: add a `ZANSKAR_CHADAR_ROOM` (`DrawnRoom`) and a `ZANSKAR_ICE_CROSSING_SCENE`, and register `'zanskar-ice-crossing'`.
- `instruction-world.ts`:
  - add the `'zanskar-chadar'` setting;
  - add its `FRAMING` row;
  - add its lighting choice from an existing preset (do not add a new lighting system);
  - add its room-build branch.
- `src/config/isotropy/instruction-deck.ts`: replace the `ZANSKAR_ICE_CROSSING` deck with the six chaptered cards in Section 9.
- **Kit extension for the bridge.** See Section 4. This is additive and defaults to off.

### Read-only (never edit)
- Everything in `src/games/zanskar-ice-crossing/` (detection, calibration, scoring, UI, audio) and `src/components/games/zanskar-ice-crossing/`. You may **read** `gorge-painter.ts` and `config/games/zanskar-ice-crossing.theme.ts` for the look of the gorge.
- `C:\Users\BILAL BUDDI\Downloads\kriya_updated\kriya-v3-main` (reference scenes).
- GitLab origin: https://gitlab.com/kriyacare-group/kriya-v3. Use the local copy.

### Do NOT change
- How the Nagada Duel, Kabaddi Raiders, Bihu Boat Race or Bhangra Kickback scenes look or move. Their clips, props, rooms, framing rows and tests must stay exactly as they are.
- Any other activity. No new npm packages, no new 3D models, no downloads. The body is the existing `ADULT_FEMALE` rig.

---

## 1. Lessons from the last four scenes. Do not repeat these mistakes

The product owner rejected earlier versions for these reasons:
1. **Nagada Duel:** the body floated, a hand went through the floor, and the body swung like a seesaw.
2. **Kabaddi Raiders:** the character performed a *different exercise* from the steps. It kept the feet on the floor instead of lifting the legs.
3. **Early versions:** too dark, too small, and the target placed where the body reached it without doing the real movement.

**Rule:** perform **exactly** the product owner's steps in Section 2. Do not simplify them or swap in an easier or different exercise. In particular, **the hips must really be lifted into a bridge and must stay up the whole time**. A body lying flat and lifting knees is the wrong exercise. If the kit cannot do a step, extend the kit as Section 4 describes. If that fails, **stop and report**. Never quietly change the movement.

---

## 2. The movement: follow EXACTLY

The product owner's steps are the final authority:

1. Lie on your back on the floor or mat.
2. Bend your knees and keep your feet on the floor.
3. Place your arms comfortably beside your body.
4. Lift your hips upward to form a bridge position.
5. Keep your hips raised and level.
6. Lift your left knee upward while keeping your hips raised.
7. Bring the left leg back down.
8. Lift your right knee upward while keeping your hips raised.
9. Bring the right leg back down.
10. Continue alternating left and right knees while keeping your hips raised.

### Setup (steps 1–4). Shown in card 1 and card 2
- **Flat:** lying face-up on the mat, side-on to the camera, **head on the LEFT**, feet on the right. Knees bent, **feet flat on the mat, hip-width apart**, toes pointing forward. Arms straight beside the body, palms down on the mat, a little out from the sides. You can reuse the Kabaddi clip's `ARMS` pose and its feet-flat solve as the starting point, but with the feet **hip-width apart** (Kabaddi keeps them together).
- **Lift into the bridge:** press through the feet and lift the hips slowly (about 1.2 s) until **shoulders, hips and knees form one straight line**. Only the upper back and shoulder blades, head and arms stay on the mat. The feet stay exactly where they are.

### The bridge (step 5). Held for the whole rest of the demo
- Straight line from shoulders through hips to knees (within 10°).
- Hips clearly off the mat (target in Section 5).
- Pelvis **level**: no tilt to either side, no twist.
- Shins roughly vertical, knees bent about 90–100°.
- Head resting on the mat, neck relaxed, eyes to the ceiling. Arms flat on the mat, palms down.

### One march (steps 6–9)
- **Lift the knee:** the called foot peels off the mat and the knee rises **toward the chest**. The thigh comes up to **vertical** (knee straight above its hip, ±10°). The knee stays bent at about 90°, so the shin is roughly level with the floor and the foot is in the air.
- **Hips stay up and level while the knee is up.** This is the whole point of the exercise. No drop on the lifted side, no drop in the middle, no twist.
- **Hold** briefly at the top.
- **Lower:** the leg comes back down **slowly** and the foot lands **flat on exactly its start spot**.
- Then the **other** knee.

### Alternating (step 10)
- **Left knee first, then right, then left…** This matches the activity: `_sideForIndex` in `src/games/zanskar-ice-crossing/activity.ts` returns `'left'` for index 0.
- The **hips never come down** between marches or between chapters once the bridge is up. The only time the body is flat is the setup at the start of cards 1 and 2.

### Never
- Let the hips sag, drop on the lifted side, or rotate. This is the fault the activity punishes.
- Push the hips higher to "help" the lift. The hip height stays constant.
- Let the planted foot slide, lift its heel or come off the mat.
- Straighten the lifted leg or kick it out. The knee stays bent and the leg stays in its own lane.
- Lift the head or shoulders, or move the arms off the mat.
- Let the lifted foot touch the other knee or leg, or let the legs pass through each other.
- Jerk or bounce. Every phase is smooth, and lowering takes longer than lifting.

---

## 3. What the activity actually measures (read it in code, then match it)

From `src/games/zanskar-ice-crossing/activity.ts` and `calibration.ts` (confirm each number yourself; the code wins if anything differs):

| Code | Meaning | What the demo must do |
|---|---|---|
| calibration: bridge pose, `HIP_ABOVE_LINE_K = 0.08` | the user calibrates **already in the bridge**; hips must sit above the shoulder-to-ankle line by ≥ 0.08 torso lengths | the demo bridge is clearly higher than that (≥ 0.25 torso lengths) |
| `targetHipY`, `lineTol = torsoLen × 0.12`, `HIP_DROP_CONFIRM_MS = 120` | during every march, hips below the bridge line for 120 ms fault the march | hip-centre height during marches stays within **1.5 cm** of the bridge hold (far inside the tolerance) |
| `_sideAngles` / `MARCH_ANGLE_THRESHOLD_RAD = 0.35` (~20°), measured against per-mark baselines | a march counts when the marching thigh's angle opens ≥ ~20° away from the planted thigh's | at the top, the thigh has moved **≥ 45°** from its bridge angle and the planted thigh has moved **≤ 2°** |
| `MARCH_HOLD_MS = 150` (or 80% density) | the lift must stay across the threshold this long | top hold ≥ 250 ms at teaching pace, ≥ 150 ms at the fastest pace shown |
| `STREAK_WINDOW = 5`, `MAX_CRYSTALS = 4` | one ice crystal per five clean base marches in a row | the props mirror these as `DEMO_STREAK_WINDOW` and the crystal cap, and the test asserts they equal `GAME`'s |
| `_sideForIndex` | left first, then alternate | demo order L, R, L, R… |
| `drawKneeMark` in `ui.ts`, and its call in `activity.ts` | where the in-activity mark is drawn relative to the called knee | the demo mark sits in the **same body-relative place**, so what users learn transfers |

Write this, with the numbers you used, into the clip's `scoredMovement` string, as the other clips do.

**Pace note:** `_buildBaseSchedule` spreads **20 base marches evenly from 0.5 s to 18.5 s, about one every 0.95 s**. That is faster than the build document's 2.6 / 2.1 / 1.7 s. The demo teaches at a slower pace first and only reaches about one march per second on card 6 (Section 9). **Do not change the schedule.** Just report the pace in your summary.

---

## 4. Kit extension: the bridge (additive, default off)

The kit can currently tip the whole rigid figure (`bodyPitch`) and curl the tailbone about the lumbar pivot (`pelvisRoll`, pivot `BodyRig.lumbarPivot = 'Bip01_Spine1'`). **Neither can make a bridge**, because a bridge lifts the pelvis and lower trunk high while the **upper back, shoulders, head and arms stay flat on the mat**. `pelvisRoll` alone only lifts the hips a few centimetres.

Add **one new optional keyframe field** for a bridge lift, built exactly the way `pelvisRoll` was added. Read how `pelvisRoll` flows through each of these first:
- `clip-types.ts`: a new optional `Keyframe` field (for example `bridgeLift`, in degrees), with a header comment in the same style;
- `clip-player.ts`: interpolate it; `null` or absent when neither key sets it;
- `rig-map.ts`: a new optional `BodyRig` pivot bone (for example `bridgePivot`) set on `ADULT_FEMALE` to the upper-back bone where the shoulder blades meet the mat. Measure which bone keeps the shoulder-blade contact on the mat; `Bip01_Spine2` is the first candidate;
- `pose-solver.ts` `applyPose`: rotate everything **below** the pivot (lower trunk, pelvis, legs) up about the pivot, and keep the pivot and everything **above** it (chest, neck, head, clavicles, arms) exactly where it was;
- `instruction-world.ts`, and the test body harness if it applies poses: pass the new value through wherever `pelvisRoll` is passed.

Because posed leg joints are **absolute in the body's standing frame** (see the Kabaddi and Bhangra clip headers), lifting the hips does not move the feet down to the floor for you. **Solve** the hip, knee and ankle angles on the real rig so both feet stay flat on their exact spots at every bridge height. Bisection or a small numeric solve is fine, as the Kabaddi feet-flat pose was solved. Then hard-code the results.

**Proof it is additive:** every existing test for the other four scenes must pass unchanged, and their clips never set the new field. Also watch the mesh at the lower back and the glutes for skin tearing or spikes as the trunk lifts. Kabaddi found tearing past a certain thigh angle. If you see it, reduce the lift inside the target range and report it.

---

## 5. Pose targets (measure on the real rig, do not guess)

| | Flat (setup start) | Bridge hold | March top (lifted leg) |
|---|---|---|---|
| Shoulder–hip–knee line | n/a | straight within 10° | planted side still straight within 10° |
| Hip centre above mat | resting on the mat | **≥ 18 cm** (and ≥ 0.25 torso lengths above the shoulder-to-ankle line) | same as the bridge hold, ±1.5 cm |
| Pelvis side tilt / twist | 0 | ≤ 2° / ≤ 2° | ≤ 3° / ≤ 3° |
| Knee interior angle | about 90–100° | about 90–100° | lifted: 85–100°; planted: unchanged ±3° |
| Lifted thigh | n/a | n/a | vertical (knee above its hip) ±10°, having moved ≥ 45° from its bridge angle |
| Lifted foot | n/a | n/a | ≥ 25 cm above the mat, shin roughly level (±20°) |
| Feet | flat, hip-width apart | flat, on the same spots (drift ≤ 0.5 cm) | planted foot flat and on its spot (≤ 0.5 cm) |
| Upper back, head, arms | on the mat | on the mat, unmoved (drift ≤ 0.5 cm) | unmoved (≤ 0.5 cm) |

---

## 6. Physical rules the animation must obey in every frame

1. **Correct orientation.** She is face-up, head on the left, and the knees bend the anatomically correct way: they point to the ceiling. Nothing is twisted or flipped. Check this in screenshots.
2. **Upper body pinned.** The head, neck, chest, shoulders, both arms and both hands keep the same world position through the whole clip (drift ≤ 0.5 cm). The shoulder blades and head stay in contact with the mat (within 1 cm).
3. **Feet.** Each foot is flat on its own spot whenever it is down (drift ≤ 0.5 cm, sole at mat height ±0.5 cm). A lowered foot lands back on its start spot (±1 cm).
4. **Nothing below the mat.** No bone and no skinned-mesh vertex goes below the mat.
5. **Hips up and level from the moment the bridge is formed.** The hip centre never falls more than 1.5 cm below the bridge-hold height. Pelvis tilt and twist stay within the table.
6. **No collision.** The lifted leg stays at least 3 cm from the planted leg. Legs never pass through each other or the torso.
7. **Symmetry.** A left march and a right march are mirror images (angles within 2°).
8. **Smooth.** Ease-in-out; no `launch`/`fall`, no snapping or teleporting. Nothing moves during holds. Lowering is longer than lifting.
9. **Real scale.** She is 1.70 m; use measured bone lengths and convert centimetres to scene units.

---

## 7. The story world: `zanskar-chadar.ts`

From the activity spec: *The Chadar, the frozen sheet of the Zanskar river, is walked in the depths of winter by traders and trekkers. At a rest stop on the ice, the guide has everyone lie back and hold their hips raised, knees marching, to keep the blood moving through legs that have been still too long in the cold.*

- Deep winter in the Zanskar gorge, Ladakh.
- The **frozen river**: a broad blue-white sheet of ice, with patches of snow and a few pressure cracks. **Steep dark rock walls** of the gorge rise on both sides, with a strip of pale winter sky above.
- Cold, clear morning light.
- She lies on a **thick woollen blanket or foam mat** laid on the ice. A trekker's rucksack and walking pole rest nearby (not overlapping her).
- Colours: use `src/config/games/zanskar-ice-crossing.theme.ts` and keep the look consistent with the activity's own gorge (`gorge-painter.ts`, read only).
- Add `ZANSKAR_CHADAR_ROOM` with a first-paint `backdropCss` gradient in the room's colours and an `alt` sentence.
- Lighting: the existing preset that reads as cold morning light (likely `'dawn'`). Do not add a new lighting system.
- The room must never cover or overlap her, the lifted knee's full path, or the mark. She is the hero of the frame and clearly lit.

---

## 8. Mark, bridge line, tally, highlight (`zanskar-ice-crossing-props.ts`)

- **Knee mark:** a small glowing ice-blue mark placed where the activity draws its own (`drawKneeMark`), above the knee being called.
  - The lifted knee **arrives at it** at the top (within 3 cm). It never intersects the body.
  - It glows when that march is called, flashes when the knee reaches it, then moves above the other knee.
- **Bridge line:** a faint line from shoulder through hip to knee, shown during cards 3, 5 and 6. It stays lit steady-blue because the hips never leave it. This teaches "hips stay on the line". It turns amber only if the hips drop, which in this demo they never do.
- A small "+1 march" pop when the foot is back down.
- **Ice-crystal tally** at the **top right**. After every `DEMO_STREAK_WINDOW` (5) clean marches, an "ICE CRYSTAL" pop and the tally ticks up. Cap it at the activity's crystal maximum, mirrored and asserted like Kabaddi's raid points.
- **Card 3 highlight:** a soft glow on the hips and seat, plus the belly (the muscles holding the bridge), during the slow-motion march.

---

## 9. Cards and chapters

The clip has **chapters**, one per card, played by the deck, exactly like Bihu and Bhangra (`ClipChapter`). The bridge stays up between chapters. Only cards 1 and 2 begin flat and lift into the bridge.

Deck rules (`instruction-deck.ts`): at most 6 cards, **no digits** other than the round length, no clinical claim, only existing `CardMotion` values. Say "activity", never "game". Six teaching cards fill the cap, so there is no separate length or "what we read" card, as with Bihu and Bhangra. Give each card an `ms` long enough for its chapter.

| # | eyebrow | headline | detail | motion | 3D chapter |
|---|---|---|---|---|---|
| 1 | How it works | **March to the mark** | Hold your hips up in a bridge. When a mark glows above one knee, lift that knee to it, then set the foot down. | hold | From flat: lift into the bridge, then a left march and a right march. |
| 2 | Where you start | **Bridge, side-on** | Lie on your back, side-on to the camera. Knees bent, feet flat, arms by your sides. Lift your hips. | approach | From flat: lift slowly into the bridge, then hold perfectly still. |
| 3 | The move | **Knee up, hips still** | Lift one knee toward your chest, knee bent. Keep your hips up and level. | hold | One left march at half speed (`rate: 0.5`), with the kit's push-in, the hip/belly glow and the bridge line. |
| 4 | The return | **Foot down, softly** | Lower the foot back to its spot, then lift the other knee. | hold | One right march with a clear hold at the top and a visibly slow lowering. |
| 5 | Watch for this | **Hips stay up** | If your hips sag below the bridge line, that march does not count. | hold | A left and a right march at teaching pace, with the bridge line glowing steady. |
| 6 | How you score | **Five clean marches, one ice crystal** | Keep your hips up the whole time. The wind picks up in the Frozen Crossing, so the marches come quicker. | clock | Ten marches alternating L/R, speeding up: four at 2.0 s, three at 1.5 s, three at 1.0 s. An "ICE CRYSTAL" pops after the fifth and the tenth. |

**Timing of one march at the 2.0 s teaching pace (faster paces scale every phase by the same ratio; lowering always stays longer than lifting; the top hold never drops below 150 ms):**

| Phase | ms |
|---|---|
| Knee lifts to the mark | 600 |
| Hold at top | 300 |
| Leg lowers, foot lands on its spot | 800 |
| Rest in the bridge | 300 |
| **Total** | **2000** |

**Setup lift** (cards 1 and 2): flat 400 ms → hips rise into the bridge 1200 ms → hold 400 ms.

Set `stillAtMs` (the reduced-motion still) to the middle of a top hold, with the bridge up and one knee lifted: the position that most needs teaching.

---

## 10. Rep-detection report (report only)

In the physical-rules test:
1. Project the demo's shoulder, hip, knee and ankle positions into the demo camera's 2D side view.
2. **Calibrate** on a bridge-hold frame the way `calibration.ts` does (`targetHipY`, `lineTol`, the hip-above-line check).
3. For each march, compute the marching and planted thigh angles against their per-mark baselines (as `_sideAngles` and the baseline logic do), the time spent across `MARCH_ANGLE_THRESHOLD_RAD`, and whether the hips ever crossed below the line.

Report per march: peak separation (must be ≥ 0.35 rad with margin), hold time, hip-line status, and whether it would count. **Do not change any file in `src/games/zanskar-ice-crossing/`.**

---

## 11. Camera and framing (the `'zanskar-chadar'` FRAMING row)

- Near side-profile like Kabaddi (`viewYawDeg` about 80–85°), **head on the left**, raised only a little (`tiltDeg` about 8–15°). Both legs must be visible: the far leg's march must not hide behind the near knee.
- Her full length fills about **60% of the frame width**. The raised knee and foot at the top of a march, and the mark above it, stay inside the frame with headroom and clearly above the card panel.
- Camera still, except the kit's card-3 push-in.
- Choose exact values on screen and write the reasoning in a comment, as the other rows do.

---

## 12. Prove it is correct (required before saying done)

1. `npx tsc --noEmit`: zero errors.
2. `npx vitest run src/components/games/shared/instruction-scene`: all tests pass, including **every existing Nagada, Kabaddi, Bihu and Bhangra test, unchanged**.
3. The new physical-rules test loads the real `adult-female.glb`, samples every 50 ms across **every chapter**, prints a pass/fail table and asserts every row:

| Check | Pass condition |
|---|---|
| Bridge formed | hip centre ≥ 18 cm above mat and ≥ 0.25 torso lengths above the shoulder–ankle line; shoulder–hip–knee straight within 10° |
| Hips stay up | from bridge-formed onward, hip-centre height never more than 1.5 cm below the hold |
| Pelvis level | side tilt ≤ 3°, twist ≤ 3° throughout |
| Upper body pinned | head, neck, chest, shoulders, arms, hands drift ≤ 0.5 cm; shoulder blades and head on the mat (≤ 1 cm) |
| Feet | planted foot drift ≤ 0.5 cm and flat; lowered foot lands on its spot ±1 cm |
| March top | lifted thigh vertical ±10° and moved ≥ 45° from its bridge angle; knee 85–100°; lifted foot ≥ 25 cm above mat |
| Planted leg still | planted thigh moves ≤ 2°, knee ±3° during the other leg's march |
| Nothing below mat | min bone and vertex height ≥ mat |
| No collision | lifted leg ≥ 3 cm from planted leg and torso |
| Order | marches go L, R, L, R… |
| Symmetry | left vs right march angles within 2° |
| Pacing | lowering longer than lifting at every pace; top hold ≥ 150 ms |
| Mark | knee within 3 cm of the mark at every top; mark never inside the body |
| Streak | `DEMO_STREAK_WINDOW === GAME.STREAK_WINDOW`; crystal cap equals `GAME.MAX_CRYSTALS` |
| Detection | Section 10: every demo march would count and the hips never cross the line |
| Additive | the other four clips never set the new bridge field; their tests unchanged and passing |

4. **Screenshots:** start the dev server and open `/dev/instruction-scene` for `zanskar-ice-crossing`. Also open the real activity flow up to the instruction screen. Use Playwright; Chromium is pre-installed, so do not run `playwright install`.
   - Capture, for every card: the **bridge hold**, the **top of a left march**, the **top of a right march** (where the card has one) and **mid-lowering**.
   - For cards 1 and 2, also capture **flat** and **mid-lift**.
   - Save them to `Claude outputs/zanskar-how-it-works-check/`.
5. **Look at every screenshot** and write one line each on what it actually shows. Example: "Card 3, top (left): shoulders and head flat, hips high and level on the bridge line, left thigh vertical with knee bent ~90° at the mark, right foot flat on its spot."
   - If any screenshot shows sagging or tilted hips, a flat body, a straight or kicked leg, a sliding foot, a lifted head or arm, a hidden far leg, torn skin, or a dark or tiny character, **fix it and re-run**.

---

## 13. Report back

- Files added and changed, one line each, with a clear note of the kit extension and how you proved it is additive.
- The final pose numbers (Section 5 table with measured values) and the `FRAMING` row with its reasoning.
- The pass/fail table and the per-march detection report.
- The activity's real march pace (Section 3 pace note).
- The screenshot folder and your one line per screenshot.
- Anything you could not make match, and why. Do not claim it works if any check failed.

---

## 14. Working style (to avoid getting stuck)

Small steps, in this order, each checked before the next:
1. the kit extension, with the other four scenes' tests still green;
2. the flat pose and the bridge-hold pose, with screenshots;
3. one left march, checked by the test and a screenshot;
4. the right march;
5. chapters and cards;
6. room, mark, bridge line, tally.

Reuse the kit and the Kabaddi, Bihu and Bhangra patterns. Do not build a new renderer, camera or lighting system. If anything here conflicts with what you find in the code, **stop and report**. Do not guess.
