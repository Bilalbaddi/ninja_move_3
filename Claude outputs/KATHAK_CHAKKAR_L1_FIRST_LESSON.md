# Kathak Chakkar · Level 1 · First Lesson

A build prompt for Claude Code. Repo: `Kriya_ninja_move` (Next.js 14, client-only, vitest). Game id `kathak-chakkar-l1`.

**How to run it.** Keep this file in the repo at `Claude outputs/KATHAK_CHAKKAR_L1_FIRST_LESSON.md`. Open Claude Code at the repo root and send this one line:

> Read "Claude outputs/KATHAK_CHAKKAR_L1_FIRST_LESSON.md" and build it exactly as written, step by step.

This file builds one complete activity. Level 2 (Dress Rehearsal) and Level 3 (Stage Night) are separate activities with their own prompt files. Do not build them here. This file also builds the shared Kathak modules that the other two levels will reuse.

This prompt is written in plain English on purpose. It contains no code. Every rule, number, file path and sentence of player copy is stated in words; turn them into code yourself, following the patterns of the files it tells you to read.

---

## 0 · How to work on this (read this first)

The design is finished. Your job is to build it, not to redesign it.

1. **No planning phase.** Do not enter plan mode, do not write a design document, and do not audit the repo. The audit has been done and its results are in this file.
2. **One step at a time, in the order of section 13.** For each step, read only the files that step names, write the code, run that step's check, and move on. Keep a todo list with one item per step.
3. **Everything you need is here.** When a small detail is missing, copy what the existing activity The Flamingo Watch of the Rann (`flamingo-watch-rann`) does and keep going. Do not weigh alternatives.
4. **When this file and the code disagree, the code wins.** Adapt in the smallest way, write one line about it in your hand-off notes, and keep going. Do not stop to ask.
5. **Two strikes.** If the same check fails twice for the same reason, stop and tell me what failed and what you tried. Do not try a third approach.
6. **Search and read only under `src/`, `public/` and `scripts/`.** The folder `.claude/worktrees/` holds an old copy of this repo: never read it, never edit it, and ignore every search hit inside it. Ignore the legacy folders at the repo root (`fish_tap/`, `cat_stance/`, `peacock_stance/` and the like) and every other file in `Claude outputs/` and `docs/`.
7. **Do not open these large files in full.** Use Grep for the lines you need: `src/components/games/isotropy-flow/isotropy-flow-shell.tsx` (what it does is described in section 4), `src/components/games/bhangra-kickback/game-layer.tsx`, `src/components/games/nagada-duel/game-layer.tsx`, `src/styles/isotropy-flow.css`, `src/lib/isotropy/score-card-copy.ts`, `src/config/games/launcher-cards.ts`, `src/components/games/registry.ts`.
8. **Kathak is self-contained.** If Stapu Champion files exist (`src/lib/stapu/`), do not import from them and do not change them. Every Kathak module lives under `src/lib/kathak/`, `src/games/kathak-chakkar-l1/`, `src/components/games/kathak-chakkar-l1/` and the two shared Kathak components named in this file.
9. **Touch nothing you were not asked to touch.** No refactors, no renames, no "while I am here" fixes. The existing files you may edit are only the eight listed at the top of section 13.
10. **Keep your messages short.** One or two lines per step.
11. **Stop and ask me only for these four blockers:**
    - `node_modules` is missing and `npm install` fails.
    - The word `kathak` already appears somewhere under `src/`.
    - A test of an existing activity can only pass by changing that activity's behaviour, score or copy.
    - A file this prompt tells you to copy from does not exist and has no obvious equivalent.

---

## 1 · What you are building

**Kathak Chakkar: the stillness after the spin.** The player turns on the spot and then stands perfectly still, like a Kathak dancer finishing a spin. It shows how well they control a turn and how quickly they become steady again.

**Why it matters (for the report, not for the player).** Many falls at home happen while turning, in the kitchen or the bathroom. Slow turns, many small steps and a long wobble afterwards are early warning signs.

**The story of the whole activity.** "I have joined a Kathak class in Lucknow. My teacher says: Anyone can spin. A dancer is known by the stillness after. In each level I learn a bigger turn. I must finish in a steady pose the moment the tabla falls silent: first in class, then at rehearsal, then on stage."

**This level: First Lesson.** Story moment: in the classroom, learning the basics. What the level asks: a **half turn** (180 degrees), finishing with the back square to the camera. The player holds the finishing pose there, and on the next call turns on round to face the front again.

**How it is performed, exactly as the source document says:**
1. The phone stands upright about 3 metres away. The player clears a circle of floor about 1 metre wide. A chair back stands within reach.
2. The player stands facing the camera with arms relaxed for the camera check.
3. The tabla plays a short count. **All cues are by sound**, because the player will not always be facing the screen.
4. On the cue, the player turns on the spot in the direction called out, using small steps at a comfortable speed.
5. When the tabla stops, the player brings the feet together, joins the hands at the chest, and holds still for 3 seconds.
6. A lamp lights for each steady finish. After a half turn, the player turns back to the front on the next cue.
7. The level has three turns starting to the left and three starting to the right, with a 10-second rest between them.
8. A **stumble** is counted if the player takes extra steps after stopping, steps sideways, stops mid-turn, or touches the support.

**Safety, from the source document.** Turns are slow and never rewarded for speed. The activity pauses if the player reports dizziness. Anyone with active vertigo performs this only when a clinician has cleared it.

**What the doctor reads from it:** turn time for each direction; the number of steps used to turn (more steps point to a more cautious, less stable turn); settling time (how long the body takes to become still after stopping); left turn against right turn; stumbles by type, and how far into the turn they first appear.

---

## 2 · Decisions already made (do not reopen)

| # | Decision |
|---|---|
| 1 | Game id `kathak-chakkar-l1`. Player-facing name `Kathak Chakkar · Level 1`. Level name `First Lesson`. Never show an id to a player. |
| 2 | The six turns alternate, starting to the left: left, right, left, right, left, right. Three start to the left and three to the right, as the document asks, and alternating keeps dizziness from building up on one side. |
| 3 | **The tabla tells the player when to stop.** A slow, steady tabla rhythm plays while the player turns. The engine watches the body come round; the moment the player arrives at the finishing position, the tabla plays one strong closing stroke and falls silent. That stroke is "the moment the tabla falls silent", and every after-the-stop measure is timed from it. |
| 4 | **The return half turn.** After the held finish with the back to the camera, the next call asks the player to turn on round to the front, **in the same direction** as the first half. That way every half turn of a left-starting turn is a turn to the left, and the left-against-right comparison stays clean. The return is cued and watched, but it is not scored and lights no lamp. A support touch on the way back is counted and logged in its own field (`returnSupportTouches`); it does not change that turn's finish or points, but it does keep the run from being a clean run. |
| 5 | One lamp per turn: six lamps per level. A lamp lights only for a **steady finish** (section 8.6). |
| 6 | The flow: Kathak uses the **isotropy flow** (`usesIsotropySetup: true`), this repo's port of the Fish Tap flow from the reference app: poster, intake, instruction cards, camera, calibration, round, score card, report. You do not change the shell. |
| 7 | The score is computed on the device through the shared Ten Worlds spine in `src/lib/scoring/ten-worlds-spine.ts`: **20 points per steady finish**, **8 points for a turn finished without a stumble but not steady in time**, **2 points for a turn finished with a stumble**, nothing for a turn not finished. Six turns give at most 120, which is the spine's ceiling. No bonus. These points are provisional. (A run in which every turn stumbled still gets a reading; only a run with no finished turn shows "No reading taken".) |
| 8 | No intro film and no 3D demonstration exist yet. Both get one plain black placeholder image (section 4). Do not draw a poster and do not build a 3D clip. |
| 9 | The activity opens at `/app/games/kathak-chakkar-l1` (the existing dynamic route). It is added to the launcher list in `src/app/page.tsx`. It is not added to `PLAY_ORDER`; it plays after the existing activities by `sortOrder: 211`. |
| 10 | No countdown clock is shown and nothing rewards speed. The round has a silent cap of 480 seconds, not counting safety pauses. The config's `durationSeconds: 210` (about three and a half minutes, the length of a calm run) is only the typical length printed on cards. The shared HUD still draws its ring with no number in it; that is accepted. Do not hide the ring and do not put a number in it. |
| 11 | The overlay canvas uses `object-cover`, the same crop as the video, so the floor circle and the ankle bells sit on the player's real feet (section 6.1). Other layers in this repo stretch the canvas; Kathak does not, on purpose. |
| 12 | In raw data and in the report, a turn is named by the direction it **started**: `left…` and `right…`. |
| 13 | A clean Level 1 (all six turns finished with no stumble anywhere and no safety pause) is recorded on this device, because the document's shared rule is that harder levels open only after a clean earlier level. Level 2 will read the record. This level only writes it. |

---

## 3 · Repo rules that apply here

- Do not commit, push, branch or tag. Never add everything to git at once.
- This app is client-only. No server code, no API route, no database, no new dependency.
- Never show a made-up, default or placeholder number. A value the run did not produce is left out of the raw data and reads "Not measured this run" in the report. A real count of zero is shown as zero.
- TypeScript strict. No `any`, except the two lines that disable the lint rule for the MediaPipe objects, which you copy with the layer.
- Player-facing copy uses performance language. No clinical or injury claim. No emoji anywhere in source.
- Tests live beside their source as files ending in `.test.ts` (vitest, jsdom).
- All Kathak sound lives in one module, `src/lib/kathak/kathak-audio.ts`, built in the style of `src/games/living-root-bridge/audio.ts`: its own lazily created audio context, every call wrapped so a failure never throws, a guarded speech queue. **No audio files.** Every sound is synthesised. Sound fires on state changes and on the tabla's own beat schedule, never once per video frame.
- One message on screen at a time, through `GameMessageSlot` and `pickMessage`.
- A framing problem is never a penalty.
- Kathak's story colours are named constants in `src/lib/kathak/kathak-palette.ts`. Do not scatter new colour literals through the layer or the art (the two the copied camera-error screen already carries stay as they are).
- Do not change the shell, `PLAY_ORDER`, any shared component, or the scoring, copy or behaviour of any existing activity.

---

## 4 · The flow: the same as Fish Tap, stage by stage

`src/app/app/games/[gameId]/page.tsx` already sends every config with `usesIsotropySetup: true` to `IsotropyFlowShell`. The shell runs these stages in this order. Do not add a screen and do not skip one.

| # | Stage | Component (already exists) | What Kathak supplies |
|---|---|---|---|
| 1 | Poster, the landing screen | `PosterBriefingLayer`, first screen only | The black placeholder as `isotropySetup.poster.heroImage` with `heroFit` set to `cover`. The name, the story hook and the button label from section 12. |
| 2 | Intake (age, gender, pain) | `IntakeCard` over `ActivityPreview` | Nothing new. The backdrop is the black placeholder, through an `INTRO_MEDIA` entry that has a `poster` and no `video`. |
| 3 | Instruction cards ("how it works") | `InstructionCards` over `ActivityPreview` | Six cards from a `DECKS` entry (section 12). The black placeholder sits behind them because Kathak is **not** added to `SCENES` in `src/components/games/shared/instruction-scene/settings.ts`. Do not write a 3D clip. |
| 4 | Camera permission | the shell | Nothing new. |
| 5 | Calibration | `CalibrationOverlay` from `src/components/games/shared/calibration-overlay-iso.tsx`, inside the layer | The gate of section 7. |
| 6 | 3, 2, 1 | drawn on the canvas by the calibration engine, as `flamingo-watch-rann` does | |
| 7 | The story moment, then the round | the level's engine and layer | Sections 8 to 10. The shell's pause menu, its "read the instructions" detour and its nobody-in-frame pause all work because the engine registers with the pause contract. |
| 8 | Score card | `ActivityScoreCard`, fed by `scoreCardInputsFor` | One `ADAPTERS` entry (section 11.1). |
| 9 | Detailed report | `FiveReportScreen`, fed by `measuredRowsFor` | One `FIVE_REPORT_ENTRIES` entry and one case in `measuredRowsFor` (section 11.2). |

**The placeholder file.** Create `public/games/kathak-chakkar/placeholder-black.svg`: a plain SVG document, 720 wide by 1280 high, holding one rectangle that fills it in pure black. All three Kathak levels use this one file.

In your hand-off, name the places to change when the real media arrives:
- The landing film: the `INTRO_MEDIA` entry for `kathak-chakkar-l1` in `src/config/isotropy/intro-media.ts` (add a `video`, replace the `poster`), and `isotropySetup.poster.heroImage` in the config.
- The 3D demonstration: a `SCENES` entry in `src/components/games/shared/instruction-scene/settings.ts`, plus its clip in that folder.

---

## 5 · The story on screen (the part the player remembers)

The player must feel they are in a real Kathak class in Lucknow, not standing in front of a diagram. Every visual and every sound below serves that story. Give sections 5 and 9 real care.

### 5.1 The story moments of this level

The level has four story beats. Each one is a short, unhurried moment: a line of story text drawn in the scenery's caption card (section 9.3), the matching spoken line, and a change in the scene. No other message is on screen while a story beat is up, and nothing is counted during it.

| Beat | When | Caption card (exact text) | Spoken (exact text) | In the scene |
|---|---|---|---|---|
| **The lesson begins** | right after the 3, 2, 1, before the first call | Eyebrow: `First Lesson`. Line: `"Anyone can spin. A dancer is known by the stillness after."` Small line under it: `— your teacher` | "Welcome to class. Anyone can spin. A dancer is known by the stillness after." | The morning light brightens through the lattice window. The teacher, seated by the tabla, raises a hand. The classmates settle. Lasts 5 seconds. |
| **The first stillness** | the first time a lamp lights | Line: `The first lamp is lit.` | "Good. That is the stillness." | The lamp's flame blooms; the teacher nods once. Lasts 2.5 seconds, and comes before the return call, which waits for it. |
| **Halfway** | after turn three is complete | Line: `Now the other side, the same stillness.` | "Halfway. Breathe." | The light shifts a little warmer. Shown at the start of that rest. |
| **The lesson ends** | after turn six | Eyebrow: `First Lesson`. Line: with six lamps, `Six lamps. Tomorrow, the full turn.`; otherwise `Every lamp is a stillness learned.` | With six lamps: "Six lamps. Tomorrow, the full turn." Otherwise: "Well done. Your results are ready." | All lit lamps glow together; the classmates clap softly; with six lamps the flower shower falls (section 9.5). Lasts 4 seconds, then the round ends. |

### 5.2 The four markers from the source document (each must be unmistakable)

| Marker in the document | How it appears in this level |
|---|---|
| A row of lamps, one lit for every steady finish | Six brass diyas on a low carved wooden plank along the bottom of the screen. Unlit, each is a dark brass lamp with a faint wick. On a steady finish one lamp lights: a small flame grows from the wick over 400 ms, a warm halo opens round it, and it then flickers gently for the rest of the level. |
| Ankle bells ring cleanly on a steady stop and jangle on a wobble | In this first lesson the player wears a single light strand of practice bells, drawn on the canvas round each ankle. A steady finish: one bright, tight ring of the bells and a brief golden sparkle round both ankles. A wobble or a stumble after the stop: a loose, uneven jangle and the bells shiver. |
| The audience grows from classmates to a full hall across the levels | Level 1 is the smallest audience: three classmates sitting on the floor of the classroom and the teacher at the tabla. (Level 2 adds the rehearsal crowd, Level 3 the full hall.) |
| A flower shower for six steady finishes in a row | When all six turns of the level end in a steady finish, marigold and rose petals fall across the whole screen for 3 seconds at the "lesson ends" beat. |

---

## 6 · Camera and measurement rules

Front view, phone upright, whole body in frame. MediaPipe pose landmarks used: nose 0, left eye 2, right eye 5, shoulders 11 and 12, wrists 15 and 16, hips 23 and 24, knees 25 and 26, ankles 27 and 28. Anatomical left is 11, 15, 23, 25, 27.

All of the geometry below goes in `src/lib/kathak/kathak-geometry.ts`, pure and free of the DOM.

### 6.1 The canvas shares the video's crop

The video is drawn with `object-cover`, so on a phone only part of the camera frame is visible. For Kathak the floor circle and the bells must sit on the real feet, so:

- Give the canvas the same full-size absolute positioning as the video **and** `object-cover`, mirrored with the same horizontal flip. The canvas bitmap stays the size of the video frame.
- Compute the **visible frame**, the part of the camera frame the player can actually see, with a pure helper. Take the scale as the larger of two ratios: the box width divided by the frame width, and the box height divided by the frame height. The visible share of the width is the box width divided by the frame width times that scale, never more than one; the visible share of the height is worked out the same way. The visible frame is centred, so its left edge sits at half of one minus the visible width share, and its right edge at half of one plus it; the top and bottom follow the same pattern.
- The layer passes the visible frame to both engines after the video's size is known and again on every window resize, using the video's size and the layer root's client width and height. Inside the engines the default is the whole frame (that is what the tests use).
- Nothing the player must see may be drawn outside the visible frame.

### 6.2 Units and body sizes

1. **One unit.** A landmark's x is a share of the frame width and its y a share of the frame height. Before taking any distance, convert every point to **frame-height units** by multiplying x by the canvas width divided by the canvas height. Never mix the two axes.
2. **Body sizes, measured during the calibration hold and kept as medians.** Leg length `LL`: hip to knee plus knee to ankle, averaged over both legs. Calibrated shoulder width `SW0`: shoulder to shoulder, facing the camera. Hip width `HW0`: hip to hip. Trunk `TR`: shoulder mid-point to hip mid-point.
3. **Never hardcode which way is left.** The engine works on raw, unmirrored landmarks. At calibration store the screen direction of the player's left side: positive one when the left hip's x is larger than the right hip's, otherwise negative one.
4. **Lifted foot.** Do not use a fixed floor line: a foot that slides a little further from the phone looks higher on screen. Instead compare the two ankles: in each frame the **lower** ankle on screen is the planted foot, and the other ankle is **lifted** when it is more than 0.06 `LL` above the lower one. It is **down** again when the two are within 0.03 `LL` of each other.
5. **Smoothing.** Smooth every landmark a rule reads with an exponential average whose weight comes from `emaAlpha` in `src/lib/game/smoothing.ts` with a base of 0.4. Reset it when tracking is lost.
6. **The round clock.** Every timer in the round reads the engine's `PausableClock` (from `src/lib/game/pause-contract.ts`). No direct calls to the browser's own time functions and no timeouts inside round logic, with one exception: the `FramingProbe` sample, which must use real time. A pause then freezes everything at once.
7. **Tracking unsure.** Before a turn (calibration and ready), a frame is unsure when either shoulder, either hip or either ankle has visibility under 0.4. **During a turn, its hold and the return**, low visibility is normal (side-on, one shoulder hides the other), so keep using the landmark positions whatever their visibility; a frame is unsure only when there are no landmarks at all. Wrists, nose and eyes are never required.
8. **The drawn circle is the tested circle.** Draw the floor circle and the tolerance from the same numbers the rules test.

### 6.3 How the camera reads a turn (the heart of this activity)

This is in `src/lib/kathak/kathak-turn.ts`: a pure tracker that is stepped once per frame with the time and the smoothed landmarks.

- **The width signal.** The shoulder ratio is the current shoulder width divided by `SW0`. Facing the camera, or with the back square to it, the ratio is near one; side-on it falls towards zero. As the source document says, the width shrinks as the body turns and widens again as it comes round.
- **Wide and narrow.** The body is **wide** while the ratio is 0.85 or more, and **narrow** while it is 0.40 or less. In between it is "turning".
- **Quarter turns.** A turn is counted in quarters. Each time the body goes from wide to narrow, that is one quarter. Each time it goes from narrow back to wide, that is another quarter. So a half turn is wide, narrow, wide: two quarters. A full turn is four quarters, a full turn each way is eight. A partial turn that never reaches narrow and comes back to wide counts no quarter (the player hesitated and came back).
- **Facing or back to the camera.** Read the face: the face is **seen** when the nose has visibility 0.6 or more and at least one eye 0.5 or more; it is **hidden** when the nose is under 0.35 and both eyes are under 0.35; otherwise it is unknown. After each narrow passage the body is expected to have flipped (facing becomes back, back becomes facing). Trust that alternation, and let a clear face reading overrule it: if the face is clearly seen after a narrow passage that should have left the back to the camera, the player turned back the way they came, and that passage does not count as progress.
- **Turn start.** A turn is detected when, after the "go" stroke, the shoulder ratio stays below 0.85 for 150 ms. Its **start time** is back-dated to the last frame before that, still after the "go", at which the ratio was 0.95 or more (the moment the body left square). If there is none, use the "go" stroke.
- **Direction.** The head leads the turn, so the nose moves towards the turning side first. In the last 600 ms before the turn start and the first 600 ms after it, find the first moment the nose sits at least 0.15 `SW0` to one side of the shoulder mid-point. Using the stored direction of the player's left, that side is the turn's direction. If the nose never shows clearly, use the direction that was called.
- **Wrong way.** If the direction read is the opposite of the one called, the turn still counts, filed under the direction actually turned, and the turn record notes "wrong way". Never ask the player to reverse in the middle of a turn.
- **Arrival.** After the last required narrow passage, the player has arrived when the ratio has been 0.95 or more for 150 ms (square again), or when it is above 0.85 and has stopped rising for 300 ms (the body has come to rest a little short of square, which is fine). The **arrival time** is the first frame of that square or resting stretch. The face reading is not required for arrival (it is often unknown from behind); it only overrules, as above, when it clearly contradicts the expected side, and only when it is very confident (nose visibility 0.8 or more and both eyes 0.7 or more).
- **Turn time.** Arrival time minus start time, in seconds with one decimal. Both ends are taken at about 18 degrees from square (where the ratio is 0.95), so the turn time covers the turn itself and not the standing still before or after it.
- **Stopped mid-turn.** While turning (after the turn start and before arrival), a stall is 2.5 seconds in which all of these hold: no quarter is gained, the shoulder ratio changes by less than 0.05, no step is counted, and the hip mid-point moves less than 0.05 `LL`. (Requiring no step stops a very slow but moving turner, whose ratio barely changes near square, from being called stalled.) A stall is the stumble "stopped mid-turn".

### 6.4 Steps

In `src/lib/kathak/kathak-steps.ts`. Count steps without trusting the left and right labels, because MediaPipe can swap them when the back faces the camera: in each frame take whichever ankle is **higher** on screen. A step is counted when that ankle has been lifted (6.2.4: more than 0.06 `LL` above the other ankle) for at least 80 ms and has then come down again (within 0.03 `LL` of the other ankle). One lift is one step, as the document says. Count the steps from the turn start to arrival.

### 6.5 Settling after the stop

In `src/lib/kathak/kathak-settle.ts`. Timed from the closing stroke of the tabla.

- **The closing step.** The player is asked to bring the feet together, which needs one small step. In the first 2000 ms after the stroke, one step is allowed and is not an extra step. Any further step, and any step after those 2000 ms, is an extra step.
- **Settled.** Track the sideways position of the shoulder mid-point and of the hip mid-point. The body is settled from the first moment after which, for a continuous 400 ms, all of these hold: both mid-points move sideways slower than 0.15 `LL` per second (measured over the last 150 ms) and stay within 0.04 `LL` of where they were at that moment; no ankle is lifted; and the body is **in the finishing pose**, with the feet together (the sideways gap between the ankles at most 0.20 `LL`). So a player who stands still with the feet apart and then closes them is settled only once the feet are together. The **settling time** is that moment minus the stroke, in seconds with one decimal.
- **Back-dating.** A settle moment is only known 400 ms after it happens. Every decision below uses the back-dated moment, and is made 400 ms after its deadline.
- **The hands.** The player also joins the hands at the chest. In this level the back is to the camera and the wrists cannot be seen, so the hands are not checked. (Levels 2 and 3 record whether the hands were joined, but it never changes the finish or the score: each level changes one thing only, the turn.)
- **The hold.** Once settled, the player holds the pose for 3 seconds. A **wobble** during the hold is either mid-point moving more than 0.06 `LL` from where it settled. A wobble is not a stumble, but it means the finish is not steady.

### 6.6 Stumbles

In `src/lib/kathak/kathak-stumbles.ts`. These are the four from the document. Each type counts at most once per turn. `stumbles` is the number of turns with at least one stumble. Stumbles are never thrown away, even on a turn that is later voided (8.4): as the document's shared rule says, a loss of balance is logged by type and time and never averaged away. Every stumble goes into a log with its type, its time on the round clock in seconds with one decimal, the turn number, and **how far into the turn it happened**: the quarters gained so far (0 to 2 in this level), or `after the stop`, or `return`.

| Stumble | Raw key | Rule |
|---|---|---|
| Extra steps after stopping | `stumbleExtraSteps` | After the closing-step allowance and until the hold ends, any step (by the rule of 6.4) |
| Stepped sideways | `stumbleSideStep` | From the turn start until the hold ends, the ankle mid-point more than 0.35 `LL` sideways from where it was at the turn start |
| Stopped mid-turn | `stumbleStoppedMidTurn` | The stall rule of 6.3, or the turn time-out of 8.4 |
| Touched the support | `stumbleSupport` | From the turn start until the hold ends: a wrist that is visible (0.5 or more), more than 1.2 `SW0` sideways from the shoulder mid-point, at least half of `TR` below the shoulder line, and nearly still (moving slower than 0.3 `LL` per second), for 500 ms: a hand resting on something low and to the side, like a chair back. The same rule during the return half turn counts in `returnSupportTouches` instead, and is logged with the quarter `return` |

Every threshold in sections 6 to 8 is a named, exported constant with a one-line reason. They are starting values, to be tuned on a phone.

---

## 7 · Calibration

Build one shared gate in `src/lib/kathak/kathak-calibration.ts`, exporting a factory that creates the calibration engine. The level's own `calibration.ts` only re-exports it. Use the callback shape of `src/games/living-root-bridge/calibration.ts` (completion, checklist update, progress update, timer update, message update, time-out, start and stop of the detection loop), plus one more callback that fires the moment the gate locks, and one more method to receive the visible frame. The factory takes one option, the line drawn under the 3, 2, 1, which defaults to `Listen for the tabla.`

The gate locks when all checks pass together for 1000 ms. Use the `HoldTracker` from `src/lib/game/calibration-hold.ts` with a confirm time of 1000 ms and a grace of 250 ms, so one noisy frame does not reset the hold. Time-out after 40 seconds, then call the time-out callback (the overlay then offers Retry, as in the other layers).

| Check (checklist label) | Rule | Line shown while it fails |
|---|---|---|
| Whole body in view | Nose, shoulders, hips, knees and ankles at visibility 0.5 or more; the nose and both ankles inside the visible frame, with a margin of 2% of its height | No body: "Step in front of the camera. Stand three metres back." Feet missing: "Step back until your feet are in view." |
| Distance OK | The body span (ankle mid-point height minus nose height) at least 0.30 of the frame height | "Come a little closer." |
| Room to turn | From the hip mid-point, 0.75 `LL` fits on each side inside the visible frame, with a margin of 3% of the visible frame's width; and both ankles are no lower than 86% of the way down the visible frame, so the feet stay clear of the lamp strip | When the visible frame is narrower than 1.5 `LL` in total, or the feet are too low: "Step back a little." Otherwise: "Step to the middle." |
| Facing the camera | The face is seen (6.3), and the nose lies between the two shoulders | "Face the camera." |
| Arms relaxed | Both wrists below the hip line's height minus a quarter of `TR`, and each within 0.6 `SW0` sideways of its own hip | "Let your arms hang relaxed." |

Report the first failing line, in table order. When everything passes, the line is "Hold still…". Speak the line through `createGuidanceVoice` from `src/lib/game/calibration-voice.ts`. Draw the live body light (9.4) while calibrating.

When the gate locks: a short beep, the lock callback, then a 3, 2, 1 drawn large on the canvas for 3 seconds (a soft tabla tick each second, a deeper stroke at the end), counter-mirrored so it reads correctly, the way `drawCountdown` in `src/games/flamingo-watch-rann/ui.ts` does. Under the number, draw the option's line. Then call completion with the calibration result.

The **calibration result** handed to the engine holds: `LL`, `SW0`, `HW0`, `TR`, the ankle floor line, the screen direction of the player's left side, the ankle mid-point position (the **centre of the floor circle**), and a timestamp.

---

## 8 · The round

The round's logic is a pure, level-agnostic state machine in `src/lib/kathak/kathak-round.ts`. It takes a **turn plan**: the list of six turns (each with its starting direction, its size in quarters, whether it finishes facing or with the back to the camera, whether a return half turn follows, and whether it reverses direction halfway). Level 1's plan is six half turns, each followed by a return half turn. Levels 2 and 3 will pass their own plans without changing this file's logic.

### 8.1 One turn, stage by stage

1. **Ready.** The engine waits until the player stands facing the camera (wide, face seen), inside the circle (ankle mid-point within 0.35 `LL` of the circle's centre), in frame, with tracking sure, for 600 ms. While not ready, one message tells them what to fix: "Face the camera.", "Step back to the middle of your circle.", "Come a little closer." or the tracking-lost message.
2. **The call.** The voice says the direction: "Turn to your left." or "Turn to your right." The scenery's tabla plays a short count: three light strokes one beat apart, then one strong stroke, which is "go". The caption card shows an arrow and the word `Left` or `Right` while the call is up.
3. **Turning.** The slow tabla rhythm plays (9.6) while the player turns. The turn tracker runs; the step counter and the stumble detector run.
4. **The stop.** On arrival (6.3), the tabla plays its single strong closing stroke and falls silent. The voice says "Feet together. Hands joined. Hold." calmly (keep it this short: the stroke is the real cue, the voice only reminds).
5. **The hold.** The settle tracker runs (6.5). A soft ring of light fills round the player's feet on the floor circle over the 3 seconds of the hold (9.4).
6. **The finish.** Decided when the hold ends (section 8.6). On a steady finish the next lamp lights, the bells ring clean, the classmates give a small nod or murmur. Otherwise the bells jangle and no lamp lights. If a story beat belongs here (the first lamp), it plays now, before the next call.
7. **The return (this level only).** The voice says "Now turn back to the front." and the tabla gives one short count again. The player turns on round, in the same direction. The return is watched for support touches and is done when the player arrives facing the camera. It is not timed for the report and lights no lamp.
8. **Rest.** A 10-second rest (section 8.3), then the next turn. No rest after the sixth turn.

### 8.2 The voice during the round

- Before the first call of the level, after the "lesson begins" beat: "Six turns today. Three start to the left, three to the right. Listen for the tabla."
- The call: "Turn to your left." or "Turn to your right."
- At the stop: "Feet together. Hands joined. Hold."
- On a steady finish: "Still." On a finish that was not steady: "Breathe, and try for stillness on the next one."
- On the return call: "Now turn back to the front."
- At the start of every rest: "Rest." In the first rest only, add: "If you feel dizzy, raise one hand above your head and we will pause."
- Ten seconds is enough time to rest: say the next direction once, two seconds before the next call: "Next, to your right."

### 8.3 The rest between turns

The rest is 10 seconds on the round clock. The message slot shows one quiet message with a progress bar (the `progress` field of a game message, which the slot already paints): the text "Rest" and the detail line "Next: turn to your right" (or left). Update its progress at most ten times a second. Nothing is counted during a rest. The player may stand still or rest a hand on the chair; a support touch in a rest is not counted.

### 8.4 Rules that stop the round hanging

- No turn start within 8 seconds of the "go" stroke: the call is repeated once. No turn start within 15 seconds: file the turn as "not started", go to the rest, and move on.
- A turn that has not arrived 30 seconds after its start: the tabla plays its closing stroke anyway, the voice says "Stop where you are, and rest.", the turn is filed as "not finished" with the stumble "stopped mid-turn" (if it was not already counted), and the round goes to the rest. The same 30-second limit applies to the return half turn, without the stumble.
- **A turn interrupted.** If there are no landmarks at all for more than 1.5 seconds in a row during a turn, its hold or the return, or the shell pauses the activity then, that turn is **void**: its turn time, steps, settling and finish are thrown away (stumbles already logged stay logged), the voice says "Let's take that one again.", and after a rest the same turn is offered again. A turn slot may be offered at most three times; after that it is filed as "void" and the round moves on. During a gap shorter than 1.5 seconds the tabla keeps playing (stopping it would tell the player to stop) and nothing new is counted.
- **If the player looks unsafe**, the round pauses itself, as the document's shared rule asks: two different stumbles in one turn; a stumble followed within 3 seconds by a gap in tracking of more than 1.5 seconds; or stumbles on three turns in a row. This is a **safety pause**: the same screen and the same way back as the dizziness pause (8.5), with the voice "Let's pause for a moment. Hold the chair and breathe." Count them in `safetyPauses`. A second safety pause in the level ends the round kindly, as a second dizziness report does.
- The round ends after the sixth turn, or at 480 seconds on the round clock (not counting dizziness and safety pauses), filing what was done.

### 8.5 Dizziness pause (safety, from the source document)

The player is three metres from the phone and may have their back to it, so the pause is reported with the body.

- **To report dizziness,** the player raises one hand high. It counts when a wrist that is clearly visible (0.6 or more) is higher than the shoulder line by at least half of `TR`: for 1 second during a rest or while ready, or for 1.5 seconds at any other time. Raising the hand needs no face to be seen, so it works with the back to the camera.
- **The dizzy state is not the engine's pause.** The engine keeps reading frames in this state (it must, to see the hand again), and the round clock keeps running; the time spent in it is tallied separately and left out of `elapsedSec` and the cap. The shell's pause stays a separate thing.
- On a report: the tabla stops at once, nothing is counted, and the current turn, if any, is void. The screen dims and the caption card shows `Let's pause.` with the line `Hold the chair and breathe. Sit down if you need to. When you are ready, lower your hand, then raise it again.` The voice says the same, slowly.
- **To go on,** the hand must first come down (both wrists below the shoulder line for 1 second), and then be raised again for 1 second. That resume gesture is not a new report. The round goes on with a rest, then the turn that was interrupted.
- **A second report** (a new raise after the round has gone on) ends the round kindly: the voice says "We will stop here for today. Well done.", and the round ends, filing what was done.
- If the player does not resume within 2 minutes, the round ends the same kind way.
- Count the reports in `dizzinessPauses`. The shell's own pause button also works at any time, as for every activity.

### 8.6 A steady finish

A turn ends in a **steady finish**, and lights a lamp, when all of these hold:
- the turn arrived (it was not stopped by the time-out);
- there was no stumble from the turn start to the end of the hold;
- the body settled (still, with the feet together) within 3.0 seconds of the closing stroke;
- and it stayed settled, with no wobble, for the 3-second hold.

Otherwise the finish is one of: **settled late** (it settled between 3.0 and 4.5 seconds; the hold still runs), **not steady** (it never settled within 4.5 seconds, or it wobbled during the hold), **not finished**, **not started**, or **void**.

The 3.0-second limit gives time for the closing step and the hands after the stroke. Decisions use the back-dated settle moment (6.5): "steady in time" is decided 3.4 seconds after the stroke, and if the body has still not settled 4.9 seconds after the stroke, the hold is skipped and the turn ends "not steady".

### 8.7 The flower shower

Six steady finishes in a row means every turn of the level was steady. When that happens, the flower shower falls at the "lesson ends" beat.

---

## 9 · The screen: a Kathak classroom in Lucknow, on a winter morning

This is what the player remembers. It must be stunning: a real place, warm light, a real teacher and real lamps, with the player's own body at the centre of it. Never a vector diagram over a camera feed.

**The idea.** The player's own room becomes a Lucknow Kathak classroom. Morning light falls through a carved stone lattice. Their teacher sits by the tabla. Classmates watch from the floor. A painted circle lies on the floor where they turn, practice bells shine at their ankles, and six brass lamps wait to be lit.

### 9.1 Two layers of art

| Layer | Technology | Holds |
|---|---|---|
| **Scenery** | A React component drawing inline SVG, `src/components/games/shared/kathak-stage.tsx`. Not mirrored. Ignores pointer events. Sits above the video and below the canvas | The light, the architecture, the teacher and the tabla, the classmates, the lamp row, the caption card, the flower shower |
| **Floor and body** | The canvas, drawn by pure functions in `src/lib/kathak/kathak-fx.ts` | The floor circle, the ankle bells, the body light, the hold ring, the turn trail, the 3, 2, 1 |

The order of elements inside the layer, from back to front: video, `KathakStage`, canvas, `CalibrationOverlay`, `ActivityHud`, `GameMessageSlot`, the camera-error screen.

### 9.2 Palette (in `src/lib/kathak/kathak-palette.ts`; story art only, the HUD keeps its own styles)

Lamp gold `#F2C14E` · brass `#B8892E` · deep maroon `#6E1F2A` · vermilion `#D8432E` · ivory `#F6EBDD` · sandstone `#D9B48F` · peacock teal `#1F7A7A` · night indigo `#1B1E3A` · marigold `#F39C2A` · rose `#E07A8F`. A soft coral `#FF8A6B` only at the instant of a stumble.

### 9.3 The scenery (`KathakStage`)

Its properties: the scene (`classroom`, `rehearsal` or `stage`), the number of lamps lit out of six, the current caption (or none), a counter that changes for a small reaction (a nod, a murmur), a counter that changes for applause, a counter that starts the flower shower, whether the tabla is playing (so its drums can pulse), and whether the round is paused for dizziness (which dims the scene). Build the component for all three scenes, but draw only `classroom` now; the other two fall back to it until Levels 2 and 3 add them.

The scenery lives only where the body and the floor circle are not: the band under the top HUD row, the screen edges, the bottom corners and the bottom strip below y 742. The calibration's room check (section 7) keeps the player's feet above that strip, so the feet, the floor circle and the bells are never under the lamps or the figures. Positions are given on the 375 by 812 reference screen and stay clear of every HUD region Kathak uses in `src/lib/game/hud-regions.ts` (the pause button at 12, 12, 72 by 72; the clock and phase at 92, 12, 155 by 60; the exit button at 327, 12, 36 by 36; the message slot at 12, 200, 351 by 176; the chips from y 384 down).

| Piece | Place and anchor | Look |
|---|---|---|
| Morning light | the full screen | Soft ivory-gold light from the top left, as if through a lattice window: three or four faint diagonal shafts with the lattice's star pattern softly projected in them, fading out before the middle of the screen. A gentle warm vignette at the edges. Never more than 8% opacity over the middle of the screen, so it never hides the body. |
| The lattice arch | the band from y 92 to 192, left part, anchored top and left | The top of a carved sandstone arch in the Lucknow style (a cusped, many-lobed arch), with a jaali (pierced stone lattice) inside it, drawn in sandstone with ivory highlights, cut off by the left screen edge. 85% opacity. |
| The marigold toran | across the top band, from x 0 to 375, at y 92 to 120 | A garland string of marigold flowers and mango leaves sagging gently across the top of the room, swaying very slowly (8-second cycle, 1.5 degrees). |
| The caption card | centred, the region from y 210 to 330, shown only during story beats, calls and the dizziness pause | A cream paper card with a thin brass border and a small lotus mark at the top: an eyebrow in small spaced capitals in maroon, the line in a refined serif in deep maroon, and an optional small line under it. It fades and rises in over 300 ms and fades out over 300 ms. No other message is on screen while it shows. |
| The teacher and the tabla | the bottom-right corner, from x 283 to 375, y 690 to 812, anchored bottom and right | The teacher seated cross-legged behind a pair of tabla drums (the small wooden right drum and the larger brass left drum), seen from three-quarter behind: a simple, graceful silhouette in deep maroon, a shawl over one shoulder, a thin lamp-gold rim light. No face detail. While the tabla is playing, the drum heads pulse softly with a faint ring of light on each stroke and the teacher's hands move. On a reaction, the teacher nods once. |
| The classmates | the bottom-left corner, from x 0 to 92, y 700 to 812, anchored bottom and left | Three students sitting on the floor in practice clothes with dupattas over their shoulders, seen from behind, flat silhouettes in night indigo with a sandstone rim light. No faces. Idle: the slightest breathing sway. On applause they clap (hands meet, small chalk-gold sparks), for 900 ms. |
| The lamp row | the bottom strip, centred, from x 96 to 279, y 748 to 800, anchored bottom (clear of the two corners) | A low carved wooden plank with six brass diyas evenly spaced. Unlit lamps are dark brass with a faint wick. A lit lamp has a teardrop flame with a white-gold core and an orange edge, a soft halo, a faint reflection on the brass, and a gentle, unsynchronised flicker. The newest lamp lights with a 400 ms bloom. |
| The floor line of the room | the bottom edge, y 800 to 812 | A thin strip of dark polished wood. |

Nothing else. The middle of the screen and the floor around the feet belong to the player.

Behaviour:
- During the dizziness pause, the whole scene dims to 50% and the lamps keep flickering, calmly.
- Put every animation's keyframes in a style block inside the component, with every name starting `kathak-`. Under reduced motion, stop the sway and the flicker (the flames hold still and stay lit), shorten the claps and the flower shower to a 300 ms fade, and keep every state change visible.

### 9.4 Floor and body (`kathak-fx.ts`, on the canvas)

Pure drawing functions that take the canvas context, the frame size, the round clock and plain state. The engine decides; the art only draws what it is told. All sizes are shares of `LL` in pixels, so the art scales with the body.

- **The floor circle (alpana).** A painted circle on the floor at the circle's centre, drawn as a flat ellipse in perspective: 1.2 `LL` wide (about the 1 metre the document asks for) and 0.24 `LL` deep. An outer ring in ivory, an inner ring of eight small lotus petals in marigold and vermilion, and a fine dotted ring between them, in the style of a hand-painted alpana. It looks painted with rice paste: slightly soft edges, a little uneven opacity from a fixed seed so it does not shimmer. It sits under the feet.
- **The tolerance.** The stepped-sideways limit (0.35 `LL` from where the turn began) is not drawn as a line. Instead, when the ankle mid-point passes 0.25 `LL` from the turn start, the nearest petals of the alpana glow faintly, as a gentle warning.
- **The ankle bells.** Round each ankle, a band of small golden bells drawn as an ellipse in perspective round the ankle point: in this level one row of eight small bells on a thin red cord. Each bell is a tiny gold circle with a highlight and a dark slit. When that ankle lifts (a step), its bells sparkle briefly. On a steady finish, both bands flash bright gold once with a ring of tiny sparks. On a jangle, the bells jitter by a pixel or two for 400 ms. The bells follow the ankle points; because the labels can swap, simply draw a band at each ankle point.
- **The body as light.** The skeleton drawn as soft ivory light lines (width 0.02 `LL`, opacity 0.5, a soft glow of 8 px) with small joint dots, so the player always sees themselves clearly, even with the back to the camera.
- **The turn trail.** While turning, a translucent golden swirl circles the hips like the flare of a dancer's angarkha: a thin elliptical ribbon round the hip mid-point that is drawn **following the turn's progress** (one quarter of the ribbon per quarter turn), never brighter or faster for a faster turn.
- **The hold ring.** During the 3-second hold, a ring of soft gold light rises round the outer edge of the alpana and fills clockwise; it completes at the end of the hold. On a steady finish it flashes once and fades; on a wobble it breaks and fades.
- **Stumble.** A short coral tint at the feet for 330 ms and one alpana petal smudges (it stays smudged for the rest of the level).
- **While paused for dizziness:** a 35% dark wash over the canvas.
- **Mirrored text.** The canvas is flipped by CSS. Anything with a reading direction (the 3, 2, 1 and its line) must be flipped back when drawn, by translating to the point, flipping the horizontal scale, drawing at the origin, and restoring. Use the font "Space Grotesk", as the other `ui.ts` files do.
- No allocation inside the per-frame drawing. At most 80 particles. No image, font or audio file.
- Use only canvas calls that `src/lib/testing/fake-canvas.ts` provides, or the engine tests will throw. If you need one more (for example `ellipse` or `quadraticCurveTo`), add it to that fake as a do-nothing method; that small addition is allowed.

### 9.5 The flower shower

When six steady finishes come in a row: marigold petals (orange, two-tone) and rose petals (pink) fall from the top of the screen for 3 seconds, each petal tumbling and drifting slightly, about 60 petals in all, small (6 to 12 px) and 85% opaque, with a gentle sway. It is the one moment allowed to pass over the body, because it is the celebration. Drawn in the scenery component, not on the canvas.

### 9.6 Sound: the tabla, the bells, the lamps (all synthesised in `kathak-audio.ts`)

The sound is half of this activity, because the player cannot always see the screen. It must sound like a real tabla in a real room, not like beeps.

- **Tabla strokes.** Build four strokes from oscillators and filtered noise:
  - **Na** (the sharp ringing stroke of the right drum): a short click of filtered noise at the attack, then a ringing tone of about 520 Hz with two quieter overtones above it, decaying over about 250 ms.
  - **Tin** (the muted right-drum stroke): the same but softer, damped within about 120 ms.
  - **Ge** (the deep left-drum stroke): a low sine of about 90 Hz whose pitch glides gently down to about 65 Hz over 400 ms, with a soft thump at the start, decaying over about 600 ms.
  - **Dha** (both drums together): Na and Ge at once. The **closing stroke** is a Dha played a little louder, with the left drum's ring held about a second, then silence.
- **The count.** Three light Na strokes, one beat apart, then one strong Dha: "go".
- **The rhythm while turning.** A gentle, slow cycle in the spirit of teentaal at about 72 beats a minute: Dha Dhin Dhin Dha, Dha Dhin Dhin Dha, Dha Tin Tin Na, Na Dhin Dhin Dha (where Dhin is Ge with Tin). Played softly, at an even tempo that **never speeds up**, scheduled ahead on the audio clock so it stays steady when the frame rate drops. It stops at once on the closing stroke, on a pause, on a dizziness report, and on a void turn.
- **The ankle bells.** A clean ring: twelve tiny bell tones between 3 and 6 kHz, each a few cents apart, all struck within 15 ms of each other, bright, decaying over 800 ms. A jangle: the same bells struck unevenly over 400 ms, slightly duller and quieter.
- **A lamp lighting.** A soft breath of filtered noise for the flame, then a small bronze temple bell (a few inharmonic partials, a long gentle decay).
- **Applause.** Classmates' soft claps: a few short noise bursts, unevenly spaced, quiet. (Levels 2 and 3 will add a fuller applause.)
- **A stumble.** A low, muffled wooden knock. Never harsh.
- **Calibration.** A soft tabla tick for each count, a deeper stroke at the end.
- **Speech.** Calm, unhurried speech through the module's own guarded queue, as `living-root-bridge/audio.ts` does. The module exports a speak function that reports whether the line was queued, and a function that cancels all speech. The level's `audio.ts` re-exports from it.

### 9.7 HUD and messages

- The shared `ActivityHud`, positioned from `hud-regions.ts` exactly as `src/components/games/living-root-bridge/game-layer.tsx` positions it. No remaining time and no score. The phase is the current turn: the label `Turn to your left` or `Turn to your right` (or `Rest`), with six dots, one lit per completed turn. The tally counts lamps: the value is the lamps lit, the total is six, the label is `lamps`. One chip, `Stumble`, in the "watch" tone, counting stumbles.
- Keep the HUD state type and the mapping from it in `src/lib/kathak/kathak-hud.ts`: the HUD state, a function that turns it into the HUD's properties, and a function that turns it into the list of candidate messages. The state carries: the stage (`calibrating`, `intro`, `ready`, `call`, `turning`, `hold`, `return`, `rest`, `dizzy`, `ending`), the current story beat's id (or none), the turn number, the direction, the lamps lit, the stumble count, the current caption, the message and its progress, and the reaction, applause and flower-shower counters.
- The message slot shows, in this order of priority: tracking lost (the shared `trackingLostMessage`), then a ready problem ("Face the camera.", "Step back to the middle of your circle.", or "Come a little closer." as a tracking-tier message you write yourself), then the rest message with its progress. While a caption card is up, the message slot is empty.
- Send a HUD update only when a value changes, never every frame (the rest message's progress at most ten times a second).
- **One voice.** Kathak's own speech queue speaks every line, including the ready problems and the tracking-lost line. So pass `speak` as false to `GameMessageSlot`, or the slot's own voice would talk over Kathak's.

### 9.8 Quality bar

Before you call the screen done, check each of these:
- The room reads as a Kathak classroom at first glance: the lattice light, the garland, the teacher at the tabla, the classmates, the lamps.
- The alpana circle reads as painted on the floor at the feet, not as a vector ring.
- The lamps are beautiful, and a newly lit one is obvious from three metres away.
- The bells are visible at the ankles and their two sounds (clean and jangle) are clearly different.
- Nothing in the scenery sits over the body, the floor circle or HUD text.
- The tabla sounds like a tabla, keeps an even tempo, and stops cleanly on the closing stroke.

---

## 10 · Raw data and the score

The raw data type lives in `src/games/kathak-chakkar-l1/types.ts`. A measure the run did not produce is an optional field that is left out, never written as zero.

| Field | Meaning |
|---|---|
| `gameId` | `kathak-chakkar-l1` |
| `level` | 1 |
| `turnSize` | the text `half` (this level's turn size, so the report can say at what size stumbles appear) |
| `elapsedSec` | seconds on the round clock, not counting dizziness and safety pauses, one decimal, never above 480 |
| `turnsPlanned` | 6 |
| `turnsStarted`, `turnsFinished` | turns that started; turns that arrived |
| `steadyFinishes` | 0 to 6 |
| `leftSteady`, `rightSteady` | steady finishes among the turns that started to each side |
| `settledLate`, `notSteady` | counts of those finishes |
| `leftTurnSec`, `rightTurnSec` (optional) | the median turn time of the finished turns to each side, one decimal |
| `leftSteps`, `rightSteps` (optional) | the median number of steps used, to each side, whole numbers |
| `leftSettleSec`, `rightSettleSec` (optional) | the median settling time of the finishes that settled, to each side, one decimal |
| `stumbles` | turns with at least one stumble |
| `stumbleExtraSteps`, `stumbleSideStep`, `stumbleStoppedMidTurn`, `stumbleSupport` | the number of turns in which each type happened |
| `firstStumbleAt` (optional) | where the first stumble of the level happened: the text `start` (no quarter gained yet), `quarter-1`, `quarter-2`, or `after-stop`; left out when there was no stumble |
| `returnSupportTouches` | support touches during the return half turns |
| `wrongWayTurns` | turns made in the opposite direction to the call |
| `voidTurns` | turns that were voided and not replaced |
| `dizzinessPauses` | 0, 1 or 2 |
| `safetyPauses` | 0, 1 or 2 |
| `cleanRun` | 1 when all six turns finished, there was no stumble anywhere (voided attempts included), no support touch on the way back, and no dizziness or safety pause; otherwise 0 |
| `pauseCount`, `pausedTotalMs` | from the round's `PausableClock` |
| `baseScore` | 20 for each steady finish, 8 for each turn that finished with no stumble but was settled late or not steady, 2 for each turn that finished with a stumble; at most 120 |
| `bonusScore` | 0 |
| `turnLog` | one entry per turn slot: its number, the called and the actual direction, the size in quarters, the turn start and turn time in seconds, the steps, the settling time if any, the finish kind, and the stumbles with their quarter |
| `stumbleLog` | every stumble with its type, its time, its turn and its quarter (support touches included) |

- `scoring.ts` holds a function that computes the score from the raw data and the age by passing `baseScore` and `bonusScore` to `computeTenWorldsScore`. Above the points constants, write a comment saying: provisional, uncalibrated, to be confirmed by the clinical owner against published 360-degree turn norms (Berg Balance Scale item 11) and turn-and-settle data.
- The layer hands the shell a result with a raw score of the steady finishes divided by six, as a whole percentage, a duration of the elapsed seconds rounded, and the raw data.
- The shell itself shows "No reading taken" when `baseScore` plus `bonusScore` is zero. Do not work around that.
- **The clean-run record.** Create `src/lib/kathak/kathak-lock.ts` with two functions: one that records a clean run for a game id and one that tells whether a clean run exists for a game id, using browser local storage under the key `kriya.cleanRun.v1.` followed by the game id, with every read and write guarded so a blocked or corrupt store simply means "no record". Also give it an empty, frozen table that maps a gated game id to the game whose clean run opens it, and a pure function that resolves a game to open or locked from that table, a record checker, the value of an `unlock` URL parameter and whether this is a production build (outside production, `unlock` equal to 1 opens it). Level 2 will add the first entry to the table. In this level's finish, when `cleanRun` is 1 and the layer is not in demo mode, record a clean run for `kathak-chakkar-l1`.

---

## 11 · Score card and report

Put all three levels' card and report logic in one pure module, `src/lib/kathak/kathak-report.ts`, with a branch for each level. Build Level 1 now and leave a clear place for Levels 2 and 3. It exports a takeaway builder and a builder of the "What we measured" rows, each taking the level and the raw data. Import the takeaway and row types as types only.

### 11.1 Score card (`src/lib/isotropy/five-score-card.ts`)

Add one entry to `ADAPTERS`, in the shape of the `flamingo-watch-rann` entry: the event noun `turns`, the score from the level's scoring function, and the takeaway from the report module.

The takeaway is a reading with:
- **Headline:** the steady finishes, as `5 of 6 steady finishes`.
- **Stat:** the settling time of the slower side: the value as `1.2 s`, the label `Settling time`, and a note. When both sides were measured and they are more than 0.5 seconds apart: `Slower after left turns` (or right). When both were measured and within 0.5 seconds: `Even both ways`. When only one side was measured: `One side measured`. The tone is "watch" when the sides are more than 0.5 seconds apart or the slower one is over 2.0 seconds, otherwise "good". When neither side settled, there is no stat.
- **Tip**, the first that applies: the most frequent stumble is extra steps: `Feet together, then stay planted.` · stepped sideways: `Keep your small steps inside the circle.` · stopped mid-turn: `Keep the small steps going until the tabla stops.` · touched the support: `Turn a little slower, with the chair close.` · any finish settled late or not steady: `Join your hands, then let the body go quiet.` · all six steady: `Level 2 is the full turn.` When two stumble types tie, the first in this list wins.

### 11.2 Detailed report (`src/lib/isotropy/five-report-model.ts`)

Add an entry to `FIVE_REPORT_ENTRIES` for `kathak-chakkar-l1`: the body regions `Hip & Glutes`, `Thigh`, `Lower Leg & Foot` and `Core & Abdomen`; not response-only; the "reads" sentence `How steadily you turn on the spot, and how quickly you become still after the turn, turning each way.`; and the sides note `Turns that started to your left and to your right are listed separately under What we measured.`

Add a case to the switch in `measuredRowsFor` that returns the report module's rows for level 1.

The rows, in this order. Every label is unique, because the report screen uses the label as the row's key.

| Label | Value |
|---|---|
| `Turn size` | `Half turn` |
| `Steady finishes` | `5 of 6` |
| `Turn time · to the left` | `3.8 s`, or `Not measured this run` |
| `Turn time · to the right` | the same |
| `Left and right` | When both turn times exist and differ by more than 1.0 second or by more than a quarter of the faster one: `Turning right took 1.2 s longer` (naming the slower side). Otherwise `Within 0.4 s of each other` with the real difference. When either is missing: `Not measured this run` |
| `Steps per turn · to the left` | `5 steps` |
| `Steps per turn · to the right` | the same |
| `Settling time · after left turns` | `0.9 s`, or `Not measured this run` |
| `Settling time · after right turns` | the same |
| `Extra steps after stopping` | the count |
| `Stepped sideways` | the count |
| `Stopped mid-turn` | the count |
| `Touched the support` | the count, followed by `, and 1 on the way back` (with the real number) when `returnSupportTouches` is above zero |
| `First stumble` | `None`, or the turn size and where it came: `Half turn, at the start` (`start`), `Half turn, a quarter of the way round` (`quarter-1`), `Half turn, at the end` (`quarter-2`), or `Half turn, after the stop` (`after-stop`) |
| `Paused for dizziness` | the count |
| `Safety pauses` | the count |

No degree sign anywhere. No milliseconds. Read every number with a helper that tells "absent" apart from zero, and never print zero for a value the run did not produce.

### 11.3 The registry's report view

`GAME_COMPONENTS` needs a report view for every game, although the isotropy shell renders `FiveReportScreen` itself. Create one shared component, `src/components/games/shared/kathak-report-view.tsx`: given a game id and the registry's report view properties, it looks up the config, calls `scoreCardInputsFor` and `measuredRowsFor`, and renders `FiveReportScreen` with all visible configs, no next activity, a do-nothing next handler, retake mapped to play again, and home going to the root page. The level's `report-view.tsx` is a few lines that pass the game id `kathak-chakkar-l1`.

---

## 12 · Copy to use exactly

**The config** (`src/config/games/kathak-chakkar-l1.config.ts`, exporting a constant named `kathakChakkarL1Config`, in the shape of `flamingo-watch-rann.config.ts` without `swipeSlides`):

- id `kathak-chakkar-l1`; name `Kathak Chakkar · Level 1`; category `balance`; difficulty 1; `durationSeconds` 210; not Kriya 360; visible; a new game; `usesIsotropySetup` true; `sortOrder` 211.
- description: `Turn on the spot, half way round, and stand perfectly still when the tabla stops. Three turns start to the left and three to the right.`
- the poster: hero image the placeholder, fit `cover`; hook: `I have joined a Kathak class in Lucknow. My teacher says anyone can spin; a dancer is known by the stillness after. Today, in the classroom, I learn the half turn. If you have active vertigo, perform this only when your clinician has cleared you.`; button label `Begin the First Lesson`.
- the briefing: run label `ONE RUN · ABOUT 3½ MINUTES`; scene image the placeholder; scene caption `A Kathak classroom in Lucknow, morning light through a carved stone lattice.`; the two "do" tiles `TURN ON THE SPOT` and `STAND STILL AFTER`; movement sentence `Turn on the spot in small steps when the tabla calls, then bring your feet together and hold still. The camera reads the turn; you never touch the phone.`; outcome line `You get a Balance score and a Muscle Age for this run.`; button label `Continue`.
- the level card: card image the placeholder; story line `Six half turns, three starting each way, each ending in stillness.`; tags `ABOUT 3½ MINUTES`, `HALF TURNS`, `LEFT AND RIGHT`.
- basic info: tagline the poster hook's first three sentences; outcome `Balance score + Muscle Age`; hero image the placeholder; highlights `Standing, whole body in frame`, `A clear circle of floor about 1 metre wide`, `A chair back within reach`; duration label `About 3½ minutes`; posture `standing`.
- detailed instructions: title `Kathak Chakkar · Level 1 — First Lesson`; subtitle `Turn half way round on the spot, then stand perfectly still when the tabla stops.`; quick steps: `Place your phone upright about 3 metres in front of you and clear a circle of floor about 1 metre wide.` · `Keep a chair back within reach.` · `Stand facing the camera with your arms relaxed while it measures you.` · `When the tabla calls, turn on the spot in small steps, in the direction called, until your back faces the phone.` · `When the tabla stops, bring your feet together, join your hands at your chest and hold still for 3 seconds.` · `On the next call, turn on round to the front. Rest, then the next turn.`; safety notice `Turn slowly; speed never scores. If you feel dizzy, raise a hand above your head and the activity pauses. If you have active vertigo, perform this only when your clinician has cleared you.`
- instructions: the same six quick steps, each with the placeholder as its image.
- calibration: required landmarks both shoulders, hips, knees, ankles and wrists; confidence threshold 0.4; instruction `Stand facing the camera with your arms relaxed.`; distance band required; standing straight required; arms relaxed required.
- scoring: copy the `scoring` block of `flamingo-watch-rann.config.ts` unchanged.

Of all that text, this flow shows the player only the name, the poster, the two "do" tiles (on the launcher card) and the instruction deck below. The other fields complete the config's shape and are what the older shell would show. Fill them exactly as given and build no screen for them.

**Intro media** (the `INTRO_MEDIA` entry for `kathak-chakkar-l1`): poster `/games/kathak-chakkar/placeholder-black.svg`; alt text `A plain dark screen. The Kathak Chakkar film is not ready yet.`; no video.

**Palette** (the `GAME_PALETTES` entry for `kathak-chakkar-l1` in `src/config/games/palette.ts`): accent `#E46A55`, accent hover `#CC5A47`, accent soft `rgba(228, 106, 85, 0.12)`, accent border `rgba(228, 106, 85, 0.3)`, accent glow `rgba(228, 106, 85, 0.35)`, secondary `#F2C14E`, CTA tint `#F7D2C8`.

**The instruction deck** (a teaching-deck constant and a `DECKS` entry in `src/config/isotropy/instruction-deck.ts`). That file's rule is that a deck contains no digit except the round length, so distances and times are written in words.

| Id | Eyebrow | Headline | Detail | Motion |
|---|---|---|---|---|
| `turn` | `How it works` | `Turn when the tabla calls` | `Small steps on the spot, the way the voice calls. Listen: you will not always see the screen.` | `head` |
| `still` | `When it stops` | `Feet together, hands joined` | `The moment the tabla falls silent, join your hands at your chest and hold still.` | `hold` |
| `setup` | `Where you stand` | `Three metres back` | `Clear a circle of floor about one metre wide, chair within reach. Dizzy? Raise a hand to pause.` | `approach` |
| `half` | `This lesson` | `Half turn, then back` | `Turn until your back faces the phone and hold. On the next call, turn on round to the front.` | `clock` |

Length headline `About 210 seconds` (it must contain the config's `durationSeconds`, or `buildActivityDeck` throws in development). Length detail `Six turns, three starting each way, with a rest between. Never a race.` "Reads" sentence `How steadily you turn, and how quickly you become still after.`

---

## 13 · Build steps

Do them in order. Each ends with a check.

**The existing files you edit (these eight, nothing else):**

| File | Edit |
|---|---|
| `src/config/games/index.ts` | import the config and add it to `ALL_GAME_CONFIGS` at the end of the list |
| `src/config/isotropy/intro-media.ts` | the `INTRO_MEDIA` entry |
| `src/config/isotropy/instruction-deck.ts` | the deck constant and the `DECKS` entry |
| `src/config/games/palette.ts` | the palette entry |
| `src/components/games/registry.ts` | the `GAME_COMPONENTS` entry, in the shape of the `flamingo-watch-rann` entry |
| `src/lib/isotropy/five-score-card.ts` | the imports it needs and the `ADAPTERS` entry |
| `src/lib/isotropy/five-report-model.ts` | one import, the `FIVE_REPORT_ENTRIES` entry and the `measuredRowsFor` case |
| `src/app/page.tsx` | add `kathak-chakkar-l1` at the end of `DEMO_VISIBLE_GAMES` |

The test fake `src/lib/testing/fake-canvas.ts` may also gain do-nothing canvas methods, as 9.4 says.

### Step 0 · Set up

- If `node_modules` is missing, run `npm install`.
- Search `src/` for `kathak`. It must find nothing (otherwise: blocker).
- Run the type check once (`npx tsc --noEmit`) and the test suite once (`npx vitest run`). Write the number of type errors and the names of any failing tests in a scratch note. That is the baseline: at the end the same tests may still fail and no others, and there may be no new type error.

### Step 1 · Config, placeholder and pre-game wiring

Read: `src/config/games/flamingo-watch-rann.config.ts`, `src/config/games/types.ts`. Search for `flamingo-watch-rann` in `src/config/games/index.ts`, `src/config/isotropy/intro-media.ts`, `src/config/isotropy/instruction-deck.ts` and `src/config/games/palette.ts` to see each entry's shape.

Create the placeholder SVG (section 4) and the config (section 12). Make the first four edits of the table.

Check: the type check.

### Step 2 · The pure Kathak measurement modules

Read: `src/lib/game/smoothing.ts`, `src/lib/testing/pose-landmarks.ts`.

Create, all pure and free of the DOM:

| File | Holds |
|---|---|
| `src/lib/kathak/kathak-geometry.ts` | the visible frame, the unit conversion, `LL`, `SW0`, `HW0`, `TR`, the mid-points, the floor line and the lifted test, smoothing, the unsure test, the body-span and room-to-turn tests |
| `src/lib/kathak/kathak-turn.ts` | the turn tracker of 6.3 |
| `src/lib/kathak/kathak-steps.ts` | the step counter of 6.4 |
| `src/lib/kathak/kathak-settle.ts` | the settle tracker of 6.5 |
| `src/lib/kathak/kathak-stumbles.ts` | the stumble detector of 6.6 and its constants |
| `src/lib/kathak/kathak-palette.ts` | the colours of 9.2 as named constants |
| `src/lib/kathak/kathak-lock.ts` | the clean-run record and the lock resolver of section 10 |
| `src/lib/kathak/kathak-test-body.ts` | the synthetic body (described below). The scripted performer is added to this file in Step 4, once the HUD stages and the turn plans exist |

**The synthetic body.** A front-view body for the tests and for the preview page. A function that takes a pose and returns all 33 landmarks. The pose options: the hip mid-point position, the floor height, the leg length, the **body's rotation angle** (0 facing the camera, half a turn with the back to it, a full turn facing again; positive turns to the player's left), each ankle's lift and sideways offset, the arms (relaxed at the sides, joined at the chest, out to the side as if reaching for a chair, or one raised above the head), a sideways sway of the trunk, and per-landmark visibility overrides. Rotation is drawn as a front camera would see it: each shoulder and hip sits at the mid-point plus or minus half its width times the cosine of the angle, so the width shrinks to nothing side-on and comes back; the nose sits ahead of the head, offset sideways by a third of the shoulder width times the sine of the angle, towards the turning side; the nose and eyes are well visible while the body faces the camera and drop to low visibility once the back turns towards it; the wrists lose visibility when they are behind the body. **The scripted performer (built in Step 4, not now).** A scripted performer for the preview page and the engine tests. It does not run on a fixed timeline, because the engine waits for the player; instead it reacts to the engine. Given the level, the current HUD stage, the turn number, the direction and the milliseconds since that stage began, it returns the body's frame: before the round and while ready, stand facing with arms relaxed; 1.5 seconds after a call's "go", turn in the called direction at an even pace, about 2 seconds per quarter, with a step every eighth of a turn; after the stop, take the closing step and join the hands within 1 second and stand still; during a return, turn on round the same way; during a rest, stand still. On the fourth turn it takes one extra step 1.5 seconds after the stop, so a jangle and a missing lamp can be seen. The same performer drives the engine tests, so give it options that change one thing on a chosen turn: an extra step after the stop, a sideways step, a stall side-on, an arm out to the side (during the turn or during the return), a late settle, a sway that never settles, turning the wrong way, a gap in tracking, no movement after the call, and a hand raised during a rest.

Check: the type check, and the pure tests of 14.1 for these modules (geometry, turn, steps, settle, stumbles, lock); the calibration tests come in Step 3.

### Step 3 · Calibration, sound, art and scenery

Read: `src/games/living-root-bridge/calibration.ts` (the callback shape), `src/games/living-root-bridge/audio.ts` (the sound pattern), `src/lib/game/calibration-hold.ts`, `src/lib/game/calibration-voice.ts`. Search `src/games/flamingo-watch-rann/ui.ts` for `drawCountdown` and `drawSkeleton` and read those two functions. Search `src/games/flamingo-watch-rann/calibration.ts` for `countdown` to see how the 3, 2, 1 is run.

Create `src/lib/kathak/kathak-calibration.ts` (section 7), `kathak-audio.ts` (9.6), `kathak-fx.ts` (9.4), `kathak-hud.ts` (9.7) and `src/components/games/shared/kathak-stage.tsx` (9.3, 9.5).

Check: the type check, and the calibration tests of 14.1.

### Step 4 · The round and the engine

Read: lines 185 to 200 of `src/games/living-root-bridge/activity.ts` and from line 560 to its end (the callbacks, the engine object, the pause methods), and all of `src/games/flamingo-watch-rann/activity.ts` (a whole engine using the `PausableClock`, the `FramingProbe` and the pause contract).

Create `src/lib/kathak/kathak-round.ts` (section 8, with the turn plan). Then add the scripted performer to `src/lib/kathak/kathak-test-body.ts` (described in Step 2) and the reactive test driver.

Create `src/games/kathak-chakkar-l1/` with the repo's usual six files: `activity.ts`, `calibration.ts`, `audio.ts`, `scoring.ts`, `types.ts` and `ui.ts`. The calibration, audio and ui files are thin: they re-export the shared modules.

The engine in `activity.ts` keeps this repo's engine shape exactly: a factory that takes the callbacks (start and stop of the detection loop, the HUD update, the pose-lost signal and completion) and returns an engine with start-game (taking the calibration result), stop, get-raw-data, pause, resume, is-paused and framing, plus a method to receive the visible frame. Keep, unchanged in spirit: the `PausableClock`; the `FramingProbe`, sampled with real time as the first thing the frame handler does; the early return while paused; registering with the pause contract when the game starts and unregistering when it ends or stops; cancelling speech and stopping the tabla on pause. A shell pause during a turn makes that turn void (8.4).

Check: the type check, and the engine tests of 14.2.

### Step 5 · The layer and the registry

Read: `src/components/games/living-root-bridge/game-layer.tsx` (the copy source) and `src/components/games/shared/activity-hud.tsx`. Search `src/lib/game/game-message.ts` for its exports. Search `src/components/games/shared/game-message-slot.tsx` for its properties and read that block.

Create `src/components/games/kathak-chakkar-l1/game-layer.tsx` by copying `living-root-bridge/game-layer.tsx` and changing only:
- the imports, and the game name `Kathak Chakkar · Level 1`;
- the phases: initialising, loading, calibrating, counting down (from the lock callback), playing and done. The `CalibrationOverlay` shows only while calibrating; it is hidden from the countdown on. Its first message is `Stand facing the camera with your arms relaxed`;
- the canvas styling (6.1), a reference on the root element, and a resize listener that passes the visible frame to both engines;
- `KathakStage` between the video and the canvas, shown from the countdown on, with the scene `classroom`;
- the HUD of 9.7 and the `GameMessageSlot`, in place of the red "Get back in frame!" box;
- keeping the screen awake: call `acquireWakeLock` when the round starts and `releaseWakeLock` when it ends and on unmount (`src/lib/game/wake-lock.ts`);
- the finish: the result of section 10, and the clean-run record;
- one optional property, `demo`. When it is set, the layer asks for no camera and loads no pose model. It sizes the canvas 720 by 1280, shows a dark warm gradient in place of the video, marks its root with the data attribute `data-kathak-demo` set to `running` once its detection loop starts with `data-kathak-stage` set to the current HUD stage, and with `data-kathak-beat` set to the current story beat's id (or empty), and its detection loop hands the scripted performer's frame (Step 2) to the frame callback, feeding the performer the latest HUD state. Everything after that (calibration, countdown, round, finish) is the real code. In demo mode the layer writes no clean-run record.

Keep everything else: the camera request and its fallback, the pose-model loading, the adaptive frame skipping, the camera-error screen, and releasing the camera when the round finishes and on unmount.

Create `src/components/games/shared/kathak-report-view.tsx` and `src/components/games/kathak-chakkar-l1/report-view.tsx` (11.3). Then add the registry entry.

Check: the type check.

### Step 6 · Score card and report

Read: search for `flamingo-watch-rann` in `src/lib/isotropy/five-score-card.ts` and `src/lib/isotropy/five-report-model.ts`; read `src/lib/isotropy/score-card-takeaway.ts`.

Build section 11: the report module and the two edits.

Check: the type check, and the tests of 14.3.

### Step 7 · The launcher and the preview page

- `src/app/page.tsx`: add `kathak-chakkar-l1` at the end of `DEMO_VISIBLE_GAMES`.
- Create a development-only preview. `src/app/dev/kathak/page.tsx` renders a notice and nothing else in a production build, as `src/app/dev/instruction-scene/page.tsx` does. Otherwise it renders a small client-side wrapper, and that wrapper loads the preview component through `next/dynamic` with server rendering turned off, exactly as `src/app/dev/worlds/page.tsx` and `src/app/dev/worlds/harness-client.tsx` do. The preview component reads the `level` URL parameter (default 1) and renders that level's game layer in demo mode, with age 30 and gender female, inside a **phone-shaped box**: a centred element with the `iso` class, relatively positioned, hiding overflow, as wide as the smaller of the window and 430 px, and at least the full screen height. (Without that box a wide laptop window crops the portrait demo frame and calibration never sees the feet.) When the layer completes, show its raw data as formatted JSON. Not linked from anywhere.

Check: the type check, and the wiring tests of 14.4.

### Step 8 · Full check

Run section 15.

### Step 9 · A look, once (section 16)

### Step 10 · Hand-off (section 17)

---

## 14 · Tests

Write real tests and keep them small. Drive the **real** engine with the synthetic body and a hand-cranked clock. Because the engine waits for the player before each call, a fixed list of frames would drift out of step; so write one small driver in a test helper file, modelled on `runFrames` in `src/lib/testing/session-replay.ts` (read it: it installs the fake clock and the fake canvas, captures the frame callback and steps it). Your driver does the same, advances 33 ms per frame, and asks the scripted performer for each frame using the latest HUD state the engine reported. The first 40 lines of `src/games/bhangra-kickback/rest-latch.test.ts` show how a test replaces the audio module with a mock through `vi.mock`; mock `@/lib/kathak/kathak-audio` the same way. Use a canvas of 720 by 1280 so the two axes differ. The pure modules can be tested with short hand-made frame sequences.

The calibration engine is not an activity engine, so drive it directly, as the harness in `src/games/nagada-duel/calibration.test.ts` does (its harness function sits between lines 20 and 95): the fake clock from `src/lib/testing/fake-clock.ts`, the fake canvas context from `src/lib/testing/fake-canvas.ts`, and the frame callback captured from the start-detection-loop callback.

### 14.1 Pure modules (beside their sources in `src/lib/kathak/`)

- The visible frame: a 1280 by 720 frame in a 375 by 812 box shows about the middle 26% of the width and all of the height; a 720 by 1280 frame in the same box shows about 82% of the width.
- The turn tracker: a rotation from 0 to half a turn gives two quarters and an arrival with the face hidden; a full turn gives four quarters and an arrival with the face seen; a rotation to 60 degrees and back gives no quarter; the turn time equals the time the synthetic body takes to rotate from 18 degrees past square to 18 degrees short of square, within 0.2 second (for a half turn at 45 degrees a second, about 3.2 seconds); the direction is read from the nose for both sides, whichever way the player's left lies on screen; a body that holds side-on for 3 seconds gives "stopped mid-turn".
- The step counter: a lifted ankle for 120 ms then down counts one step; a lift of 0.04 `LL` counts none; swapping the ankle labels mid-turn does not add a step.
- The settle tracker: still from the stroke gives about 0.0; a sway for 0.8 second then still gives about 0.8; a sway past 3 seconds gives no settling; one closing step in the first second is allowed and a second step is an extra step.
- The stumble detector: each type, produced alone, fires once at its threshold and not just under it; each stumble records its quarter.
- The lock: no record means locked when a game is gated, a record means open, `unlock` equal to 1 opens it only outside production, and a store that throws means no record.
- Calibration: a good body locks after about 1 second and completes about 3 seconds later; arms out reports "Let your arms hang relaxed." and never locks; the back to the camera reports "Face the camera."; a narrow visible frame reports "Step back a little."

### 14.2 The engine (`src/games/kathak-chakkar-l1/activity.test.ts`)

1. Six calm, correct turns: `steadyFinishes` 6, `leftSteady` 3, `rightSteady` 3, `stumbles` 0, `cleanRun` 1, `baseScore` 120, both turn times about 3.2 seconds (the performer turns 45 degrees a second, and the turn time runs from 18 degrees past square to 18 degrees short of it), both step counts about the scripted number, both settling times under 1 second.
2. The turns alternate, starting to the left; every half turn is followed by a return half turn in the same direction.
3. An extra step one and a half seconds after the stop: `stumbleExtraSteps` 1, that turn is not a steady finish and earns no points.
4. A step of 0.45 `LL` sideways during the turn: `stumbleSideStep` 1.
5. A body that stops side-on for 3 seconds: `stumbleStoppedMidTurn` 1, and the stumble records one quarter.
6. A wrist out to the side during the return half turn: `returnSupportTouches` 1 and one `return` entry in the stumble log; that turn's finish and points do not change; `cleanRun` is 0.
7. A finish that settles at 3.8 seconds: settled late, no lamp, 8 points. A finish that settles at 2.5 seconds is still steady.
8. Turning the wrong way: the turn counts under the side actually turned, and `wrongWayTurns` is 1.
9. Tracking lost for 2 seconds in the middle of a turn: that turn is void and offered again, and the final counts are the same as a clean run.
10. A raised hand during a rest: the round pauses for dizziness and nothing is counted; keeping the hand up does not resume it; lowering it and raising it again resumes it, and that resume is not counted as a report; a later, second report ends the round early with `dizzinessPauses` 2 and `cleanRun` 0.
11. No movement after a call: the call repeats at 8 seconds and the turn is filed "not started" at 15 seconds.
12. The 480-second cap files what was done.
13. Every number in the raw data is finite; with no settled finish to one side, that side's settling key is absent.
14. A pause through the shell in the middle of a hold: that turn is void and repeated.
15. Two different stumbles in one turn: a safety pause, `safetyPauses` 1.
16. A turn voided by a tracking gap after a stumble keeps that stumble in `stumbleLog` and in its type total.
17. Feet closed only after standing still for a second: settled from the moment the feet are together, not before.

### 14.3 Card and report (`src/lib/kathak/kathak-report.test.ts`)

Four raw-data fixtures defined in the test file: six steady finishes; a run with a clear left-right gap in turn time and two stumbles; a run where no finish settled; a run with no turn started.

- The takeaway of 11.1 for each, including the tie rule.
- The rows of 11.2: sixteen rows, every label unique; the gap row names the slower side; a side with no settled finish reads `Not measured this run`; no row contains a degree sign or `ms`.
- The score card inputs (`scoreCardInputsFor`) give a score and a Muscle Age for the steady run, and no score and no Muscle Age for the run with no turn started. If importing `five-score-card.ts` in a test fails because of another activity's module, drop this one assertion, test the Kathak scoring function directly instead, and say so in the hand-off.

### 14.4 Wiring (`src/config/games/kathak-chakkar.test.ts`)

- The config for `kathak-chakkar-l1` exists, uses the isotropy flow and is among the visible configs.
- `buildActivityDeck` for it does not throw and returns six cards; no card text contains a digit except the length card.
- Its intro media has no video, and its poster file exists under `public/`.
- Read as text, `src/components/games/shared/instruction-scene/settings.ts` does not contain `kathak` (no 3D demonstration yet).
- Its palette accent is `#E46A55`.
- `PLAY_ORDER` contains no Kathak id.
- Read as text: `src/components/games/registry.ts` and `src/app/page.tsx` contain `kathak-chakkar-l1`; the layer file contains `ActivityHud`, `GameMessageSlot`, `CalibrationOverlay`, `KathakStage` and `object-cover`.

---

## 15 · Done means

Run these three commands directly: the type check (`npx tsc --noEmit`), the test suite (`npx vitest run`) and the build (`npm run build`).

- The type check: no new error compared with the step 0 baseline.
- The test suite: every new test passes, and the only failures are the ones in your step 0 baseline.
- The build, once. If it fails in a file you created or edited, fix it. If it fails only in files you did not touch, do not fix them; say so in the hand-off.

---

## 16 · A look, once (time-boxed)

This step is worth doing but must not turn into a project.

1. Start the dev server in the background on port 3111 (`npx next dev -p 3111`). If the port is already in use, a server is already running; use it.
2. Write `scripts/kathak-shoot.mjs`. Copy the browser launch block from `scripts/worlds/capture.mjs` (playwright-core, a 375 by 812 viewport; it uses the `CHROME_PATH` environment variable if set and otherwise a fixed Windows path to Playwright's Chromium; if neither exists, this step is skipped). Keep the list of shots in a table at the top of the script, one list per level, each shot naming a stage or a beat to wait for and a delay, so Levels 2 and 3 only add their lists. It takes a level argument, opens `http://localhost:3111/dev/kathak?level=` followed by the level, waits for the element whose `data-kathak-demo` attribute is `running` (the first compile can take a while), and then takes screenshots by waiting for the `data-kathak-stage` attribute to reach each stage, into `Claude outputs/kathak-check/level-1/`: 2 seconds into `calibrating`; 1 second into `intro` (the lesson-begins caption); 2 seconds into the first `turning`; 1.5 seconds into the first `hold` (the hold ring); 1 second into the first-lamp beat; 3 seconds into the first `return`; 2 seconds into the first `rest`; and 2 seconds into the fourth turn's `hold` (the extra step and the jangle). Give each wait a 120-second limit and skip a shot that times out.
3. Open the screenshots and judge them against the quality bar in 9.8. Fix what is clearly wrong: art under the HUD, the alpana not at the feet, mirrored text, lamps that are hard to see, a muddy or dull grade, a room that reads as a diagram. **At most two rounds of fixes.**
4. Stop the dev server if you started it.

If the dev server does not start, the browser is missing, or the script fails for any reason to do with the environment: do not debug the environment. Remove nothing, skip this step, and say so plainly in the hand-off. Never claim a look you did not take.

---

## 17 · Hand-off

End with a short message containing:

1. The files created and the files edited, one per line.
2. Anything the code made you do differently from this file, one line each.
3. The results of the three checks in section 15, and whether section 16 ran.
4. Every new player-facing string, for approval.
5. The provisional values that need a phone trial or clinical sign-off: the points, the wide, narrow and square ratios, the stall rule, the step lift, the settle rule and the 3-second steady limit, the safety-pause rules, the side-step distance, the support rule, the dizziness gesture, and the body regions and the "reads" sentence in the report.
6. The places to change when the landing film and the 3D demonstration arrive (section 4).
7. Two side effects to confirm: the last activity in play order (`kandi-bearers-kedarnath`, or the last Stapu level if those exist) now offers Kathak Chakkar · Level 1 as its next activity; and the launcher's heading counts one more activity.
8. A phone checklist: open `/app/games/kathak-chakkar-l1` on an Android phone and an iPhone; stand 3 metres back; check that the call and the tabla can be heard with your back to the phone, that the tabla stops when your back is square to the camera, that a lamp lights for a still finish and the bells jangle for a wobble, that the return half turn is called, that raising a hand pauses the activity, and that the score card and the report open. On a laptop, `/dev/kathak?level=1` plays a scripted round without a camera, in a phone-shaped box.
9. What was not done.
