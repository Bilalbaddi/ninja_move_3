# Stapu Champion · Level 1 · Lane Practice

Build prompt for Claude Code. Repo: `Kriya_ninja_move` (Next.js 14, client-only, vitest). Game id `stapu-champion-l1`.

**To run it:** keep this file in the repo at `Claude outputs/STAPU_CHAMPION_L1_LANE_PRACTICE.md`, open Claude Code at the repo root, and send:

```
Read "Claude outputs/STAPU_CHAMPION_L1_LANE_PRACTICE.md" and build it exactly as written, step by step.
```

This is one complete activity. Level 2 and Level 3 are separate activities with their own prompt files. Do not build them here.

---

## 0 · How to work on this (read first)

The design is finished. Your job is to build it, not to decide it.

1. **No planning phase.** Do not enter plan mode, do not write a design document, do not audit the repo. The audit is done and its results are the lists in this file.
2. **One step at a time, in the order of section 12.** For each step: read only the files that step names, write the code, run that step's check, move on. Keep a todo list with one item per step.
3. **Everything you need is here.** Every id, number, path, colour and sentence is in this file. When a detail is missing, copy what The Flamingo Watch of the Rann (`flamingo-watch-rann`) does and keep going. Do not weigh alternatives.
4. **When this file and the code disagree, the code wins.** Adapt in the smallest way, add one line to your hand-off notes, keep going. Do not stop to ask.
5. **Two strikes.** If the same check fails twice for the same reason, stop and tell me what failed and what you tried. Do not try a third approach.
6. **Search and read only under `src/`, `public/` and `scripts/`.** The folder `.claude/worktrees/` holds an old copy of this repo: never read it, never edit it, and ignore any search hit inside it. Ignore the legacy folders at the repo root (`fish_tap/`, `cat_stance/`, `peacock_stance/` and the like) and every other file in `Claude outputs/` and `docs/`.
7. **Do not open these files in full** (large, and you do not need to change them). Use Grep for the lines you need:
   `src/components/games/isotropy-flow/isotropy-flow-shell.tsx` (what it does is section 4), `src/components/games/bhangra-kickback/game-layer.tsx`, `src/components/games/nagada-duel/game-layer.tsx`, `src/styles/isotropy-flow.css`, `src/lib/isotropy/score-card-copy.ts`, `src/config/games/launcher-cards.ts`, `src/components/games/registry.ts` (Grep one entry and copy its shape).
8. **Touch nothing you were not asked to touch.** No refactors, no renames, no "while I am here" fixes. The only existing files you edit are the eight in section 12's "Existing files you edit" list.
9. **Keep your messages short.** One or two lines per step. No essays.
10. **Stop and ask me only for these four blockers:**
    - `node_modules` is missing and `npm install` fails.
    - `stapu` already appears somewhere under `src/`.
    - A test of an existing activity can only pass by changing that activity's behaviour, score or copy.
    - A file this prompt tells you to copy from does not exist and has no obvious equivalent.

---

## 1 · What you are building

**Stapu Champion** is a balance activity built on stapu, the childhood hopscotch game. The player stands on one leg, hands on hips, and uses the other foot to tap chalk boxes drawn on the floor. It reads how steady the standing leg is while the rest of the body reaches away from it. Each leg is read on its own.

**The story.** It is the summer holidays and the whole lane is playing stapu. The lane champion has challenged you. The rule is simple: one foot stays planted on the ground, and the other foot slides the stone into each chalk box.

**This level, Lane Practice.** A small court to warm up. Two boxes, both close: about half the player's leg length away. One box is straight out to the side of the free leg. The other is across the front of the standing leg, on its far side. The player lifts the free foot, reaches, taps the lit box lightly with the toes, and brings the foot back. No weight goes onto the tapping foot. The free foot may rest between taps. Five rounds of the two boxes on one leg, then five on the other: 20 taps in all.

**What the doctor reads from it:** clean taps per leg, the gap between left and right, slips by type (foot put down, hop, standing foot moved, hands off hips), and how much the standing knee, hip and trunk moved during each reach.

**Setup the player is told:** phone upright about 3 metres away, front view, whole body in frame, a chair back within reach on the side of the free leg.

---

## 2 · Decisions already made (do not reopen)

| # | Decision |
|---|---|
| 1 | Game id `stapu-champion-l1`. Player-facing name `Stapu Champion · Level 1`. Level name `Lane Practice`. Never show an id to a player. |
| 2 | Left foot moves first. Leg one: stand on the **right** leg, tap with the **left** foot. Leg two is the mirror. |
| 3 | Stapu uses the **isotropy flow** (`usesIsotropySetup: true`). That is this repo's port of the Fish Tap flow from the reference app: poster, intake, instruction cards, camera, calibration, round, score card, detailed report. You do not change the shell. |
| 4 | The score is computed on the device through the shared Ten Worlds spine (`src/lib/scoring/ten-worlds-spine.ts`): **6 points per clean tap**, ceiling 120, no bonus. These points are provisional. |
| 5 | No intro film and no 3D demonstration exist yet. Both get a plain black placeholder (section 4). Do not draw a poster and do not build a 3D clip. |
| 6 | The activity opens at `/app/games/stapu-champion-l1` (the existing dynamic route). It is added to the launcher list in `src/app/page.tsx`. It is **not** added to `PLAY_ORDER`; it plays after the existing activities, by `sortOrder: 201`. |
| 7 | The instruction card says "Three metres back". |
| 8 | No countdown is shown. Nothing rewards speed. The round has a silent cap of 180 seconds on the play clock. The config's `durationSeconds: 120` is only the typical length printed on cards. The shared HUD still draws its ring, with no number in it; that is accepted. Do not hide the ring and do not put a number in it. |
| 9 | The overlay canvas uses `object-cover`, the same crop as the video, so the chalk boxes sit at the player's real feet (section 5.1). The other layers in this repo stretch the canvas; Stapu does not, on purpose. |
| 10 | The report prints standing-leg control as percentages, never with a degree sign. |
| 11 | Touching the chair is counted, logged with its time, and shown. It never lowers the score. (A run with a chair touch is still not a "clean run"; that only matters for opening Level 3.) |
| 12 | In raw data and in the report a leg is always named by the leg the player was **standing on**: `standRight…` and `standLeft…`. |

---

## 3 · Repo rules that apply here

- Do not commit, push, branch or tag. Never `git add .`.
- This app is client-only. No server code, no API route, no database, no new dependency.
- Never show a made-up, default or placeholder number. A value the run did not produce is absent from raw data and reads "Not measured this run". A real count of zero is `0`.
- TypeScript strict. No `any`, except the two `eslint-disable-next-line @typescript-eslint/no-explicit-any` lines for the MediaPipe objects that you copy with the layer.
- Player-facing copy uses performance language. No clinical or injury claim. No emoji anywhere in source.
- Tests live beside their source as `*.test.ts` (vitest, jsdom). Import `describe`, `it`, `expect` from `vitest`.
- All Stapu sound lives in one module, `src/lib/stapu/stapu-audio.ts`, built like `src/games/living-root-bridge/audio.ts`: its own lazy `AudioContext`, every call wrapped in `try/catch`, a guarded speech queue. Sound fires on state changes only, never every frame.
- One message on screen at a time, through `GameMessageSlot` and `pickMessage`.
- A framing problem is a pause, never a penalty.
- Stapu's story colours are named constants in `src/lib/stapu/stapu-palette.ts`. Do not scatter new colour literals through the layer or the art (the two the copied camera-error screen already carries stay as they are).
- Do not change the shell, `PLAY_ORDER`, any shared component, or the scoring, copy or behaviour of any existing activity.

---

## 4 · The flow: the same as Fish Tap, stage by stage

`src/app/app/games/[gameId]/page.tsx` already sends every config with `usesIsotropySetup: true` to `IsotropyFlowShell`. The shell runs these stages in this order. Do not add a screen. Do not skip one.

| # | Stage | Component (already exists) | What Stapu supplies |
|---|---|---|---|
| 1 | Poster (landing) | `PosterBriefingLayer`, first screen only | **Black placeholder** as `isotropySetup.poster.heroImage` with `heroFit: 'cover'`. The name, the story hook and the button label from section 11. |
| 2 | Intake (age, gender, pain) | `IntakeCard` over `ActivityPreview` | Nothing new. The backdrop is the **black placeholder**: an `INTRO_MEDIA` entry with a `poster` and no `video`. |
| 3 | Instruction cards ("how it works") | `InstructionCards` over `ActivityPreview` | Six cards from a `DECKS` entry (section 11). **Black placeholder behind them**: do not add Stapu to `SCENES` in `src/components/games/shared/instruction-scene/settings.ts` and do not write a clip. With no entry there the shell shows `ActivityPreview`, not the 3D demonstration. |
| 4 | Camera permission | the shell | Nothing new. |
| 5 | Calibration | `CalibrationOverlay` from `src/components/games/shared/calibration-overlay-iso.tsx`, inside the layer | The gate in section 6. |
| 6 | 3, 2, 1 | drawn on the canvas by the calibration engine, as `flamingo-watch-rann` does | |
| 7 | The round | the level's engine and layer | Sections 7 to 9. The pause menu, the "read the instructions" detour and the nobody-in-frame pause are the shell's; they work because the engine registers with the pause contract. |
| 8 | Score card | `ActivityScoreCard`, fed by `scoreCardInputsFor` | One `ADAPTERS` entry (section 10.1). |
| 9 | Detailed report | `FiveReportScreen`, fed by `measuredRowsFor` | One `FIVE_REPORT_ENTRIES` entry and one `measuredRowsFor` case (section 10.2). |

**The placeholder file.** Create `public/games/stapu-champion/placeholder-black.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1280" width="720" height="1280"><rect width="720" height="1280" fill="#000000"/></svg>
```

All three Stapu levels use this one file. In your hand-off, name the places to change when the real media arrives:
- Landing film: `INTRO_MEDIA['stapu-champion-l1']` in `src/config/isotropy/intro-media.ts` (add `video`, replace `poster`) and `isotropySetup.poster.heroImage` in the config.
- 3D demonstration: a `SCENES` entry in `src/components/games/shared/instruction-scene/settings.ts`, plus its clip in that folder.

---

## 5 · Camera and measurement rules

Front view, phone upright, whole body in frame. MediaPipe pose landmarks: nose 0, shoulders 11/12, wrists 15/16, hips 23/24, knees 25/26, ankles 27/28, toes 31/32. Anatomical left is 11/15/23/25/27/31.

This repo has no shared geometry helpers for this. Everything below goes in `src/lib/stapu/stapu-geometry.ts`, pure and DOM-free.

### 5.1 The canvas shares the video's crop

The video is `object-cover`. For Stapu the boxes must be at the feet, so:

- Give the canvas `className="absolute inset-0 w-full h-full object-cover pointer-events-none"` and `style={{ transform: 'scaleX(-1)' }}`. The canvas bitmap is still `video.videoWidth` by `video.videoHeight`.
- The part of the frame the player can actually see is the **visible frame**:

```ts
export interface VisibleFrame { x0: number; x1: number; y0: number; y1: number } // normalised 0..1
export function visibleFrame(frameW: number, frameH: number, boxW: number, boxH: number): VisibleFrame {
  const s = Math.max(boxW / frameW, boxH / frameH);
  const fx = Math.min(1, boxW / (frameW * s));
  const fy = Math.min(1, boxH / (frameH * s));
  return { x0: (1 - fx) / 2, x1: (1 + fx) / 2, y0: (1 - fy) / 2, y1: (1 + fy) / 2 };
}
```

- The layer calls `setVisibleFrame(...)` on both engines after the video metadata loads and on every window `resize`, with the video's size and the layer root's `clientWidth` and `clientHeight`. The default inside the engines is the full frame `{0, 1, 0, 1}` (that is what the tests use).
- Nothing the player must see may be drawn outside the visible frame.

### 5.2 Rules

1. **One unit.** A landmark's `x` is a share of frame width and its `y` a share of frame height. Before taking any distance convert every point to **frame-height units**: `X = x * (w / h)`, `Y = y`, where `w` and `h` are the canvas size the frame callback receives. Never mix the two axes.
2. **Body sizes, in frame-height units.** Leg length `LL`: hip to knee plus knee to ankle, averaged over both legs. Shoulder width `SW`: shoulder to shoulder. Hip width `HW`: hip to hip. Trunk `TR`: shoulder mid-point to hip mid-point. Each is the median over the calibration hold. Every court distance and tolerance is a share of `LL`. `SW` is used only for the hand rule.
3. **Signed gap `g`.** The sideways gap between the two ankle points, in `LL`. Positive when the free ankle is on its own side of the standing ankle, negative when it has crossed to the far side. This is the PDF's "reach distance".
4. **Never hardcode which way is left.** The engine works on raw, unmirrored landmarks. At calibration store `leftDir = Math.sign(X(23) - X(24))` (`+1` or `-1`). The free leg's own side is `leftDir` when the left foot taps and `-leftDir` when the right foot taps. Then `g = (X(freeAnkle) - X(standAnkle)) * ownSide / LL`.
5. **Floor line.** At calibration, with both feet flat, store the mean `y` of both ankles (`ankleFloorY`) and of both toe points (`toeFloorY`). Height above the floor is `(floorY - y) / LL`. A foot is **at floor level** when its toe point is no more than `0.08 LL` above the toe floor line; if that toe point's visibility is under 0.4, when its ankle is no more than `0.15 LL` above the ankle floor line. Test the toe first. If the toe points were not visible at calibration, `toeFloorY` is null and the ankle rule is used for the whole round.
6. **Smoothing.** An exponential average on every landmark a rule reads, weight `emaAlpha(0.4, dtMs)` from `src/lib/game/smoothing.ts`. Reset it when tracking is lost.
7. **The play clock.** `playNow = clock.nowMs() - heldMs`, where `clock` is a `PausableClock` from `src/lib/game/pause-contract.ts` and `heldMs` grows by the frame's `dt` (capped at 250 ms) on every frame the round is held (rules 8 to 10). **Every timer in the round reads `playNow`.** No `performance.now()`, `Date.now()` or `setTimeout` in round logic (the one exception is the `FramingProbe` sample, which must use `performance.now()`). A pause or a hold then freezes everything at once.
8. **Tracking unsure = hold.** If any of shoulders, hips, knees or ankles has visibility under 0.4, or a wrist under 0.3, or there are no landmarks, hold the round. After 3 s of it, call `onPoseLost(true)`; call `onPoseLost(false)` when it clears.
9. **Ankle swap guard.** When the free foot crosses in front of the standing leg the tracker can swap the ankles. If in one frame each ankle is nearer the other's last position than its own, and both moved more than `0.2 LL`, treat that frame as unsure.
10. **Too far and court room = hold.** Hold when the body span (ankle mid-point `y` minus nose `y`) is under `0.30` of the frame height: message "Come a little closer." Also hold when the court does not fit: measured from the hip mid-point, `0.75 LL` must fit on each side inside the visible frame with a margin of 3% of the visible frame's width, and both ankles must be inside the visible frame vertically with a margin of 2% of its height. Message while held for court room: "Step back to the middle."
11. **The drawn box is the tested box.** Draw every box and zone from the same numbers the rules test.

---

## 6 · Calibration

Build one shared gate, `src/lib/stapu/stapu-calibration.ts`, exporting `createStapuCalibrationEngine(callbacks, options?)`. The one option is `countdownLine`, default `'Tap the glowing box.'`; Levels 2 and 3 will pass their own. The level's own `calibration.ts` only re-exports it. Use the callback shape of `src/games/living-root-bridge/calibration.ts` (`onComplete`, `onChecklistUpdate`, `onProgressUpdate`, `onTimerUpdate`, `onMessageUpdate`, `onTimeout`, `startDetectionLoop`, `stopDetectionLoop`), plus one more callback, `onLocked()`, and one more method, `setVisibleFrame(vf)`.

The gate locks when all checks pass together for 1000 ms. Use `new HoldTracker(1000, 250)` from `src/lib/game/calibration-hold.ts`, so one noisy frame does not reset the hold. Timeout 40 s, then `onTimeout` (the overlay then offers Retry, as in the other layers).

| Check (checklist label) | Rule | Line while failing |
|---|---|---|
| Whole body in view | Nose, shoulders, hips, knees and ankles at visibility 0.5 or more; nose and both ankles inside the visible frame with a margin of 2% of its height | No body: "Step in front of the camera. Stand three metres back." Feet missing: "Step back until your feet are in view." |
| Distance OK | Body span at least `0.30` of the frame height | "Come a little closer." |
| Room for the court | The court-room rule in 5.2.10 | When the visible frame is narrower than `1.5 LL` in total: "Step back a little." Otherwise (the player is off to one side): "Step to the middle." |
| Standing tall | Shoulder mid-point within `0.18 TR` sideways of the hip mid-point; the two ankles between `0.05` and `0.35 LL` apart sideways and within `0.06 LL` of each other in height | "Stand tall, feet under your hips." |
| Hands on hips | Each wrist within `0.55 SW` of its own hip | "Put your hands on your hips." |

Report the first failing line, in table order. When everything passes the line is "Hold still…". Speak the line through `createGuidanceVoice` from `src/lib/game/calibration-voice.ts`. Draw the live skeleton while calibrating.

On lock: a short beep, call `onLocked()`, then a 3, 2, 1 on the canvas for 3 seconds (a tick each second, a brighter tone at the end, the number drawn large and counter-mirrored, as `drawCountdown` in `src/games/flamingo-watch-rann/ui.ts` does), then `onComplete(cal)`. Under the number draw the `countdownLine`.

What the gate hands to the engine (`StapuCalibration`): `LL`, `SW`, `HW`, `TR`, `ankleFloorY`, `toeFloorY` (number or null), `leftDir` (`1` or `-1`), each wrist's distance from its own hip in `SW` (the hand baseline), the baseline height difference between the two hips, and a `timestamp`.

---

## 7 · The round

### 7.1 The court

Placed from the planted standing ankle, in `LL`:

- **Home**: `0.00 <= g <= 0.35`, foot at floor level.
- **Side box**: centre `g = +0.50`, half-width `0.10`.
- **Cross box**: centre `g = -0.50`, half-width `0.10`.
- A **touch** is the designated free foot at floor level with `|g| >= 0.40` on the lit box's side, for 60 ms. Reaching past the box still counts.
- If the standing foot moves (a slip), the court follows smoothly (300 ms) to the new spot.

### 7.2 One attempt

1. `waiting` — the box lights 500 ms after the last outcome, once the free foot is home. The attempt's 6-second window has not opened yet.
2. `reaching` — the free foot lifts or leaves home. A 6-second window opens. Slip detection and control measurement run from here.
3. `touched` — a touch (7.1). Play the "tok", start the stone sliding. Record the peak `|g|`.
4. `returning` — the foot comes back.
5. Outcome, decided when the foot has been home for 150 ms:
   - **clean** — touched, home within 3 s of the touch, no slip.
   - **slipped** — any slip between `reaching` and home.
   - **missed** — the foot came home, or the window ran out, with no touch and no slip. The box simply dims. Not a slip.

Rules that stop the round hanging:
- No reach within 6 s of a box lighting: cue "Tap the glowing box." No reach within 12 s: file the attempt as missed and move on.
- The planted foot lifts while `waiting` (the wrong foot is reaching): cue "Other foot." The attempt does not start and nothing is counted.

### 7.3 The round

- Leg one: stand on the right leg, left foot taps. Five rounds, each round side box then cross box. 10 attempts.
- Switch: a 6-second card on the play clock, drawn with the shared `ActivitySwitch` from `src/components/games/shared/activity-hud.tsx`: `eyebrow="Leg one done"`, the title "Now stand on your left leg" with a second line "Move your chair to your other side", `gems={{ lit: <clean taps on leg one>, total: 10 }}`, `countdown` the seconds left. Nothing is counted during the card. The detection loop and the pause contract stay with the engine throughout.
- Leg two: the mirror. 10 attempts. A touch only counts from the designated foot, so leg two cannot be performed on the same leg as leg one.
- The round ends after 20 attempts, or at 180 s on the play clock, filing what was done.
- **The screen shows which leg to stand on.** At the start of each leg the first cue is "Stand on your right leg." (leg two: "Stand on your left leg."). It stays until the first reach begins or 4 s have passed.
- **Rest card.** Three attempts in a row that each end slipped or with a support touch: show a 6-second rest card on the play clock, built like the switch card: `eyebrow="Take a moment"`, the title "Rest your foot" with a second line "Hold the chair if you need it", no gems. Nothing is counted during it. Count it in `restBreaks`, then carry on with the next attempt. This is the source document's rule that the activity pauses when the player looks unsafe.
- Spoken at the start of each leg: leg one "A small court to warm up. Stand on your right leg. Tap with your left foot." Leg two "Swap legs. Stand on your left leg. Tap with your right foot." At the end: "Well done. Your results are ready."

### 7.4 Slips and support

One shared, pure detector: `src/lib/stapu/stapu-slips.ts`. Slips are counted only during an attempt (from `reaching` until home). Nothing is counted while resting, during the switch card, or while the round is held.

| Type | Raw key | Rule |
|---|---|---|
| Foot put down | `slipFootDown` | The tapping foot takes weight. Any one of: at floor level inside the box for more than 900 ms; the hip mid-point more than `0.20 LL` from the standing ankle toward the tapping foot for 200 ms while that foot is at floor level; at floor level and still (moving under `0.05 LL`) outside both home and the box for 300 ms; not home within 3 s of the touch |
| Hop | `slipHop` | The standing ankle more than `0.08 LL` above the ankle floor line for 80 ms |
| Standing foot moved | `slipStandMoved` | The standing ankle more than `0.10 LL` sideways from where it was planted for 250 ms. Count it, then re-plant at the new spot. Suspended while `|g| < 0.15` (the crossing) |
| Hands off hips | `slipHandsOff` | Either wrist more than its baseline plus `0.45 SW` from its own hip for 400 ms. Re-arms inside baseline plus `0.25 SW` |
| Reached for support | `supportTouches` | A hands-off where the wrist goes beyond baseline plus `0.90 SW` for 700 ms. Recorded **instead of** hands off hips. Not a slip |

How those last two share one wrist: while a wrist is beyond baseline plus `0.90 SW`, the hands-off decision waits. If the wrist stays out there for 700 ms it is a support touch and no hands-off is counted. If it comes back inside `0.90 SW` sooner, the hands-off rule applies from the moment the wrist first left, so it fires at once if 400 ms have already passed.

Counting:
- Each type counts at most once per attempt.
- `slips` is the number of **attempts with at least one slip**. Support touches are never slips.
- Per-type totals are the number of attempts in which that type happened.
- Keep a log, `slipLog`: `{ t, type, leg, attempt }` with `t` in seconds on the play clock, one decimal, and `leg` the standing leg (`'right'` or `'left'`). Support touches go into the same log with `type: 'support'`; they are still never counted as slips.
- When two slip types tie for "most frequent", the first in this order wins: foot put down, hop, standing foot moved, hands off hips.

Every threshold is a named, exported constant with a one-line reason. They are starting values to be tuned on a phone.

### 7.5 Standing-leg control

`src/lib/stapu/stapu-control.ts`. For each attempt, measured only while the free foot is away from home:

| Measure | How | Saved as |
|---|---|---|
| Knee wobble | Sideways travel (max minus min) of the standing knee, measured from the line between the standing hip and standing ankle | whole `%` of `LL` |
| Hip drop | Peak change, from the calibrated baseline, in the height difference between the two hips | whole `%` of `HW` |
| Trunk lean | Peak sideways offset of the shoulder mid-point from the hip mid-point | whole `%` of `TR` |

Per leg, save the **median of that leg's attempt peaks**. A leg with no completed attempt saves nothing.

---

## 8 · The screen: the lane on a summer afternoon

This is what the player remembers. It must look like a real place and a real game, not a diagram over a camera feed. Give this section real care.

**The idea.** The player's own room becomes the lane. They see themselves standing on a chalk court drawn on the floor at their feet, with a stone, a chalk scoreboard and friends watching from the kerb.

### 8.1 Two layers of art

| Layer | Technology | Holds |
|---|---|---|
| **Scenery** | A React and inline-SVG component, `src/components/games/shared/stapu-lane.tsx`. Not mirrored. `pointer-events: none`. Sits above the video and below the canvas | Afternoon light, paper flags, the chalk scoreboard, friends watching from the kerb |
| **Floor** | The canvas, drawn by pure functions in `src/lib/stapu/stapu-fx.ts` | The chalk court, the stone, the chalk puff, the smudge, the ring under the planted foot, the body glow, the countdown |

DOM order inside the layer: video, `StapuLane`, canvas, `CalibrationOverlay`, `ActivityHud`, `ActivitySwitch`, `GameMessageSlot`, the camera-error screen.

### 8.2 Palette (`src/lib/stapu/stapu-palette.ts`; story art only, the HUD keeps its own styles)

Chalk white `#F4EFE6` · marigold `#F5B93A` · terracotta `#C8643C` · dusk indigo `#2B2F55` · stone `#8C8377` and `#5E574E` · kite accents `#D94F8A`, `#3FAE6B`, `#4FA3D9` · coral `#FF8A6B` only at the instant of a slip.

### 8.3 Scenery (`StapuLane`)

Props: `scene: 'afternoon' | 'golden' | 'dusk'`, `title: string`, `tally: number`, `champion: number`, `cheerKey: number`, `slipKey: number`, `held: boolean`. Build the component for all three scenes, but implement only `afternoon` now; the other two fall back to it until Levels 2 and 3 add them.

The scenery lives only where the body and the floor court are not: the band under the top HUD row, and the bottom corners. Positions on the 375 by 812 reference screen. They are clear of every HUD region Stapu uses in `src/lib/game/hud-regions.ts` (pause 12,12,72,72; clock and phase 92,12,155,60; exit 327,12,36,36; message 12,200,351,176; chips from y 384).

| Piece | Box (x, y, w, h) and anchor | Look |
|---|---|---|
| Afternoon light | full screen | Soft warm amber rising from the bottom 30% (`rgba(245,185,58,0.16)` to clear), a faint indigo wash on the top 20%, a gentle vignette. Never more than 8% opacity over the middle of the screen: it must not hide the body |
| Paper flags | 0, 92, 231, 58 · anchored top and left (`top: calc(92px + env(safe-area-inset-top))`) | One sagging string from the left edge to the top corner of the slate, with seven small triangular flags in the three kite accents and chalk white. Sways slowly (6 s, ease-in-out, 2 degrees). 80% opacity |
| Chalk scoreboard | 231, 96, 132, 92 · anchored top and right (`right: 12px`) | A slate hanging from the flag string: dark indigo, 10 px corners, a thin terracotta wooden frame, a chalk-dust sheen. Top line: the level name in small chalk capitals. Two rows, "You" and "Champion", each a row of chalk tally strokes grouped in fives (four upright strokes and one diagonal). The champion's row is full at `champion`; the player's row gains one stroke per clean tap, each new stroke drawing itself in 200 ms |
| Kerb | 0, 798, 375, 14 · anchored bottom | A low terracotta kerb along the whole bottom edge, with a lighter top line |
| Friends, bottom left | 0, 734, 120, 78 · anchored bottom and left | Two children sitting on the kerb in the foreground, seen from behind: head and shoulders, simple flat silhouettes in dusk indigo with a thin marigold rim light. No faces. Idle: a slow sway |
| Bottom right | 255, 734, 120, 78 · anchored bottom and right | A paper kite and a ball resting on the kerb. No friends on this side in Level 1 |

Nothing else. The middle of the screen and the floor around the feet belong to the player and the court.

Behaviour:
- `cheerKey` changes: the friends throw both arms up and bounce once, with a small scatter of chalk-coloured dots above them, for 900 ms.
- `slipKey` changes: the friends lean in for 600 ms. Never mocking.
- `held` true: the scenery dims to 60%.
- Put the `@keyframes` in a `<style>` block inside the component, every name prefixed `stapu-`. Under `prefers-reduced-motion: reduce` stop the sway and shorten the cheer to a 200 ms fade; the state changes stay visible.

### 8.4 Floor (`stapu-fx.ts`, on the canvas)

Pure functions that take a context, the frame size, the play clock and plain state. The engine decides; the art only draws what it is told. Sizes are shares of `LL` in pixels, so the art scales with the body.

- **Chalk look.** Stroke chalk white at 0.9 alpha, line width `max(2, 0.012 * LL in px)`, round caps and joins. Draw each edge twice with a fixed 1.5 px offset taken from a seeded random number keyed by the box, so the line looks hand-drawn and does not shimmer. Add one wide dashed pass (`setLineDash([1, 6])`, 2.2 times the width, 0.25 alpha) for dust, and a soft glow (`shadowBlur` 6).
- **Boxes lie on the floor.** Each box is a trapezoid at the floor line: `0.20 LL` wide, `0.16 LL` deep, the near edge 12% wider than the far edge. The cross box sits `0.04 LL` lower on screen than the side box, so it reads as "in front". A chalk numeral in each box: 1 for the side box, 2 for the cross box.
- **Home.** A dashed chalk rectangle, `0.16 LL` deep, that covers the planted foot and the tested home zone: from `g = -0.11` to `g = +0.35`. A soft chalk ring breathes slowly under the planted foot.
- **The lit box.** Filled with marigold, alpha breathing between 0.22 and 0.38 at 0.8 Hz, with a brighter inner edge.
- **The stone.** A small flat river stone: a flattened ellipse (`0.035 LL` by `0.02 LL`), a grey-brown gradient, one painted terracotta stripe, a tiny highlight, a soft shadow under it. It rests at home. On a touch it slides along the floor into the box in 260 ms with an ease-out, leaving a faint skid that fades in 1.2 s. On a slip or a miss it slides back.
- **Chalk puff** (clean tap): 14 soft dust discs, 2 to 7 px, spreading and falling, fading in 450 ms.
- **Smudge** (slip): a wiped, blurred chalk stroke across the edge of the home rectangle. It stays for the rest of that leg. Plus a coral tint at the feet for 330 ms.
- **The body as light.** The skeleton as soft chalk-white lines (width `0.02 LL`, alpha 0.55, `shadowBlur` 8) with small joint dots, and a short fading trail off the moving foot (its last 6 positions).
- **While held:** a 35% black wash over the whole canvas.
- **Mirrored text.** The canvas is flipped by CSS. Anything with a reading direction (the numerals, the countdown, its line) must be flipped back when drawn: `ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ...draw at 0,0...; ctx.restore();`. Font: `"Space Grotesk", sans-serif`, as the other `ui.ts` files use.
- No per-frame allocation. Cap particles at 60. No image, font or audio file.
- Use only canvas calls that `src/lib/testing/fake-canvas.ts` provides, or the engine tests will throw. If you need one more (for example `ellipse` or `quadraticCurveTo`), add it to that fake as a no-op; that one-line addition is allowed.

### 8.5 The four markers from the PDF (each must be unmistakable)

| PDF marker | On screen |
|---|---|
| The stone slides into the box with a chalk puff on a clean tap | Stone slide, chalk puff, a new tally stroke on the slate, a small bright chime |
| My score sits beside the champion's on a chalk scoreboard | The slate, always visible, always correct. Champion's row: 20 |
| Lane friends cheer | In this level they cheer when both boxes of a round are clean |
| The chalk line smudges when I slip | The smudge, the coral tint, the friends lean in, a low scuff sound |

### 8.6 HUD and messages

- The shared `ActivityHud`, positioned from `hud-regions.ts` exactly as `src/components/games/living-root-bridge/game-layer.tsx` does:
  `remainMs={null}`, `durationMs={0}`, `score={null}`, `phase={{ label: 'Left foot' or 'Right foot', count: 2, lit: leg }}`, `tally={{ value: cleanTaps, total: 20, label: 'stones' }}`, `chips={[{ id: 'slip', count: slips, label: 'Slip', tone: 'watch' }]}`, `paused={held}`.
- Put the HUD state type and the mapping in `src/lib/stapu/stapu-hud.ts`: `StapuHudState`, `stapuHudProps(hud)`, `stapuMessages(hud, poseLost)`. The HUD state carries: `stage` (`'playing'`, `'switch'` or `'rest'`), `leg`, the foot label, the tally, `slips`, `held` and its reason, the current cue, the switch card's seconds left and gems, `cheerKey`, `slipKey`.
- Message slot: `pickMessage([...])` from `src/lib/game/game-message.ts`, in this order: tracking lost (`trackingLostMessage()`), too far (`TIER_TRACKING`, "Come a little closer."; write your own message object, because the detail line of `tooFarMessage()` is about another game), court room (`TIER_TRACKING`, "Step back to the middle."), then the cue (`TIER_ACTION`): "Stand on your right leg." or "Stand on your left leg." (the start of a leg) · "Tap the glowing box." · "Other foot." · "Light tap. Foot back." (after a foot-put-down slip) · "Hands on your hips." (after a hands-off slip). A cue stays up for 2.5 s on the play clock.
- Call `onHUDUpdate` only when a value changes, never every frame.

### 8.7 Sound

`src/lib/stapu/stapu-audio.ts`. Short synthesised cues: a soft "tok" on the touch, a filtered-noise "shh" as the stone slides, a small bright chime for a clean tap, a low scuff for a slip, a rising three-note figure for a cheer, a chime for the leg switch, the calibration beep, the countdown tick and its last brighter tone, a completion chime. Export `speak(text, priority?)` returning `true` when the line was queued, and `cancelAllSpeech()`. The level's `audio.ts` re-exports from it.

### 8.8 Quality bar

Before you call the screen done, check each line:
- The court reads as chalk on a floor, not as vector rectangles.
- The lit box is obvious from three metres away.
- Nothing in the scenery sits over the body, over the floor court, or under HUD text.
- The slate's two rows are readable and the numbers of strokes are right.
- A clean tap and a slip look and sound clearly different.

---

## 9 · Raw data and the score

`RawGameData` in `src/games/stapu-champion-l1/types.ts`. A measure the run did not produce is an **optional field left out**, never written as `0`.

```
gameId: 'stapu-champion-l1'
level: 1
elapsedSec                    seconds on the PLAY clock (holds and pauses excluded), one decimal, never above 180
attempts, missed
cleanTaps                     0-20
standRightClean, standLeftClean          0-10 each (leg one stands on the RIGHT leg)
slips                         attempts with at least one slip
standRightSlips, standLeftSlips
slipFootDown, slipHop, slipStandMoved, slipHandsOff
supportTouches
restBreaks                    rest cards shown (7.3)
standRightSideReachPct?, standLeftSideReachPct?      farthest clean side reach, whole % of LL
standRightCrossReachPct?, standLeftCrossReachPct?    farthest clean cross reach, whole % of LL
standRightKneeWobblePct?, standLeftKneeWobblePct?
standRightHipDropPct?, standLeftHipDropPct?
standRightTrunkLeanPct?, standLeftTrunkLeanPct?
legsCompleted                 0, 1 or 2
cleanRun                      1 when both legs finished with no slips and no support touches; else 0
heldMs                        the total held time, rounded
pauseCount, pausedTotalMs     from the PausableClock
baseScore                     Math.min(120, cleanTaps * 6)
bonusScore                    0
slipLog: [{ t, type, leg, attempt }]     slips and support touches, each with its time
```

- `scoring.ts`: `computeStapuL1Score(raw, age)` returns `computeTenWorldsScore({ baseScore: raw.baseScore, bonusScore: raw.bonusScore, age })`. Above `STAPU_POINTS_PER_CLEAN = 6` write the comment: "Provisional, uncalibrated. To be confirmed by the clinical owner against published Star Excursion Balance Test norms."
- The layer's `onComplete` gets `{ rawScore, duration, rawData }` with `rawScore = Math.round(cleanTaps / 20 * 100)` and `duration = Math.round(elapsedSec)`.
- The shell shows "No reading taken" by itself when `baseScore + bonusScore` is 0. Do not work around that: a run with no clean tap has no reading.

---

## 10 · Score card and report

Put all three levels' card and report logic in one pure module, `src/lib/stapu/stapu-report.ts`, with a branch per level. Implement Level 1 now and leave a clear place for Levels 2 and 3. Exports: `stapuTakeaway(level, raw)`, `stapuMeasuredRows(level, raw)`. Import `ScoreCardTakeaway` and `MeasuredRow` with `import type` only.

### 10.1 Score card (`src/lib/isotropy/five-score-card.ts`)

Add one entry to `ADAPTERS`, in the shape of the `flamingo-watch-rann` entry:

```ts
'stapu-champion-l1': {
  eventNoun: 'taps',
  score: (raw, age) => computeStapuL1Score(raw as unknown as StapuL1Raw, age),
  takeaway: (raw) => stapuTakeaway(1, raw),
},
```

`stapuTakeaway(1, raw)` returns `{ kind: 'reading', headline, stat, tip }`:

- Headline: `${cleanTaps} of 20 clean taps`.
- Stat: `{ value: String(slips), label: 'Slips', note, tone }`. With no slips: note `Steady all through`, tone `good`. With slips: tone `watch` and the note names the most frequent type: `Foot put down` · `A hop` · `Standing foot moved` · `Hands left hips`.
- Tip, first that applies: most frequent slip is foot put down: `Tap lightly. Keep your weight back.` · hop or standing foot moved: `Keep your standing foot planted.` · hands off hips: `Keep your hands on your hips.` · no slips and under 20: `Reach a little further each tap.` · full clean round: `Level 2 draws a bigger court.`

### 10.2 Detailed report (`src/lib/isotropy/five-report-model.ts`)

Add to `FIVE_REPORT_ENTRIES`:

```ts
'stapu-champion-l1': {
  ht: ['Hip & Glutes', 'Thigh', 'Lower Leg & Foot', 'Core & Abdomen'],
  responseOnly: false,
  reads: 'How steady your standing leg stays while your other foot reaches out to tap, each leg on its own.',
  sidesNote: 'Each row names the leg you were standing on. Left and right are listed separately under What we measured.',
},
```

Add to the `switch` in `measuredRowsFor`: `case 'stapu-champion-l1': return stapuMeasuredRows(1, raw);`.

`stapuMeasuredRows(1, raw)` returns these rows, in this order. Every label is unique (the screen uses it as a key).

| Label | Value |
|---|---|
| `Clean taps · left leg` | `7 of 10` |
| `Clean taps · right leg` | `9 of 10` |
| `Left and right` | Gap = the difference between the two legs' clean taps as a share of the larger one, in whole percent. Over 10: `22% fewer on the left leg` (or right). 10 or under: `Within 10% of each other` with the real number. Both zero: `Not measured this run` |
| `Boxes missed` | the count |
| `Foot put down` | the count |
| `Hopped` | the count |
| `Standing foot moved` | the count |
| `Hands left hips` | the count |
| `Reached for support` | the count |
| `Knee wobble (left · right)` | `6% · 9% of leg length` |
| `Hip drop (left · right)` | `4% · 7% of hip width` |
| `Trunk lean (left · right)` | `5% · 5% of trunk length` |

For the three control rows, when one leg's value is missing write `–` for that leg; when both are missing the value is `Not measured this run`. No degree sign anywhere. No milliseconds. Read every number with a helper that tells "absent" from `0`; never print `0` for a value the run did not produce.

### 10.3 The registry's report view

`GAME_COMPONENTS` needs a `ReportView` for every game, even though the isotropy shell renders `FiveReportScreen` itself. Create one shared component, `src/components/games/shared/stapu-report-view.tsx`: given a `gameId` and the registry's `ReportViewProps`, it looks up the config, calls `scoreCardInputsFor` and `measuredRowsFor`, and renders `FiveReportScreen` (`allConfigs={VISIBLE_GAME_CONFIGS}`, `next={null}`, `onNext` a no-op, `onRetake={onPlayAgain}`, `onHome` goes to `/`). The level's `report-view.tsx` is a few lines that pass `gameId="stapu-champion-l1"`.

---

## 11 · Copy to use exactly

**Config** (`src/config/games/stapu-champion-l1.config.ts`, `export const stapuChampionL1Config`, the shape of `flamingo-watch-rann.config.ts` without `swipeSlides`):

- `id: 'stapu-champion-l1'` · `name: 'Stapu Champion · Level 1'` · `category: 'balance'` · `difficulty: 1` · `durationSeconds: 120` · `isKriya360: false` · `isVisible: true` · `isNewGame: true` · `usesIsotropySetup: true` · `sortOrder: 201`
- `description`: `Stand on one leg and tap two chalk boxes with your other foot. Five rounds on each leg.`
- `isotropySetup.poster`: `heroImage: '/games/stapu-champion/placeholder-black.svg'`, `heroFit: 'cover'`, `hook`: `It is the summer holidays and the whole lane is playing stapu. The lane champion has challenged you: one foot stays planted, the other slides the stone into each chalk box. A small court to warm up.`, `ctaLabel: 'Start Lane Practice'`
- `isotropySetup.briefing`: `runLabel: 'ONE RUN · ABOUT 2 MINUTES'`, `sceneImage` the placeholder, `sceneCaption`: `A chalk stapu court in a quiet lane on a summer afternoon.`, `doTiles: ['TAP THE CHALK BOX', 'STAND ON ONE LEG']`, `movementSentence`: `Stand on one leg with your hands on your hips and tap each glowing chalk box with your other foot. The camera reads the tap; you never touch the phone.`, `outcomeLine`: `You get a Balance score and a Muscle Age for this run.`, `ctaLabel: 'Continue'`
- `isotropySetup.levelCard`: `cardImage` the placeholder, `storyLine`: `Five rounds of two chalk boxes on your right leg, then five on your left.`, `tags`: `ABOUT 2 MINUTES` · `2 CHALK BOXES` · `RIGHT LEG, THEN LEFT`
- `basicInfo`: `tagline` the poster hook; `outcome: 'Balance score + Muscle Age'`; `heroImage` the placeholder; `highlights`: `Standing, whole body in frame` · `Hands on your hips` · `A chair back within reach`; `durationLabel: 'About 2 minutes'`; `posture: 'standing'`
- `detailedInstructions.title`: `Stapu Champion · Level 1 — Lane Practice`; `subtitle`: `Stand on one leg and tap each chalk box with your other foot.`
- `detailedInstructions.quickSteps`: `Place your phone upright about 3 metres in front of you, with your whole body in view.` · `Keep a chair back within arm's reach, a little behind you, on the side of your tapping foot.` · `Stand on both feet with your hands on your hips while the camera measures you.` · `Stand on your right leg. Lift your left foot, tap the glowing box lightly with your toes, and bring the foot back.` · `Put no weight on the tapping foot. You may rest it between taps.` · `Five rounds of the two boxes, then swap legs.`
- `detailedInstructions.safetyNotice`: `Keep a chair back within arm's reach, a little behind you. Stop if anything feels sore.`
- `instructions`: the same six quick steps, each with `image` the placeholder.
- `calibration`: `requiredLandmarks` both shoulders, hips, knees, ankles and wrists; `confidenceThreshold: 0.4`; `instruction: 'Stand so your whole body is visible, hands on your hips.'`; `requireDistanceBand: true`, `requireStandingStraight: true`, `requireArmsRelaxed: false`.
- `scoring`: copy the `scoring` block of `flamingo-watch-rann.config.ts` unchanged.

Of all that text, this flow shows the player only the name, `isotropySetup.poster`, the `doTiles` (on the launcher card) and the instruction deck below. The other fields complete the config's shape and are what the older shell would show. Fill them exactly as given and build no screen for them.

**Intro media** (`INTRO_MEDIA['stapu-champion-l1']`): `{ poster: '/games/stapu-champion/placeholder-black.svg', posterAlt: 'A plain dark screen. The Stapu Champion film is not ready yet.' }`. No `video`.

**Palette** (`GAME_PALETTES['stapu-champion-l1']` in `src/config/games/palette.ts`): `accent: '#F5B93A'`, `accentHover: '#DDA42F'`, `accentSoft: 'rgba(245, 185, 58, 0.12)'`, `accentBorder: 'rgba(245, 185, 58, 0.3)'`, `accentGlow: 'rgba(245, 185, 58, 0.35)'`, `secondary: '#C8643C'`, `ctaTint: '#FBE3A8'`.

**Instruction deck** (a `TeachingDeck` constant and a `DECKS` entry in `src/config/isotropy/instruction-deck.ts`). The file's rule is: no digit in a deck other than the round length, so the distance is written in words.

| Id | Eyebrow | Headline | Detail | Motion |
|---|---|---|---|---|
| `tap` | `How it works` | `Tap the glowing box` | `Stand on one leg, hands on hips. A light toe tap with your other foot, then foot back.` | `tap` |
| `setup` | `Where you stand` | `Three metres back` | `Phone upright, whole body in view. Keep a chair back within reach, on your tapping-foot side.` | `approach` |
| `light` | `Watch for this` | `No weight on the tap` | `Keep your standing foot still. You may rest your tapping foot between taps.` | `hold` |
| `swap` | `Halfway` | `Then swap legs` | `Five rounds on your right leg, then five on your left.` | `clock` |

`lengthHeadline: 'About 120 seconds'` (it must contain the config's `durationSeconds`, or `buildActivityDeck` throws in development) · `lengthDetail: 'No clock runs. Take your time. It starts on its own once you are in frame.'` · `reads: 'How steady your standing leg stays while your other foot reaches away.'`

---

## 12 · Build steps

Do them in order. Each ends with a check.

**Existing files you edit (these eight, nothing else):**

| File | Edit |
|---|---|
| `src/config/games/index.ts` | import the config; add it to `ALL_GAME_CONFIGS` after `bhangraKickbackConfig` |
| `src/config/isotropy/intro-media.ts` | the `INTRO_MEDIA` entry |
| `src/config/isotropy/instruction-deck.ts` | the deck constant and the `DECKS` entry |
| `src/config/games/palette.ts` | the palette entry |
| `src/components/games/registry.ts` | the `GAME_COMPONENTS` entry, in the shape of the `flamingo-watch-rann` entry |
| `src/lib/isotropy/five-score-card.ts` | the imports it needs and the `ADAPTERS` entry |
| `src/lib/isotropy/five-report-model.ts` | one import, the `FIVE_REPORT_ENTRIES` entry, the `measuredRowsFor` case |
| `src/app/page.tsx` | add `'stapu-champion-l1'` at the end of `DEMO_VISIBLE_GAMES` |

(`src/lib/testing/fake-canvas.ts` may gain no-op canvas methods, as 8.4 says.)

### Step 0 · Set up

- If `node_modules` is missing, run `npm install`.
- Grep `src/` for `stapu`. It must return nothing (else: blocker).
- Run `npx tsc --noEmit` once and `npx vitest run` once. Save the number of type errors and the names of any failing tests to a scratch note. That is the baseline. At the end, the same tests may still fail and no others, and no new type error may exist.

### Step 1 · Config, placeholder, pre-game wiring

Read: `src/config/games/flamingo-watch-rann.config.ts`, `src/config/games/types.ts`. Grep `flamingo-watch-rann` in `src/config/games/index.ts`, `src/config/isotropy/intro-media.ts`, `src/config/isotropy/instruction-deck.ts` and `src/config/games/palette.ts` to see each entry's shape.

- Create the placeholder SVG (section 4) and the config (section 11).
- Make the first four edits of the table above.

Check: `npx tsc --noEmit`.

### Step 2 · Pure Stapu modules

Read: `src/lib/game/smoothing.ts`, `src/lib/testing/pose-landmarks.ts`.

Create, all pure and DOM-free:

| File | Holds |
|---|---|
| `src/lib/stapu/stapu-geometry.ts` | `visibleFrame`, the unit conversion, `LL`, `SW`, `HW`, `TR`, the signed gap `g`, the floor-level test, the body-span and court-room tests, landmark smoothing, the ankle-swap guard, the unsure test |
| `src/lib/stapu/stapu-slips.ts` | the slip detector of 7.4 and its constants |
| `src/lib/stapu/stapu-control.ts` | the three control measures of 7.5 |
| `src/lib/stapu/stapu-taps.ts` | the tap court and attempt state machine of 7.1 and 7.2, as a class that takes a **distance policy** (`nextDistance(box, leg)` and `onOutcome(box, leg, outcome)`). Level 1's policy is fixed at `0.50`. Level 2 will pass a growing one without touching this file's logic |
| `src/lib/stapu/stapu-palette.ts` | the colours of 8.2 as named constants |
| `src/lib/stapu/stapu-test-body.ts` | a synthetic front-view body for tests and for the preview page: `stapuBody(pose)` returns all 33 landmarks at visibility 1. Options: hip mid-point `x`, floor `y`, leg length, each foot's sideways offset and lift (in `LL`), each wrist's offset from its hip (in `SW`), a sideways hip shift, a trunk lean, a standing-ankle lift, and per-landmark visibility overrides. Toe points sit just below and in front of their ankles, so moving an ankle moves the foot. A scripted tap puts the foot on the floor for 150 ms and lifts it again, whether or not it reached the box, so a reach that stops short is a miss and never a foot put down. Also `stapuDemoFrame(level, tMs)`: a scripted Level 1 performance for the preview page, by time alone: stand still with hands on hips for 5 s; ten taps with the left foot, side then cross, 3 s each, with the hands leaving the hips once on the fourth tap; stand still for 8 s (the switch card); ten taps with the right foot; then stand still |

Check: `npx tsc --noEmit`, and the geometry, slips and control tests of section 13.1.

### Step 3 · Calibration, sound, art, scenery

Read: `src/games/living-root-bridge/calibration.ts` (the callback shape), `src/games/living-root-bridge/audio.ts` (the sound pattern), `src/lib/game/calibration-hold.ts`, `src/lib/game/calibration-voice.ts`. Grep `src/games/flamingo-watch-rann/ui.ts` for `drawCountdown` and `drawSkeleton` and read those two functions. Grep `src/games/flamingo-watch-rann/calibration.ts` for `countdown` to see how the 3, 2, 1 is run.

Create `src/lib/stapu/stapu-calibration.ts` (section 6), `stapu-audio.ts` (8.7), `stapu-fx.ts` (8.4), `stapu-hud.ts` (8.6) and `src/components/games/shared/stapu-lane.tsx` (8.3).

Check: `npx tsc --noEmit`, and the calibration tests of 13.1.

### Step 4 · The engine

Read: `src/games/living-root-bridge/activity.ts` lines 185 to 200 and from line 560 to the end (the callbacks, the engine object, the pause methods), and `src/games/flamingo-watch-rann/activity.ts` (a whole one-leg engine: the `PausableClock`, the `FramingProbe`, registering with the pause contract).

Create `src/games/stapu-champion-l1/` with the repo's usual six files: `activity.ts`, `calibration.ts`, `audio.ts`, `scoring.ts`, `types.ts`, `ui.ts`. `calibration.ts`, `audio.ts` and `ui.ts` are thin: they re-export the shared modules.

`activity.ts` keeps this repo's engine shape exactly: `createActivityEngine(callbacks)` with the callbacks `startDetectionLoop`, `stopDetectionLoop`, `onHUDUpdate`, `onPoseLost`, `onComplete`, returning `startGame(cal)`, `stop`, `getRawData`, `pause`, `resume`, `isPaused`, `framing`, plus `setVisibleFrame`. Keep, unchanged in spirit: the `PausableClock`; the `FramingProbe` sampled with `performance.now()` as the first line of the frame handler; the early return while paused; `registerPausableActivity` in `startGame` and `unregisterPausableActivity` when the round ends or stops; `cancelAllSpeech` on pause. The leg switch happens inside the engine: the detection loop never stops between the legs.

Check: `npx tsc --noEmit`, and the engine tests of 13.2.

### Step 5 · The layer and the registry

Read: `src/components/games/living-root-bridge/game-layer.tsx` (the copy source), `src/components/games/shared/activity-hud.tsx`. Grep `src/lib/game/game-message.ts` for `export`. Grep `src/components/games/shared/game-message-slot.tsx` for `GameMessageSlotProps` and read that block.

Create `src/components/games/stapu-champion-l1/game-layer.tsx` by copying `living-root-bridge/game-layer.tsx` and changing only:
- the imports and `GAME_NAME = 'Stapu Champion · Level 1'`;
- the phases: `init`, `loading`, `calib`, `countdown` (set by `onLocked`), `playing`, `done`. The `CalibrationOverlay` shows through `calib`; it is hidden from `countdown` on. The first message is `Stand so your whole body is visible, hands on your hips`;
- the canvas class (5.1), a ref on the root `div`, and a `resize` listener that calls `setVisibleFrame` on both engines;
- `<StapuLane ... />` between the video and the canvas, shown from `countdown` on;
- the HUD of 8.6, the `ActivitySwitch` card while the HUD state says `stage: 'switch'`, and `<GameMessageSlot message={...} />` in place of the red "Get back in frame!" box;
- `acquireWakeLock()` when the round starts and `releaseWakeLock()` when it ends and on unmount (`src/lib/game/wake-lock.ts`);
- `finishGame`: `rawScore` and `duration` from section 9;
- one optional prop, `demo?: boolean`. When true the layer asks for no camera and loads no pose model: it sizes the canvas 720 by 1280, shows a dark gradient in place of the video, and its detection loop hands `stapuDemoFrame(1, ms since start)` to the frame callback. Everything after that (calibration, countdown, round, finish) is the real code.

Keep everything else: the camera request and its fallback, the pose model loading, the adaptive frame skipping, the camera-error screen, releasing the camera when the round finishes and on unmount.

Create `src/components/games/shared/stapu-report-view.tsx` and `src/components/games/stapu-champion-l1/report-view.tsx` (10.3). Then add the registry entry.

Check: `npx tsc --noEmit`.

### Step 6 · Score card and report

Read: Grep `flamingo-watch-rann` in `src/lib/isotropy/five-score-card.ts` and `src/lib/isotropy/five-report-model.ts`; read `src/lib/isotropy/score-card-takeaway.ts`.

Build section 10 (`stapu-report.ts` and the two edits).

Check: `npx tsc --noEmit`, and the tests of 13.3.

### Step 7 · Launcher and the preview page

- `src/app/page.tsx`: add `'stapu-champion-l1'` at the end of `DEMO_VISIBLE_GAMES`.
- Create a development-only preview. `src/app/dev/stapu/page.tsx` renders a notice and nothing else in a production build, as `src/app/dev/instruction-scene/page.tsx` does. Otherwise it renders a small `'use client'` wrapper, and that wrapper loads the preview component with `next/dynamic` and `ssr: false`, exactly as `src/app/dev/worlds/page.tsx` and `src/app/dev/worlds/harness-client.tsx` do. The preview component reads `?level=` (default 1) and renders the level's `GameLayer` with `demo`, `age={30}`, `gender="female"` inside a **phone-shaped box**: `<div className="iso relative mx-auto overflow-hidden" style={{ width: 'min(100vw, 430px)', minHeight: '100svh' }}>`. (Without that box a wide laptop window crops the portrait demo frame and calibration can never see the feet.) In demo mode the layer's root carries `data-stapu-demo="running"` from the moment its detection loop starts. When the layer completes, show the raw data as formatted JSON. Not linked from anywhere.

Check: `npx tsc --noEmit`, and the wiring test of 13.4.

### Step 8 · Full check

Run section 14.

### Step 9 · A look, once (section 15)

### Step 10 · Hand-off (section 16)

---

## 13 · Tests

Write real tests; keep them small. Drive the **real** engine with the synthetic body and a hand-cranked clock, using `runFrames` from `src/lib/testing/session-replay.ts` (it installs the fake clock and the fake canvas for you; read that file's `runFrames` and `TimedFrame`). `src/games/bhangra-kickback/rest-latch.test.ts` shows the pattern in its first 40 lines, including how it mocks the audio module with `vi.mock`; mock `@/lib/stapu/stapu-audio` the same way. Build frames with `stapuBody` at 30 frames a second. Pass `canvas: { w: 720, h: 1280 }`, so the two axes differ and rule 5.2.1 is exercised.

The calibration engine is not an activity engine, so drive it directly, as `src/games/nagada-duel/calibration.test.ts` does in its `makeHarness` (lines 20 to 95): `installFakeClock` from `src/lib/testing/fake-clock.ts`, `createFakeCanvasContext` from `src/lib/testing/fake-canvas.ts`, and the frame callback captured from `startDetectionLoop`.

### 13.1 Pure modules — `src/lib/stapu/stapu-geometry.test.ts`, `stapu-slips.test.ts`, `stapu-control.test.ts`, `stapu-calibration.test.ts`

- `visibleFrame`: a 1280 by 720 frame in a 375 by 812 box shows about the middle 26% of the width and all of the height; a 720 by 1280 frame in the same box shows about 82% of the width.
- The signed gap is positive on the free leg's own side and negative across, for both legs, whichever way the player's left lies in `x`.
- Each slip type, produced alone, fires once at its threshold and not just under it.
- A reach for support is recorded as support and not as hands off hips.
- The control measures return whole percentages and nothing for a leg with no attempt.
- Calibration: a good body locks after about 1 s and completes about 3 s later; hands away from the hips reports "Put your hands on your hips." and never locks; a body with its feet out of the visible frame reports the feet line; a narrow visible frame reports "Step back a little."

### 13.2 Engine — `src/games/stapu-champion-l1/activity.test.ts`

1. Twenty clean taps: `cleanTaps: 20`, `standRightClean: 10`, `standLeftClean: 10`, `slips: 0`, `cleanRun: 1`, `baseScore: 120`, both reaches about 50.
2. A reach that stops short of the box: missed, not clean, not a slip.
3. A tap with the foot left down 1.2 s: `slipFootDown: 1`, the attempt is not clean.
4. Two slip types in one attempt: `slips: 1`, one of each type.
5. A reach for support: `supportTouches: 1`, `slips: 0`, `cleanRun: 0`.
6. Resting at home for 10 s: nothing counted; at 12 s with no reach the attempt is filed as missed.
7. The planted foot lifting while waiting: the "Other foot." cue appears in the HUD states, nothing counted.
8. Too far, and court off screen: the round holds, the play clock holds, nothing is counted, it resumes.
9. Pause and resume in the middle of an attempt (the `events` option of `runFrames`): the outcome is the same as without the pause.
10. The 180 s cap files what was done, with `legsCompleted` under 2 and `elapsedSec` no more than 180.
11. Every number in the raw data is finite; a leg with no clean cross tap has no `…CrossReachPct` key.
12. Leg two only counts taps from the right foot.
13. The first cue of each leg names the standing leg.
14. Three slipped attempts in a row: the rest card shows once, `restBreaks: 1`, nothing is counted during it, and the round carries on.
15. A wrist held out beyond the support distance for 800 ms: `supportTouches: 1`, `slipHandsOff: 0`, and the log has one `support` entry. A wrist out there for only 300 ms that then stays between the two thresholds: `slipHandsOff: 1`, `supportTouches: 0`.

### 13.3 Card and report — `src/lib/stapu/stapu-report.test.ts`

Three raw-data fixtures defined in the test file: a clean round, a round with a clear side gap and two slips, and a round with no clean tap.

- The takeaway rows of 10.1 for each fixture.
- The rows of 10.2: twelve rows, every label unique, the gap row names the right leg, no row contains a degree sign or `ms`.
- A missing control value renders `Not measured this run`; a control value missing on one leg renders `–` for that leg.
- `scoreCardInputsFor(config, raw, 40)`: a score and a Muscle Age for the clean round; `score: null` and `muscleAge: null` for the round with no clean tap. If importing `five-score-card.ts` into a test fails because of another activity's module, drop this one assertion, test `computeStapu…Score` directly instead, and say so in the hand-off.

### 13.4 Wiring — `src/config/games/stapu-champion.test.ts`

- `getGameConfig('stapu-champion-l1')` exists, has `usesIsotropySetup: true`, and is in `VISIBLE_GAME_CONFIGS`.
- `buildActivityDeck('stapu-champion-l1')` does not throw and returns six cards; no card text contains a digit except the length card.
- `introMediaFor('stapu-champion-l1')` has no `video`, and its poster file exists under `public/`.
- Stapu has no 3D demonstration: `src/components/games/shared/instruction-scene/settings.ts`, read as text, does not contain `stapu`.
- `getGamePalette('stapu-champion-l1').accent` is `#F5B93A`.
- `PLAY_ORDER` does not contain a Stapu id.
- Source text (read the files with `fs`): `src/components/games/registry.ts` and `src/app/page.tsx` contain `'stapu-champion-l1'`; the layer file contains `ActivityHud`, `GameMessageSlot`, `CalibrationOverlay`, `StapuLane` and `object-cover`.

---

## 14 · Done means

Run these directly:

```
npx tsc --noEmit
npx vitest run
npm run build
```

- `tsc`: no new error against the step 0 baseline.
- `vitest`: every new test passes, and the only failures are the ones in your step 0 baseline.
- `npm run build` once. If it fails in a file you created or edited, fix it. If it fails only in files you did not touch, do not fix them: say so in the hand-off.

---

## 15 · A look, once (time-boxed)

This step is worth doing but must not turn into a project.

1. Start the dev server in the background: `npx next dev -p 3111`. If the port is already in use, a server is already running; use it.
2. Write `scripts/stapu-shoot.mjs`. Copy the browser launch block from `scripts/worlds/capture.mjs` (playwright-core, the `CHROME_PATH` fallback, a 375 by 812 viewport). Open `http://localhost:3111/dev/stapu?level=1`, wait for `[data-stapu-demo="running"]` (the first compile can take a while), then, counting from that moment, save screenshots at 2 s, 6 s, 9 s, 12 s, 16 s, 20 s, 38 s and 50 s into `Claude outputs/stapu-check/` (calibration, the first taps, the slip on the fourth tap, the switch card, leg two).
3. Open the screenshots and look at them against the quality bar in 8.8. Fix what is clearly wrong: boxes not at the feet, mirrored numerals, art under the HUD, a muddy grade, a court that reads as a diagram. **At most two rounds of fixes.**
4. Stop the dev server if you started it.

If the dev server does not boot, the browser is missing, or the script fails for any environment reason: do not debug the environment. Remove nothing, skip this step, and say so plainly in the hand-off. Never claim a look you did not see.

---

## 16 · Hand-off

End with a short message containing:

1. The files created and the files edited, one per line.
2. Anything the code made you do differently from this file, one line each.
3. The three check results from section 14, and whether section 15 ran.
4. Every new player-facing string, for approval.
5. The provisional values that need a phone trial or clinical sign-off: 6 points per clean tap, the slip thresholds, the rest-card rule (three in a row), the body regions and the "reads" sentence in the report.
6. The places to change when the landing film and the 3D demonstration arrive (section 4).
7. Two side effects to confirm: the last activity in play order (`kandi-bearers-kedarnath`) now offers Stapu Champion · Level 1 as its next activity; and the launcher's heading counts one more activity, with its "every one is … long" sentence widened to Stapu's length.
8. A phone checklist: open `/app/games/stapu-champion-l1` on an Android phone and an iPhone; stand 3 m back; check that the chalk boxes sit at the feet, that a light tap is counted, that leaving the foot down is a slip, that the leg switch is clear, and that the score card and the report open. On a laptop, `/dev/stapu?level=1` plays a scripted round without a camera, in a phone-shaped box.
9. What was not done.
