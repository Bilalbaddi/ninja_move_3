# Stapu Champion · Level 2 · The Big Court

Build prompt for Claude Code. Repo: `Kriya_ninja_move` (Next.js 14, client-only, vitest). Game id `stapu-champion-l2`.

**To run it:** keep this file in the repo at `Claude outputs/STAPU_CHAMPION_L2_THE_BIG_COURT.md`, open Claude Code at the repo root, and send:

```
Read "Claude outputs/STAPU_CHAMPION_L2_THE_BIG_COURT.md" and build it exactly as written, step by step.
```

**Needs Level 1 first.** This is a separate activity with its own route, config, engine, score and report. It reuses the shared Stapu modules that the Level 1 build created. Step 0 checks they exist. Do not build Level 3 here.

---

## 0 · How to work on this (read first)

The design is finished. Your job is to build it, not to decide it.

1. **No planning phase.** Do not enter plan mode, do not write a design document, do not audit the repo.
2. **One step at a time, in the order of section 11.** For each step: read only the files that step names, write the code, run that step's check, move on. Keep a todo list with one item per step.
3. **Everything you need is here.** When a detail is missing, copy what Stapu Level 1 does and keep going. Do not weigh alternatives.
4. **When this file and the code disagree, the code wins.** Level 1 was built by an earlier session and may have named a function or a field a little differently from this file. Use the name that exists. Adapt in the smallest way, add one line to your hand-off notes, keep going.
5. **Two strikes.** If the same check fails twice for the same reason, stop and tell me what failed and what you tried.
6. **Search and read only under `src/`, `public/` and `scripts/`.** Never read or edit `.claude/worktrees/` (an old copy of the repo); ignore any search hit inside it. Ignore the legacy folders at the repo root and every other file in `Claude outputs/` and `docs/`.
7. **Do not open these files in full.** Use Grep: `src/components/games/isotropy-flow/isotropy-flow-shell.tsx`, `src/components/games/bhangra-kickback/game-layer.tsx`, `src/components/games/nagada-duel/game-layer.tsx`, `src/styles/isotropy-flow.css`, `src/lib/isotropy/score-card-copy.ts`, `src/config/games/launcher-cards.ts`, `src/components/games/registry.ts`.
8. **Do not change Level 1.** Its behaviour, data, copy and tests stay exactly as they are. You may add to the shared Stapu modules; you may not change what they do for Level 1. Touch nothing else you were not asked to touch.
9. **Keep your messages short.**
10. **Stop and ask me only for these four blockers:**
    - Step 0 finds Level 1 missing or its tests failing.
    - `src/config/games/stapu-champion-l2.config.ts` or `src/games/stapu-champion-l2/` already exists.
    - A test of an existing activity (Level 1 included) can only pass by changing that activity's behaviour, score or copy.
    - A file this prompt tells you to copy from does not exist and has no obvious equivalent.

---

## 1 · What you are building

**Stapu Champion** is a balance activity built on stapu, the childhood hopscotch game. The player stands on one leg, hands on hips, and taps chalk boxes on the floor with the other foot.

**The story so far.** It is the summer holidays and the whole lane is playing stapu. The lane champion has challenged you. In Level 1 you warmed up on a small court.

**This level, The Big Court.** The champion draws a bigger court. The movement is the same light toe tap on the same two boxes (one out to the side, one across the front of the standing leg). The **only thing that changes is distance**: after every clean tap, that box moves further out. The player keeps going until the box is out of reach. That finds the farthest reach, to the side and across the front, for each standing leg.

**What the doctor reads from it:** farthest reach to the side and across the front as a share of leg length, for each standing leg; the gap between left and right; slips by type; and how much the standing knee, hip and trunk moved.

---

## 2 · Decisions already made (do not reopen)

| # | Decision |
|---|---|
| 1 | Game id `stapu-champion-l2`. Player-facing name `Stapu Champion · Level 2`. Level name `The Big Court`. |
| 2 | Leg order as Level 1: leg one stands on the **right** leg and taps with the **left** foot. |
| 3 | Everything about one tap is Level 1's: home, the touch, the three outcomes, the slips, the control measures, resting at home between taps, the wrong-foot cue. Only the distance policy is new. |
| 4 | Each box starts at `0.50 LL` and grows `0.10 LL` per clean tap. A missed or slipped attempt offers the same distance once more. Two failures in a row at one distance close that box for that leg. Tops: side `1.20 LL`, cross `1.00 LL`. A clean tap at the top also closes the box. |
| 5 | The court must fit the screen. Where the camera cannot show a box, the top is lowered to what fits, and the report says so. |
| 6 | The player's farthest clean reach is remembered on this device, so the friends can cheer when it is beaten. |
| 7 | A clean Level 2 run is recorded on this device. Level 3 will read it. This level only writes the record. |
| 8 | No clock is shown. Nothing rewards speed. Silent cap: 270 seconds on the play clock. The config's `durationSeconds: 180` is only the typical length printed on cards. |
| 9 | The score is local, through the Ten Worlds spine: **6 points per reach step**, ceiling 120, no bonus. Provisional. |
| 10 | Flow, placeholders, canvas crop and report rules: the same as Level 1. `sortOrder: 202`. Not in `PLAY_ORDER`. |

---

## 3 · Repo rules that apply here

- Do not commit, push, branch or tag. Never `git add .`.
- Client-only. No server code, no API route, no database, no new dependency.
- Never show a made-up, default or placeholder number. A value the run did not produce is absent from raw data and reads "Not measured this run".
- TypeScript strict, no `any` beyond the two MediaPipe lines the layer already carries. No emoji in source.
- Player-facing copy uses performance language. No clinical or injury claim.
- Tests live beside their source as `*.test.ts`.
- All Stapu sound goes through `src/lib/stapu/stapu-audio.ts`. One message on screen at a time. A framing problem is a pause, never a penalty.
- Do not change the shell, `PLAY_ORDER`, any shared non-Stapu component, or the scoring, copy or behaviour of any existing activity.

---

## 4 · The flow: the same as Level 1

Same nine stages, same components, nothing added: poster, intake, instruction cards, camera permission, calibration, 3-2-1, the round, score card, detailed report. The shell does all of it for a config with `usesIsotropySetup: true`.

- **Landing and "how it works" backdrops stay black placeholders.** Use the existing file `/games/stapu-champion/placeholder-black.svg` for `isotropySetup.poster.heroImage` (`heroFit: 'cover'`) and for the `INTRO_MEDIA['stapu-champion-l2']` poster, with no `video`. Do not add Stapu to `SCENES` in `src/components/games/shared/instruction-scene/settings.ts`.
- Calibration: the shared Stapu gate, unchanged, inside `CalibrationOverlay`.
- The line under the 3-2-1: `Reach a little further each time.` Pass it as the calibration engine's `countdownLine` option. If Level 1 built the line in as a fixed string, add that optional argument with Level 1's line as its default.

---

## 5 · What the shared modules already do (do not rebuild)

Level 1 created these. Read them in step 0 and use them as they are.

| File | What it gives you |
|---|---|
| `src/lib/stapu/stapu-geometry.ts` | `visibleFrame`, the unit conversion, leg length `LL`, shoulder width `SW`, the signed gap `g` (positive on the free leg's own side, negative across), the floor-level test, the court-room test, smoothing, the ankle-swap guard |
| `src/lib/stapu/stapu-calibration.ts` | The gate: whole body, distance, room for the court, standing tall, hands on hips; then the 3-2-1. Hands the engine `LL`, `SW`, floor lines, hand baselines |
| `src/lib/stapu/stapu-slips.ts` | Foot put down, hop, standing foot moved, hands off hips, reached for support. Once per type per attempt |
| `src/lib/stapu/stapu-control.ts` | Knee wobble, hip drop, trunk lean, per attempt and per leg |
| `src/lib/stapu/stapu-taps.ts` | The tap court and the attempt state machine. It takes a **distance policy**. Level 1 passes a fixed one |
| `src/lib/stapu/stapu-fx.ts`, `stapu-palette.ts` | The chalk court, stone, puff, smudge and countdown on the canvas; the colours |
| `src/lib/stapu/stapu-audio.ts`, `stapu-hud.ts` | Cues, speech, the HUD state, the HUD mapping and the messages |
| `src/lib/stapu/stapu-report.ts` | `stapuTakeaway(level, raw)` and `stapuMeasuredRows(level, raw)`, with a branch per level |
| `src/lib/stapu/stapu-test-body.ts` | `stapuBody(pose)` for tests and `stapuDemoFrame(level, tMs)` for the preview page |
| `src/components/games/shared/stapu-lane.tsx` | The scenery: light, flags, slate, friends. It has a `scene` prop; only `afternoon` is drawn so far |
| `src/components/games/shared/stapu-report-view.tsx` | The report view the registry needs, for any Stapu game id |
| `src/app/dev/stapu/page.tsx` and its client component | The development preview at `/dev/stapu?level=` |

The rules those modules enforce, so you do not have to rediscover them:
- Every timer reads the **play clock** (`clock.nowMs() - heldMs`). A pause or a hold freezes everything at once.
- The round **holds** (no counting, no clock) while tracking is unsure, the player is too far, or the court does not fit the visible frame.
- The canvas is `object-cover` like the video, and the engines are told the visible frame, so the boxes sit at the player's real feet.
- Slips count only during an attempt. Support touches are counted, never scored.
- In raw data a leg is named by the leg the player was **standing on**: `standRight…`, `standLeft…`.

---

## 6 · The round

### 6.1 One tap

Exactly Level 1's attempt: the box lights when the free foot is home; the player lifts, reaches, taps lightly at floor level, and comes home; the outcome is **clean**, **slipped** or **missed**. A touch counts from the box's near edge (`d - 0.10 LL`) outward; reaching past the box still counts. The free foot may rest at home between taps. Cue at 6 s with no reach, missed at 12 s. Wrong foot: "Other foot.", nothing counted. The cue that names the standing leg at the start of each leg, and the rest card after three slipped or supported attempts in a row, are Level 1's, unchanged.

### 6.2 The growing court (the new part)

Build it as a pure distance policy, `src/lib/stapu/stapu-staircase.ts`, that plugs into `stapu-taps.ts`.

For each leg there are two boxes, **side** and **cross**, each with its own distance `d`:

- Start: `d = 0.50 LL`.
- After a **clean** tap: `d` grows by `0.10 LL`, and one **reach step** is counted for that box.
- After a **missed** or **slipped** attempt: the same `d` is offered once more. A second failure in a row at that `d` **closes** the box for this leg. (A slipped attempt is both a staircase failure and a slip.)
- Top: side `1.20 LL`, cross `1.00 LL`. A clean tap at the top closes the box.
- Attempts alternate side, cross, side, cross. When one box has closed, the other carries on alone.
- The leg ends when both boxes have closed. Then the switch card (as Level 1: 6 s, "Leg one done", "Now stand on your left leg", "Move your chair to your other side", no gems), then leg two the same way.
- The round ends when leg two's boxes have closed, or at 270 s on the play clock, filing what was done.
- Record the peak `|g|` of every clean tap. A box's reach is the peak of its farthest **clean** tap.

With no frame limit a leg offers at most 8 side steps (0.5 to 1.2) and 6 cross steps (0.5 to 1.0): 14 a leg, **28 in all**.

### 6.3 The court must fit the screen

- Calibration uses Level 1's court-room rule unchanged (`0.75 LL` on each side of the hip mid-point inside the visible frame). That makes the first side box fit. It does not promise more.
- At the start of each leg, work out each box's **frame top**: the largest multiple of `0.10 LL` at which the whole box (its far edge, `d + 0.10 LL`) is still inside the visible frame with the 3% margin, measured from the planted standing ankle. The top offered is the smaller of the nominal top and the frame top.
- Never light or draw a box that is not fully on screen.
- If any top was lowered, save `cappedByFrame: 1`. If the player cleared a lowered top, save `clearedFrameCap: 1`.
- If a box's frame top is below `0.50` at the start of a leg (even the first box does not fit), or the player drifts so the current box no longer fits, the round holds with "Step back to the middle." (the shared court-room message) until it fits.

### 6.4 Spoken lines

Leg one: "The champion draws a bigger court. Stand on your right leg. Tap with your left foot." After the first clean tap of each leg: "Further out." Leg two: "Swap legs. Stand on your left leg. Tap with your right foot." End: "Well done. Your results are ready."

---

## 7 · The screen: the lane at golden hour

Same place as Level 1, later in the day. The court visibly grows.

### 7.1 Scenery: add the `golden` scene to `StapuLane`

Keep Level 1's layout, positions and behaviour. For `scene="golden"`:

- **Light:** longer and warmer. The amber rises from the bottom 40% (`rgba(245,185,58,0.20)` to clear), with a thin terracotta glow along the kerb. Still never more than 8% opacity over the middle of the screen.
- **Friends:** three. Two on the bottom left as in Level 1, and one on the bottom right beside the kite.
- **The champion:** a slightly taller figure standing just left of the slate (about x 196 to 229, y 108 to 188 on the 375 by 812 reference, anchored top and right with the slate), arms folded, in terracotta with a marigold rim light. No face. He nods once when a box closes (a new prop, `nodKey`).
- **Slate:** title `The Big Court`. The player's row counts reach steps; the champion's row is full at 28. Scale the strokes so the champion's full row always fits the slate's width.

Do not change how the `afternoon` scene looks.

### 7.2 Floor: the court grows

Add to `stapu-fx.ts` (new functions; do not change the Level 1 drawing):

- When a box moves out, the **new box is chalked stroke by stroke** over 300 ms at the new distance, and the old box fades to a pale outline (25% alpha). The cleared boxes stay behind as a trail, so the court is visibly bigger than it was.
- Each box carries its step numeral in chalk (1 upward). Numerals are flipped back so they read correctly on the mirrored canvas.
- A box closing is quiet and kind: the lit box dims, the stone slides home. No failure sound, no red.
- **Your best mark.** When a stored best exists for this standing leg and box (7.3), draw a short chalk line across the court at that distance with the small chalk word `best`. No record, no line. Never a default.

### 7.3 The stored best (the PDF's "friends cheer when I beat my own farthest reach")

Create `src/lib/stapu/stapu-best.ts`: `readStapuBest()` and `writeStapuBest(best)`, one `localStorage` record under the key `kriya.stapu.best.v1`, shaped `{ left: { side, cross }, right: { side, cross } }` with whole percentages keyed by **standing** leg, any of them absent. Read and write inside `try/catch`. A missing, corrupt or blocked store reads as "no record" and never throws. Also export two pure helpers: `mergeStapuBest(stored, run)`, which keeps the larger of each of the four values and leaves an absent one absent, and `bestFor(best, leg, box)`, which returns the stored percentage or `null`.

- The layer reads the record before the round and passes it to the engine in `startGame`. The engine never touches `localStorage`.
- **Friends cheer** the first time, per leg and per box, that a clean tap lands beyond the stored best. On a first-ever run there is nothing to beat, so they cheer once when each box closes with a reach recorded.
- When the round ends, the layer writes back `mergeStapuBest(stored, run)`.
- In demo mode (the preview page) the layer reads no stored best and writes nothing: no stored best and no clean-run record. A scripted run must never become the player's record.

### 7.4 HUD and markers

- `ActivityHud`: `remainMs={null}`, `score={null}`, the leg as phase dots (label `Left foot` or `Right foot`), `tally={{ value: reachSteps, total: null, label: 'boxes' }}`, the `Slip` chip.
- Messages and cues as Level 1, plus the spoken "Further out."

| PDF marker | On screen |
|---|---|
| The stone slides into the box with a chalk puff on a clean tap | As Level 1, then the next box is chalked further out |
| My score sits beside the champion's on a chalk scoreboard | The slate: reach steps against the champion's 28 |
| Lane friends cheer when I beat my own farthest reach | 7.3 |
| The chalk line smudges when I slip | As Level 1 |

Quality bar: the court must read as growing, the trail of cleared boxes must stay tidy, the `best` line must be readable, and nothing may be drawn off screen or under HUD text.

---

## 8 · Raw data and the score

`RawGameData` in `src/games/stapu-champion-l2/types.ts`. A measure the run did not produce is an optional field left out, never `0`.

```
gameId: 'stapu-champion-l2'
level: 2
elapsedSec                    seconds on the PLAY clock, one decimal, never above 270
attempts, missed
reachSteps                    clean taps, which is also the distances cleared, all four boxes together, 0-28
standRightSideSteps, standRightCrossSteps, standLeftSideSteps, standLeftCrossSteps
standRightSideReachPct?, standRightCrossReachPct?, standLeftSideReachPct?, standLeftCrossReachPct?
                              peak |g| of the farthest CLEAN tap, whole % of LL; left out when that box had no clean tap
reachCapSidePct, reachCapCrossPct    the lowest top offered on either leg (120 and 100 unless the frame lowered it)
cappedByFrame                 1 or 0
clearedFrameCap               1 or 0
slips, standRightSlips, standLeftSlips
slipFootDown, slipHop, slipStandMoved, slipHandsOff
supportTouches
standRightKneeWobblePct?, standLeftKneeWobblePct?, standRightHipDropPct?, standLeftHipDropPct?, standRightTrunkLeanPct?, standLeftTrunkLeanPct?
legsCompleted                 0, 1 or 2
restBreaks
cleanRun                      1 when both legs finished with no slips and no support touches; else 0
heldMs, pauseCount, pausedTotalMs
baseScore                     Math.min(120, reachSteps * 6)
bonusScore                    0
slipLog: [{ t, type, leg, attempt }]
```

- `scoring.ts`: `computeStapuL2Score(raw, age)` through `computeTenWorldsScore`, as Level 1's does. Above the points constant: "Provisional, uncalibrated. To be confirmed by the clinical owner against published Star Excursion Balance Test norms."
- The layer's `onComplete`: `rawScore = Math.min(100, Math.round(reachSteps / 28 * 100))`, `duration = Math.round(elapsedSec)`.

**The clean-run record.** Create `src/lib/stapu/stapu-lock.ts` with `recordCleanRun(gameId: string): void` and `hasCleanRun(gameId: string): boolean`, using `localStorage` key `kriya.cleanRun.v1.<gameId>` inside `try/catch` (a blocked store means "no record"). In this level's `finishGame`, when `rawData.cleanRun === 1` and the layer is not in demo mode, call `recordCleanRun('stapu-champion-l2')`. Level 3 will read it. Build nothing else for the lock here. A chair touch does not lower the score, but it does keep the run from being "clean": Level 3 is a hop, and it opens only for a player who managed this level without the chair.

---

## 9 · Score card and report

### 9.1 Score card

Add a `'stapu-champion-l2'` entry to `ADAPTERS` in `src/lib/isotropy/five-score-card.ts`, in the shape of Level 1's: `eventNoun: 'reaches'`, `score` through `computeStapuL2Score`, `takeaway: (raw) => stapuTakeaway(2, raw)`.

Add the Level 2 branch to `stapuTakeaway` in `src/lib/stapu/stapu-report.ts`. Let `best` be the larger of the two legs' side reach.

- Headline: `${reachSteps} boxes cleared`.
- Stat: `{ value: '82%', label: 'Farthest reach', note: 'Of leg length, to the side', tone: 'good' when no slips else 'watch' }`. When no side reach was measured the stat is `null`.
- Tip, first that applies: the most frequent slip (Level 1's slip tips) · no slips but a support touch: `Next time, try it without the chair.` · the two legs' side reach more than 10% apart: `Your left leg reached less. Start on it next time.` (or right) · clean run: `Level 3 is the real stapu: you hop.` · otherwise `Reach a little further each tap.`

### 9.2 Detailed report

In `src/lib/isotropy/five-report-model.ts` add the `FIVE_REPORT_ENTRIES` entry (the same `ht` and `sidesNote` as Level 1; `reads: 'How far your free foot can reach to the side and across the front while your standing leg stays steady, each leg on its own.'`) and the case `case 'stapu-champion-l2': return stapuMeasuredRows(2, raw);`.

Add the Level 2 branch to `stapuMeasuredRows`. Rows in this order, every label unique:

| Label | Value |
|---|---|
| `Side reach · left leg` | `82% of leg length`, or `Not measured this run` when that box had no clean tap |
| `Side reach · right leg` | the same |
| `Cross reach · left leg` | the same |
| `Cross reach · right leg` | the same |
| `Left and right` | From the two side reaches. Gap over 10%: `12% less to the side on the left leg` (or right). Otherwise `Within 6% of each other` with the real number. Either side missing: `Not measured this run`. If the side reaches are within 10% but the cross reaches are more than 10% apart, report the cross gap instead: `15% less across the front on the right leg` |
| `Boxes cleared` | `reachSteps` |
| `Court` | Not capped: `Full court`. Capped: `Limited by the camera view`. Capped and cleared: `You cleared every box the camera could fit.` |
| `Foot put down` | the count |
| `Hopped` | the count |
| `Standing foot moved` | the count |
| `Hands left hips` | the count |
| `Reached for support` | the count |
| `Knee wobble (left · right)` | as Level 1 writes it |
| `Hip drop (left · right)` | as Level 1 writes it |
| `Trunk lean (left · right)` | as Level 1 writes it |

Nothing ever shows `0%` for a reach that was not measured. No degree sign, no milliseconds.

### 9.3 The registry's report view

`src/components/games/stapu-champion-l2/report-view.tsx`: a few lines that pass `gameId="stapu-champion-l2"` to the shared `StapuReportView`.

---

## 10 · Copy to use exactly

**Config** (`src/config/games/stapu-champion-l2.config.ts`, `export const stapuChampionL2Config`, the same shape as Level 1's):

- `id: 'stapu-champion-l2'` · `name: 'Stapu Champion · Level 2'` · `category: 'balance'` · `difficulty: 2` · `durationSeconds: 180` · `isKriya360: false` · `isVisible: true` · `isNewGame: true` · `usesIsotropySetup: true` · `sortOrder: 202`
- `description`: `Stand on one leg and tap chalk boxes that move further out after every clean tap. It finds your farthest reach on each leg.`
- `isotropySetup.poster`: the placeholder, `heroFit: 'cover'`, `hook`: `The champion draws a bigger court. Every clean tap pushes the box further out. Keep reaching until the chalk is out of range, and you have found your farthest reach.`, `ctaLabel: 'Enter the Big Court'`
- `isotropySetup.briefing`: `runLabel: 'ONE RUN · ABOUT 3 MINUTES'`, `sceneImage` the placeholder, `sceneCaption`: `The same lane at golden hour, with a bigger court chalked on the ground.`, `doTiles: ['REACH THE CHALK BOX', 'STAND ON ONE LEG']`, `movementSentence`: `Stand on one leg with your hands on your hips and tap the glowing box with your other foot. Every clean tap moves it further out.`, `outcomeLine`: `You get a Balance score and a Muscle Age for this run.`, `ctaLabel: 'Continue'`
- `isotropySetup.levelCard`: `cardImage` the placeholder, `storyLine`: `Every clean tap moves the box further out, on your right leg and then your left.`, `tags`: `ABOUT 3 MINUTES` · `THE COURT GROWS` · `RIGHT LEG, THEN LEFT`
- `basicInfo`: `tagline` the poster hook; `durationLabel: 'About 3 minutes'`; `outcome`, `heroImage`, `highlights`, `posture` as Level 1.
- `detailedInstructions.title`: `Stapu Champion · Level 2 — The Big Court`; `subtitle`: `Reach your free foot a little further after every clean tap.`
- `quickSteps`: Level 1's first three steps, then `Stand on your right leg and tap the glowing box lightly with your left foot, then bring the foot back.` · `After every clean tap the box moves further out. Two misses in a row close that box.` · `When both boxes have closed, swap legs.`
- `safetyNotice`: `Keep a chair back within arm's reach, a little behind you. Stop if anything feels sore.`
- `instructions`, `calibration`, `scoring`: as Level 1, with this level's quick steps.

**Intro media, palette:** the same values as Level 1, under the key `'stapu-champion-l2'`.

**Instruction deck** (a `TeachingDeck` constant and a `DECKS` entry). No digit other than the round length.

| Id | Eyebrow | Headline | Detail | Motion |
|---|---|---|---|---|
| `reach` | `How it works` | `Reach for the glowing box` | `Stand on one leg, hands on hips. A light toe tap with your other foot, then foot back.` | `reach` |
| `grows` | `What changes` | `The court grows` | `Every clean tap moves that box further out. Two misses in a row close it.` | `tap` |
| `setup` | `Where you stand` | `Three metres back` | `Whole body in view, with room on both sides. Keep a chair back within reach, on your tapping-foot side.` | `approach` |
| `swap` | `Halfway` | `Then swap legs` | `When both boxes have closed on your right leg, the same on your left.` | `clock` |

`lengthHeadline: 'About 180 seconds'` · `lengthDetail: 'No clock runs. Keep going until you cannot reach. It starts on its own once you are in frame.'` · `reads: 'How far your free foot can reach while your standing leg stays steady.'`

---

## 11 · Build steps

**Existing non-Stapu files you edit (these eight, nothing else), each beside Level 1's entry:**
`src/config/games/index.ts` · `src/config/isotropy/intro-media.ts` · `src/config/isotropy/instruction-deck.ts` · `src/config/games/palette.ts` · `src/components/games/registry.ts` · `src/lib/isotropy/five-score-card.ts` · `src/lib/isotropy/five-report-model.ts` · `src/app/page.tsx` (add `'stapu-champion-l2'` to `DEMO_VISIBLE_GAMES` after Level 1's id).

### Step 0 · Check Level 1 and set up

- If `node_modules` is missing, run `npm install`.
- Confirm these exist: every file in the table of section 5, `src/games/stapu-champion-l1/activity.ts`, `src/components/games/stapu-champion-l1/game-layer.tsx`, `src/config/games/stapu-champion-l1.config.ts`. If any is missing: blocker.
- Check that `src/config/games/stapu-champion-l2.config.ts` and `src/games/stapu-champion-l2/` do not exist (else: blocker). Level 1's shared modules may already mention this id; that is fine.
- Run `npx tsc --noEmit` and `npx vitest run` once. Save the number of type errors and the failing test names as the baseline. If any Stapu test is failing: blocker.
- Read, to learn the real names: `src/lib/stapu/stapu-taps.ts`, `src/games/stapu-champion-l1/activity.ts`, `src/games/stapu-champion-l1/types.ts`, `src/components/games/stapu-champion-l1/game-layer.tsx`, `src/lib/stapu/stapu-report.ts`, `src/components/games/shared/stapu-lane.tsx`. Skim `stapu-fx.ts`, `stapu-hud.ts` and `stapu-test-body.ts` for their exports only.

### Step 1 · Config and pre-game wiring

Create the config (section 10). Make the edits to `index.ts`, `intro-media.ts`, `instruction-deck.ts` and `palette.ts`.

Check: `npx tsc --noEmit`.

### Step 2 · The staircase, the stored best, the record

Create `src/lib/stapu/stapu-staircase.ts` (6.2, 6.3) as a pure class with no DOM and no clock of its own. Create `src/lib/stapu/stapu-best.ts` (7.3) and `src/lib/stapu/stapu-lock.ts` (section 8).

Check: the pure tests of 12.1.

### Step 3 · The golden scene and the growing court

Build 7.1 and 7.2 first, so the layer can use them: the `golden` scene and the `nodKey` prop in `StapuLane`, and the new drawing functions in `stapu-fx.ts` (the chalked-in box, the faded trail, the step numerals, the `best` line).

Check: `npx tsc --noEmit`.

### Step 4 · The engine and the layer

Create `src/games/stapu-champion-l2/` (the same six files as Level 1) and `src/components/games/stapu-champion-l2/game-layer.tsx` and `report-view.tsx`, by copying Level 1's and changing only what this level changes: the ids and names, the staircase policy, the leg-end rule, the 270 s cap, the raw data of section 8, the stored best passed into `startGame`, `scene="golden"`, `nodKey`, the HUD tally, the countdown line, the demo frames (`stapuDemoFrame(2, …)`), and the two writes in `finishGame` (stored best, clean-run record). If a piece of Level 1's engine is needed by both, move it into a shared Stapu module rather than copying it twice, without changing what Level 1 does.

Add the registry entry.

Add the Level 2 script to `stapuDemoFrame`: stand still for 5 s; then twelve 3-second slots with the left foot, reaching these boxes at these gaps (in `LL`): side 0.45, cross 0.45, side 0.55, cross 0.55, side 0.65, cross 0.65, side 0.75, cross 0.65, side 0.85, cross 0.65, side 0.85, side 0.85; stand still for 8 s; the same twelve slots with the right foot; then stand still. Each reach touches the floor for 150 ms and lifts again. (That body clears five side boxes and three cross boxes on each leg, then misses twice at each next distance, with no slip.) Make the preview page load this level's layer for `?level=2`.

Check: `npx tsc --noEmit` and the engine tests of 12.2.

### Step 5 · Score card and report

Build section 9 and the edits to `five-score-card.ts` and `five-report-model.ts`.

Check: the tests of 12.3.

### Step 6 · Launcher

`src/app/page.tsx`: add `'stapu-champion-l2'` to `DEMO_VISIBLE_GAMES` after `'stapu-champion-l1'`.

Check: the wiring tests of 12.4.

### Step 7 · Full check, then the look

Run section 13. Then section 14, once.

### Step 8 · Hand-off (section 15)

---

## 12 · Tests

Drive the real engine with the synthetic body and a hand-cranked clock, reusing the harness of `src/games/stapu-champion-l1/activity.test.ts`.

### 12.1 Pure — `src/lib/stapu/stapu-staircase.test.ts`, `stapu-best.test.ts`, `stapu-lock.test.ts`

- Clean, clean, clean: the distance goes 0.5, 0.6, 0.7 and three steps are counted.
- One miss then a clean tap at the same distance: the box stays open and grows.
- Two misses in a row: the box closes; the other box carries on alone.
- A slipped attempt counts as a staircase failure.
- A clean tap at the top closes the box.
- A frame top below the nominal top: the lower one is offered, `cappedByFrame` is 1, and clearing it sets `clearedFrameCap`.
- Stored best: `readStapuBest` gives "no record" when the store is empty, corrupt or blocked, and never throws; a written record reads back the same; `mergeStapuBest` keeps the larger of each value and leaves an absent one absent; `bestFor` returns `null` where nothing is stored.
- `hasCleanRun` is false with no record, true after `recordCleanRun`, false when storage throws.

### 12.2 Engine — `src/games/stapu-champion-l2/activity.test.ts`

1. A body that can reach 0.85 to the side and 0.65 across on both legs: side steps 5 a leg (clean at 0.5 to 0.9, whose near edges are 0.4 to 0.8; the 1.0 box, near edge 0.9, is out of reach and closes after two misses), cross steps 3 a leg (0.5 to 0.7), `reachSteps: 16`, `baseScore: 96`, side reach about 85 and cross reach about 65 on both legs, no slips, `cleanRun: 1`.
2. A box that never had a clean tap: its `…ReachPct` key is absent.
3. A slip on one attempt: `slips: 1`, `cleanRun: 0`, and that distance is offered again.
4. A narrow visible frame: tops lowered, `cappedByFrame: 1`, no box is lit outside the frame.
5. Pause and resume, and a framing hold, in the middle of an attempt: the same outcome as without them.
6. The 270 s cap files what was done with `legsCompleted` under 2.
7. Every number in the raw data is finite.
8. With a stored best of 60 for the right leg's side box: `cheerKey` changes once, when a clean tap first passes 60, and not before. With no stored best: it changes once when each box closes with a reach recorded.
9. A leg whose first cross box does not fit the visible frame: the round holds with the court-room message and lights nothing.
10. Level 1's engine test file still passes untouched.

### 12.3 Card and report — add cases to `src/lib/stapu/stapu-report.test.ts`

Fixtures defined in the test file: a full clean run; a run with a 20% side gap; a run where one cross box was never reached; a frame-capped run that cleared its top.

- The takeaway of 9.1 for each. A run with no side reach has `stat: null`.
- The rows of 9.2: fifteen rows, every label unique. The gap run names the leg that reached less. The unreached box reads `Not measured this run` and nothing shows `0%`. The capped run's `Court` row reads `You cleared every box the camera could fit.`
- `scoreCardInputsFor` gives a score for the clean run and `score: null` for a run with no reach step. If importing `five-score-card.ts` into a test fails because of another activity's module, drop this one assertion, test `computeStapu…Score` directly instead, and say so in the hand-off.

### 12.4 Wiring — add cases to `src/config/games/stapu-champion.test.ts`

- The Level 2 config is registered and visible; `buildActivityDeck('stapu-champion-l2')` does not throw and returns six cards.
- `introMediaFor('stapu-champion-l2')` has no `video`.
- `nextActivity(VISIBLE_GAME_CONFIGS, 'stapu-champion-l1')` is the Level 2 config. That is intended: Level 1's score card now offers Level 2.
- Source text: `registry.ts` and `src/app/page.tsx` contain `'stapu-champion-l2'`; the Level 2 layer contains `scene="golden"` and `recordCleanRun`.

---

## 13 · Done means

```
npx tsc --noEmit
npx vitest run
npm run build
```

No new type error against the baseline; every new test passes; the only failures are the ones in your step 0 baseline. `npm run build` once: fix a failure in a file you created or edited; report, and do not fix, a failure in a file you did not touch.

---

## 14 · A look, once (time-boxed)

If `scripts/stapu-shoot.mjs` exists from Level 1: start `npx next dev -p 3111` in the background (or use the server already on that port), give the script a `--level` argument if it has none, and capture `/dev/stapu?level=2` at 2 s, 8 s, 14 s, 20 s, 26 s, 32 s, 40 s and 46 s (counted from the demo marker, as the script already does) into `Claude outputs/stapu-check/level-2/`. Open the screenshots and check them against the quality bar in 7.4. Fix what is clearly wrong, in at most two rounds. Stop the server if you started it.

If the script does not exist, or anything fails for an environment reason: skip this step and say so. Do not debug the environment. Never claim a look you did not see.

---

## 15 · Hand-off

A short message with:

1. Files created and files edited, one per line.
2. Anything the code made you do differently from this file, one line each (including any name that differed from section 5).
3. The check results of section 13, and whether section 14 ran.
4. Every new player-facing string, for approval.
5. The provisional values: 6 points per reach step, the staircase tops, the frame-top rule. The stored best and the clean-run record live on the device only. One decision to confirm: a run with a chair touch is not "clean", so it does not open Level 3.
6. A phone checklist: open `/app/games/stapu-champion-l2`; stand 3 m back; check that each clean tap moves the box out, that two misses close a box, that the trail of boxes stays at the feet, that a second run shows the `best` line and the friends cheer when it is beaten, and that the report shows the two reaches per leg. On a laptop, `/dev/stapu?level=2` plays a scripted round without a camera.
7. What was not done.
