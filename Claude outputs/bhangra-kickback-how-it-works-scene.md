# Build the Bhangra Kickback "How it Works" 3D scene: the Standing Bent-Leg Kickback

> Read this whole file before you start. Work through the steps in order. Do not skip the checks in Section 11. Do not say "done" unless every check passes.

---

## 0. What you are building, and where it goes

Every activity has a **"How it Works" screen**: swipeable instruction cards, with a live 3D character behind them showing exactly how to perform the movement. It is **not a video file**. It is a clip of joint angles played on a rigged body by the shared instruction-scene kit.

You have already built this for **The Nagada Duel**, **The Kabaddi Raiders of Haryana** and **The Bihu Boat Race**. Build the same for **The Bhangra Kickback**, using the same kit and the same patterns. The quality bar is the Fish Tap and Great Warrior scenes in kriya-v3, where every step of the movement is shown clearly and correctly.

**Workspace (the only place you edit):**
`C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move\src`

### Files to ADD (follow the Bihu Boat Race files as the template)
| New file | Modelled on |
|---|---|
| `components/games/shared/instruction-scene/clips/bhangra-kickback.ts` | `clips/bihu-boat-race.ts` (chapters) and `clips/kabaddi-raiders-haryana.ts` (header style, exported timeline) |
| `components/games/shared/instruction-scene/props/bhangra-kickback-props.ts` | `props/kabaddi-raiders-haryana-props.ts` (marker, tally, `DEMO_STREAK_WINDOW` mirrored from `GAME`) |
| `components/games/shared/instruction-scene/bhangra-akhara.ts` | `kabaddi-pitch.ts` / `bihu-riverbank.ts` (a drawn room) |
| `components/games/shared/instruction-scene/__tests__/bhangra-kickback-physical-rules.test.ts` | `__tests__/kabaddi-raiders-haryana-physical-rules.test.ts` and `__tests__/bihu-boat-race-physical-rules.test.ts` (real rig, 50 ms sampling, pass/fail table) |
| `components/games/shared/instruction-scene/__tests__/bhangra-kickback-anatomy.test.ts` | `__tests__/kabaddi-raiders-haryana-anatomy.test.ts` |

### Files to EDIT (one row or branch each, the way the other three activities were added)
- `clips/registry.ts`: add the Bhangra clip.
- `props/registry.ts`: add the Bhangra props.
- `settings.ts`: add a `BHANGRA_AKHARA_ROOM` (`DrawnRoom`) and a `BHANGRA_KICKBACK_SCENE`, and register `'bhangra-kickback'`.
- `instruction-world.ts`:
  - add the `'bhangra-akhara'` setting to `InstructionSetting`;
  - add its `FRAMING` row;
  - add its lighting choice, using an existing preset (do not add a new lighting system);
  - add its room-build branch.
- `src/config/isotropy/instruction-deck.ts`: replace the `BHANGRA_KICKBACK` deck with the six chaptered cards in Section 9.

### Read-only references (never edit)
- `C:\Users\BILAL BUDDI\Downloads\kriya_updated\kriya-v3-main\src\components\games\shared\instruction-scene\clips\one-leg-stance.ts`. **This is the key technique file for this activity.** It is how a standing body goes onto one leg with real physics (SHIFT → LIFT → HOLD → set down → shift back), how `rootShift` is paired with a leg tilt of exactly `asin(shift / leg)` so both feet stay planted without IK, and the measured numbers of this same body (`LEG_DROP 0.4588`, `SHIFT 0.045`, the soft standing knee).
- `...\kriya-v3-main\...\clips\kick-cycle.ts` and `high-kick.ts`: standing leg swings on this rig.
- GitLab origin: https://gitlab.com/kriyacare-group/kriya-v3. Use the local copy.

### Do NOT change
- Anything in `src/games/bhangra-kickback/` (detection, calibration, scoring, audio, UI), or the Bhangra game layer and report.
- The Nagada Duel, Kabaddi Raiders or Bihu Boat Race clips, props, rooms, framing rows or tests.
- Any other activity. No new npm packages, no new 3D models, no downloads. The body is the existing `ADULT_FEMALE` rig.

---

## 1. Lessons from the last three scenes. Do not repeat these mistakes

The product owner rejected earlier versions for these reasons:

1. **Nagada Duel:** the body floated with the hands beside the hips, a hand sank through the floor, and the body swung like a seesaw.
2. **Kabaddi Raiders:** the character performed a *different exercise* from the steps. It kept the feet on the floor instead of lifting the legs.
3. **All of them at first:** too dark, too small in frame, and the target was placed where the body reached it without doing the real movement.

**Rule:** perform **exactly** the product owner's steps in Section 2. Do not simplify them or swap in an easier or different movement. If the rig makes a step hard, **stop and report**. Do not quietly change it.

---

## 2. The movement: follow EXACTLY

The product owner's steps are the final authority:

1. Stand in an upright position with your feet comfortably apart.
2. Keep your body straight and stable.
3. Bend one knee so that the lower leg moves upward.
4. Move the bent leg backward and upward.
5. Keep the knee bent while moving the leg back.
6. Raise the leg until you reach the required position.
7. Slowly bring the leg back down to the starting position.
8. Repeat the movement with the other leg.
9. Continue alternating between the left and right legs.
10. Perform each kickback in a controlled manner.

### Start position (steps 1–2)
- Standing tall, **side-on to the camera, facing the LEFT edge of the screen**. Calibration tells users to face that way (`games/bhangra-kickback/calibration.ts`: "facing the left edge of your screen").
- Feet **hip-width apart**, flat on the floor, toes forward.
- Knees straight but not locked. Pelvis level. Trunk vertical. Head level, eyes forward, shoulders relaxed.
- **Support:** a simple wooden village chair stands just in front of her (on the side she faces). Its backrest top rail is at about her hip height, about 35–40 cm in front of her body. **Both hands rest lightly on the top rail**, arms relaxed and almost straight. The activity's safety copy requires support within reach ("keep a wall or a chair within reach"). The hands resting on the rail must **not** make her lean forward. The trunk stays vertical.

### One kickback (steps 3–7), in this order
1. **SHIFT:** the pelvis moves slightly sideways over the standing foot, both feet still flat (the `one-leg-stance.ts` technique: `rootShift` plus a leg tilt of exactly `asin(shift / LEG_DROP)`, so neither foot slides, lifts or sinks). Sideways is toward/away from the camera, so on screen this is almost invisible, but it is what makes lifting a foot physically believable.
2. **BEND (step 3):** the working knee bends to about **90°**. The heel rises behind her toward the seat, and the **lower leg swings up**. The thigh stays **vertical** (within 5°) during this phase. The foot leaves the floor at the start of this phase.
3. **KICK BACK (steps 4–6):** keeping the knee bent at about 90°, the **whole bent leg drives backward and upward from the hip**. The thigh moves behind vertical to the target in Section 3 (about 25–28° behind vertical). At the top:
   - the knee points down and back;
   - the shin points backward and slightly upward, so **the heel is higher than the knee**;
   - the sole faces back and up.

   Thigh, knee and shin stay in the sagittal plane: no swinging out to the side, and no twisting.
4. **HOLD:** a brief, still pause at the top.
5. **LOWER (step 7):** **slowly** bring the thigh back to vertical under the hip, knee still bent.
6. **SET DOWN:** the knee straightens and the foot lands softly **back on its exact start spot**, flat.
7. **SHIFT BACK:** the pelvis returns to the middle. Back in the start position.

### Alternating (steps 8–9)
- **Right leg first, then left, then right…** This matches the activity's `_legForIndex` in `games/bhangra-kickback/activity.ts` (index 0 = RIGHT). The SHIFT always goes over the *other* (standing) foot.

### Controlled (step 10)
- Smooth ease-in-out on every phase. No snap, no fling, no bounce. **Lowering takes longer than raising.**

### Never
- Lean the trunk forward, arch the back, or push the hips forward. The body stays straight (step 2). The activity also rejects a hips-forward lean (see Section 3).
- Swing a **straight** leg back. The knee stays bent the whole time (step 5).
- Lift the knee in front (a march or knee raise). The movement goes **backward**.
- Kick out to the side, rotate the leg, or let the knee flare.
- Let the standing foot slide, lift its heel, rise on its toes or sink into the floor. No hopping.
- Let the hands float off, sink into or pass through the chair.
- Perform bhangra dance arms or a jump. This is a controlled exercise, not a dance kick.
- Let the kicking foot touch the floor, the standing leg or the chair on its way.

---

## 3. What the activity actually measures (read this in code, then match it)

From `src/games/bhangra-kickback/activity.ts` (read it yourself and confirm; if any number differs, use the code's):

| Code | Meaning | What the demo must do |
|---|---|---|
| `_extension = (hip.x − knee.x) · aspect · facingSign / thighLen` | how far the **knee** is behind the **hip**, horizontally in the side view, in thigh-lengths | at the top of every kick, the knee is behind the hip by **≥ 0.40 thigh-lengths in the demo camera's projected view** (a margin over the target) |
| `EXTENSION_TARGET_K = 0.35` | a kick counts from here (≈ 20.5° of thigh behind vertical, seen side-on) | aim the top at **25–28°** thigh behind vertical, measured in 3D, and confirm the projected value above |
| `EXTENSION_LOWER_TOL_K = 0.12` | "back down" means the knee is within this of rest | at the end of every kick the knee is back under the hip (< 0.05) |
| `LEAN_ALLOWANCE_K = 0.15` | the hips moving forward over the standing leg cancels the kick | hip-centre forward drift during a kick **≤ 0.05 thigh-lengths** |
| `KICK_CONFIRM_MS = 60` | the knee must stay past the marker this long | the top hold is ≥ 200 ms at normal pace |
| `LOWER_WINDOW_MS = 1600` | time allowed to lower after the descent starts | lowering plus set-down finishes well inside it |
| `CADENCE_MS = [2400, 2000, 1700]` | real seconds between kicks, by phase | the demo's normal pace is **2.4 s per kick**; card 6 speeds up through 2.0 and 1.7 s |
| `STREAK_WINDOW` | clean kicks in a row per dhol beat (currently 3) | the props file mirrors it as `DEMO_STREAK_WINDOW`, and the test asserts it equals `GAME.STREAK_WINDOW`, exactly as Kabaddi does |
| `_markPos` | the in-activity marker sits behind the hip at the target distance, at the knee's rest height | the demo marker sits in the **same body-relative place**, so what users learn transfers |

Write this, with the numbers you actually used, into the clip's `scoredMovement` string, the way the Kabaddi and Bihu clips do.

Note: the build document describes a beat every *five* kicks and a 2.1 / 1.7 / 1.3 s cadence. The shipped code uses the values above. **The demo follows the code**, because that is what users will experience.

---

## 4. Pose targets (measure them on the real rig, do not guess)

Posed joint angles in this kit are **absolute in the body's standing frame** (see `clip-types.ts` and the Kabaddi clip header). This rig's rest thigh and shin do not hang exactly vertical, so solve the numbers on the rig. Use a throwaway numeric solve, as the Bihu clip did. Then hard-code the results and have the test re-measure them.

| | Start | End of BEND | TOP of kick |
|---|---|---|---|
| Working thigh, angle behind vertical (sagittal, world) | 0° (±2) | 0° (±5) | **25–28°** |
| Working knee interior angle | 175–180° | 85–100° | 85–100° |
| Working heel vs knee height | below | about level | **higher than the knee** |
| Working hip abduction / rotation | 0 | ≤ 5° / ≤ 5° | ≤ 8° / ≤ 5° |
| Working foot | flat on the floor | off the floor | in the air, ≥ 25 cm above the floor |
| Standing leg | straight, knee soft (~4°, as `one-leg-stance.ts` `SOFT`) | same | same |
| Standing foot | flat, planted | planted (drift ≤ 0.5 cm) | planted (drift ≤ 0.5 cm) |
| Trunk tilt from vertical | 0° (±2) | ≤ 5° | **≤ 5°** |
| Pelvis side-to-side level | level | ≤ 2 cm hip-height difference | ≤ 2 cm |
| Hands | on the chair rail | on the rail (≤ 1 cm) | on the rail (≤ 1 cm) |

---

## 5. Physical rules the animation must obey in every frame

1. **Correct orientation.** She stands upright, side-on, facing screen-left. The knee bends the anatomically correct way: the heel travels **back** toward the seat, never forward. Check this in screenshots.
2. **Standing foot planted.** The standing ankle and toe keep the same world position (drift ≤ 0.5 cm), at floor height (±0.5 cm). The heel never lifts.
3. **Both feet planted between kicks.** Each foot lands back on its own start spot (±1 cm).
4. **Nothing below the floor.** No bone and no skinned-mesh vertex goes below the floor.
5. **No self-collision.** The kicking leg stays at least 3 cm from the standing leg at every point. The legs never pass through each other, the chair or the body.
6. **Hands on the support.** The wrists stay within 1 cm of their contact points on the chair rail. The hands never sink into or float above it.
7. **Trunk upright and still.** The trunk (pelvis to neck) tilt stays ≤ 5° from vertical in the sagittal plane and ≤ 3° sideways. The head stays level.
8. **No forward hip push.** The hip centre's forward drift (toward the facing direction) stays ≤ 0.05 thigh-lengths.
9. **Smooth.** Ease-in-out (`smooth`). No `launch`/`fall` eases, no snapping, no teleporting. Nothing moves during holds, apart from what `one-leg-stance.ts` does to stay alive.
10. **Real scale.** Use the rig's measured lengths. She is 1.70 m; convert centimetres to scene units.

---

## 6. The story world: `bhangra-akhara.ts`

From the activity spec: *In a Punjab village akhara, bhangra dancers drill a sharp backward leg-kick to the beat of the dhol long before Baisakhi, the harvest festival. You are new to the akhara, matching the kick to the beat before you're allowed to dance in the front row.*

- Late afternoon before Baisakhi, warm golden light.
- Swept, packed-earth ground. A low mud-brick wall behind with a painted wooden door. A golden wheat field beyond the wall.
- A **dhol** resting on a **charpai** at one side. A few strings of marigold.
- The **wooden chair** she holds is part of the room: simple and village-style, with its top rail exactly where her hands rest.
- Colours: use `src/config/games/bhangra-kickback.theme.ts`.
- Add a `BHANGRA_AKHARA_ROOM` with a first-paint `backdropCss` gradient in the room's colours and an `alt` sentence, like the other rooms.
- Lighting: pick the existing preset that reads as warm late-afternoon light (`'evening'` or `'dawn'`). Do not add a new lighting system.
- The room must **never** cover or overlap her legs, the kicking leg's full path, or the marker. She is the hero of the frame and clearly lit.

---

## 7. Marker, tally, joint highlight (`bhangra-kickback-props.ts`)

- **Marker:** a glowing ring in the Bhangra accent colour.
  - Place it where the activity draws its own marker (`_markPos`): **behind the hip at the target distance, at the knee's rest height**, on the side of the leg being called.
  - At the top of each kick the **knee arrives at it** (within 3 cm). It must never intersect the body.
  - It glows when that kick is called and flashes when the knee reaches it. Then it moves behind the other leg for the next kick.
- A small "+1 kick" pop when the leg is **back down** (a kick counts on the return, as the deck says: "A kick counts once the leg comes back down under control").
- **Dhol-beat tally** at the **top right**. After every `DEMO_STREAK_WINDOW` clean kicks in a row, a "DHOL BEAT" pop and the tally ticks up. Cap it at the activity's reachable maximum (`REACHABLE_DHOL_BEATS`), mirrored and asserted like Kabaddi's.
- **Card 3 joint highlight:** a soft glow on the working hip and seat area (the muscles doing the work) during the slow-motion kick.

---

## 8. Camera and framing (the `'bhangra-akhara'` FRAMING row)

- Near side-profile, `viewYawDeg` about 75–85°, so the backward travel of the leg lands **across** the screen, with enough turn toward the viewer that the **far leg's kick is not hidden** behind the standing leg. Choose the exact value on screen and write the reason in a comment, as the other rows do.
- Standing body at about **55–60% of the container height**. Her whole body, the chair and the kicking foot at the top of every kick stay in frame, clearly above the card panel.
- Level or only slightly raised (`tiltDeg` 0–10).
- Camera still, except the kit's existing card-3 push-in.

---

## 9. Cards and chapters

The clip has **chapters**, one per card, played by the deck, exactly like the Bihu Boat Race (`ClipChapter`, `BIHU_CHAPTERS`). Between chapters she rests in the start pose (feet down, weight centred), so every chapter starts from it.

Deck rules (from `instruction-deck.ts`): at most 6 cards, **no digits** other than the round length, no clinical claim, only existing `CardMotion` values. Say "activity", never "game". Six teaching cards fill the cap, so like Bihu there is no separate length or "what we read" card.

| # | eyebrow | headline | detail | motion | 3D chapter |
|---|---|---|---|---|---|
| 1 | How it works | **Kick to the marker** | When the marker glows behind you, swing that bent leg back and up to meet it, then lower it slowly. | kick | Two kicks at normal pace: right, then left. |
| 2 | Where you stand | **Side-on, hands on a chair** | Stand tall, feet apart, side-on to the camera. Rest your hands on a chair in front of you. | approach | Start pose held perfectly still. |
| 3 | The move | **Bend, then drive back** | Bend your knee to lift your foot, then push the bent leg back and up. Keep the knee bent. | kick | One kick (right) at half speed (`rate: 0.5`), with the hip glow and the kit's push-in. The BEND and the KICK BACK must read as two distinct stages. |
| 4 | The return | **Lower it slowly** | Bring the leg back under your hip and set your foot down softly. Then switch legs. | kick | One kick (left) with a clear hold at the top and a visibly slow lowering. |
| 5 | Watch for this | **Stay tall** | Do not lean forward or push your hips forward. Only the leg moves. | hold | One kick (right) at normal pace. A soft line glows along her upright back to show the trunk does not move. |
| 6 | How you score | **Clean kicks earn a dhol beat** | Alternate legs and keep every kick controlled. The dhol speeds up for the Baisakhi beat. | clock | Six kicks alternating, speeding up: two at 2.4 s, two at 2.0 s, two at 1.7 s. The tally pops a "DHOL BEAT" after every `DEMO_STREAK_WINDOW` clean kicks. |

If `DEMO_STREAK_WINDOW` stays at three, you may write card 6's headline as "Three clean kicks, one dhol beat", in words and never as a digit. Give each card an `ms` long enough to play its chapter fully, as the Bihu deck does.

**Timing of one kick at the 2.4 s pace (faster paces scale every phase by the same ratio; lowering always stays longer than raising):**

| Phase | ms |
|---|---|
| SHIFT onto the standing foot | 200 |
| BEND (knee to ~90°, foot leaves the floor) | 300 |
| KICK BACK (thigh to 25–28° behind vertical) | 400 |
| HOLD at top | 250 |
| LOWER (thigh back to vertical, knee still bent) | 550 |
| SET DOWN (knee straightens, foot lands on its spot) | 400 |
| SHIFT BACK to the middle | 300 |
| **Total** | **2400** |

Set the clip's `stillAtMs` (the reduced-motion still) to the middle of a top hold, the position that most needs teaching.

---

## 10. Rep-detection report (report only)

In the physical-rules test, project the demo's hip and knee positions into the demo camera's 2D view for every kick. Compute the activity's `_extension` value, and the lean measure from `_leaning`, frame by frame. Report per kick:
- the peak extension (must be ≥ 0.40);
- whether it returned below `EXTENSION_LOWER_TOL_K`;
- the lean measure (must stay below `LEAN_ALLOWANCE_K`);
- whether the kick would count.

**Do not change any file in `src/games/bhangra-kickback/`.**

---

## 11. Prove it is correct (required before saying done)

1. `npx tsc --noEmit`: zero errors.
2. `npx vitest run src/components/games/shared/instruction-scene`: all tests pass, including the **existing** Nagada, Kabaddi and Bihu tests (nothing of theirs may change).
3. The new physical-rules test loads the real `adult-female.glb` (like the Kabaddi and Bihu tests), samples every 50 ms across **every chapter**, prints a pass/fail table and asserts every row:

| Check | Pass condition |
|---|---|
| Standing foot planted | ankle and toe drift ≤ 0.5 cm, height = floor ± 0.5 cm, heel never lifts |
| Feet return | each foot lands on its start spot ± 1 cm; both flat between kicks |
| Nothing below floor | min bone and vertex height ≥ floor |
| BEND | thigh within 5° of vertical while the knee reaches 85–100° |
| TOP | thigh 25–28° behind vertical; knee 85–100°; heel higher than knee; working foot ≥ 25 cm above floor |
| In-plane | working hip abduction ≤ 8°, rotation ≤ 5° |
| Trunk | tilt ≤ 5° sagittal, ≤ 3° sideways; head level |
| No forward push | hip-centre forward drift ≤ 0.05 thigh-lengths |
| Pelvis level | hip-height difference ≤ 2 cm |
| Hands | wrists within 1 cm of the chair-rail contact points throughout |
| No collision | kicking leg ≥ 3 cm from standing leg, chair and body |
| Alternation | kicks go R, L, R, … |
| Pacing | lowering + set-down longer than bend + kick-back, at every pace |
| Marker | knee within 3 cm of the marker at every top; marker never inside the body |
| Streak | `DEMO_STREAK_WINDOW === GAME.STREAK_WINDOW`; tally cap equals `REACHABLE_DHOL_BEATS` |
| Detection | Section 10: every demo kick would count |

4. **Screenshots:** start the dev server and open `/dev/instruction-scene` (the existing dev harness) for `bhangra-kickback`. Also open the real activity flow up to the instruction screen. Use Playwright; Chromium is pre-installed, so do not run `playwright install`. For every card, capture the **start pose**, the **end of BEND**, the **top of the kick** and **mid-lowering**. Save them to `Claude outputs/bhangra-how-it-works-check/`.
5. **Look at every screenshot** and write one line each on what it actually shows. Example: "Card 1, top (right leg): standing tall, hands on chair rail, left foot flat, right knee bent ~90°, right thigh well behind the hip, heel above knee, knee at the marker."
   - If any screenshot shows a lean, a straight-leg kick, a knee raised in front, a sliding or lifted standing foot, a hand off or through the chair, a hidden kicking leg, or a dark or tiny character, **fix it and re-run**.

---

## 12. Report back

- Files added and changed, one line each.
- The final pose numbers (Section 4 table with measured values) and the `FRAMING` row with its reasoning.
- The pass/fail table and the per-kick detection report.
- The screenshot folder and your one line per screenshot.
- Anything you could not make match, and why. Do not claim it works if any check failed.

---

## 13. Working style (to avoid getting stuck)

- Small steps, in this order, each checked before the next:
  1. start pose (standing, feet, hands on chair) with a screenshot;
  2. one right kick: SHIFT → BEND → KICK BACK → HOLD → LOWER → SET DOWN → SHIFT BACK, checked by the test and a screenshot;
  3. mirror it for the left leg;
  4. chapters and cards;
  5. room, marker, tally.
- Reuse the kit and the Bihu and Kabaddi patterns. Do not build a new renderer, camera or lighting system.
- If anything here conflicts with what you find in the code, **stop and report**. Do not guess.
