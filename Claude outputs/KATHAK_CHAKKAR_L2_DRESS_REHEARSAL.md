# Kathak Chakkar · Level 2 · Dress Rehearsal

A build prompt for Claude Code. Repo: `Kriya_ninja_move` (Next.js 14, client-only, vitest). Game id `kathak-chakkar-l2`.

**How to run it.** Keep this file in the repo at `Claude outputs/KATHAK_CHAKKAR_L2_DRESS_REHEARSAL.md`. Open Claude Code at the repo root and send this one line:

> Read "Claude outputs/KATHAK_CHAKKAR_L2_DRESS_REHEARSAL.md" and build it exactly as written, step by step.

**Level 1 must be built first.** This is a separate activity with its own route, config, engine, score and report. It reuses the shared Kathak modules the Level 1 build created; step 0 checks that they exist. Do not build Level 3 here.

This prompt is written in plain English on purpose. It contains no code. Turn the rules into code yourself, following the files it tells you to read.

---

## 0 · How to work on this (read this first)

The design is finished. Your job is to build it, not to redesign it.

1. **No planning phase.** Do not enter plan mode, do not write a design document, do not audit the repo.
2. **One step at a time, in the order of section 12.** For each step, read only the files that step names, write the code, run that step's check, move on. Keep a todo list with one item per step.
3. **Everything you need is here.** When a small detail is missing, copy what Kathak Chakkar Level 1 does and keep going. Do not weigh alternatives.
4. **When this file and the code disagree, the code wins.** Level 1 was built by an earlier session and may have named a function or a field a little differently. Use the name that exists. Adapt in the smallest way, write one line about it in your hand-off notes, keep going.
5. **Two strikes.** If the same check fails twice for the same reason, stop and tell me what failed and what you tried.
6. **Search and read only under `src/`, `public/` and `scripts/`.** Never read or edit `.claude/worktrees/` (an old copy of the repo); ignore every search hit inside it. Ignore the legacy folders at the repo root and every other file in `Claude outputs/` and `docs/`.
7. **Do not open these large files in full.** Use Grep: `src/components/games/isotropy-flow/isotropy-flow-shell.tsx`, `src/components/games/bhangra-kickback/game-layer.tsx`, `src/components/games/nagada-duel/game-layer.tsx`, `src/styles/isotropy-flow.css`, `src/lib/isotropy/score-card-copy.ts`, `src/config/games/launcher-cards.ts`, `src/components/games/registry.ts`.
8. **Do not change Level 1.** Its behaviour, data, copy and tests stay exactly as they are. You may add to the shared Kathak modules; you may not change what they do for Level 1. Do not import from or change any Stapu Champion file. Touch nothing else you were not asked to touch.
9. **Keep your messages short.**
10. **Stop and ask me only for these four blockers:**
    - Step 0 finds Level 1 missing, or its tests failing.
    - `src/config/games/kathak-chakkar-l2.config.ts` or `src/games/kathak-chakkar-l2/` already exists.
    - A test of an existing activity (Level 1 included) can only pass by changing that activity's behaviour, score or copy.
    - A file this prompt tells you to copy from does not exist and has no obvious equivalent.

---

## 1 · What you are building

**Kathak Chakkar: the stillness after the spin.** The player turns on the spot and then stands perfectly still, like a Kathak dancer finishing a spin.

**The story so far.** "I have joined a Kathak class in Lucknow. My teacher says: Anyone can spin. A dancer is known by the stillness after." In the First Lesson the player learned the half turn in the classroom.

**This level: Dress Rehearsal.** Story moment: **ankle bells on, the teacher watching closely.** What changes: a **full turn** (360 degrees), finishing **facing the camera**. One main thing changes from Level 1, the size of the turn, so if this level goes wrong the doctor knows what caused it.

**How it is performed** (unchanged from Level 1 apart from the turn): phone upright about 3 metres away; a clear circle of floor about 1 metre wide; a chair back within reach. The player stands facing the camera with arms relaxed for the camera check. The tabla plays a short count; all cues are by sound. On the cue the player turns on the spot in the direction called out, in small steps at a comfortable speed, all the way round until facing the phone again. When the tabla stops, they bring the feet together, join the hands at the chest, and hold still for 3 seconds. A lamp lights for each steady finish. Three turns start to the left and three to the right, with a 10-second rest between them. A stumble is counted for extra steps after stopping, a step sideways, stopping mid-turn, or touching the support.

**Safety, from the source document.** Turns are slow and never rewarded for speed. The activity pauses if the player reports dizziness. Anyone with active vertigo performs this only when a clinician has cleared it. Harder levels open only after a clean earlier level: this level opens only after a clean First Lesson on this device.

**What the doctor reads:** turn time for each direction, steps used to turn, settling time, left turn against right turn, and stumbles by type with how far into the turn they first appear.

---

## 2 · Decisions already made (do not reopen)

| # | Decision |
|---|---|
| 1 | Game id `kathak-chakkar-l2`. Player-facing name `Kathak Chakkar · Level 2`. Level name `Dress Rehearsal`. |
| 2 | Six full turns, alternating and starting to the left, as in Level 1. **No return half turn**: a full turn already ends facing the camera. |
| 3 | Everything about calling, turning, stopping, settling, stumbles, rests, voiding an interrupted turn and the dizziness pause is Level 1's, unchanged. The tabla still tells the player when to stop: its closing stroke sounds the moment the player has come all the way round. |
| 4 | Because this level finishes **facing the camera**, the camera can now see whether the hands are joined at the chest. That is **recorded and reported** (section 6.3), but it never changes the finish, the lamp or the score: the document's rule is one change per level, and here the change is the turn. |
| 5 | **The lock.** This level opens only when this device holds a clean Level 1 record. Outside production, the URL parameter `unlock` set to 1 opens it for testing. A clean Level 2 is recorded too, for Level 3. |
| 6 | Score: 20 points per steady finish, 8 for a turn finished with no stumble but not steady in time, 2 for a turn finished with a stumble, nothing for a turn not finished; at most 120; no bonus; provisional. |
| 7 | No countdown clock. Silent cap: 480 seconds on the round clock, not counting dizziness and safety pauses. `durationSeconds: 180` (about three minutes, a calm run) is only the typical length printed on cards. |
| 8 | Flow, placeholders, canvas crop and report rules: the same as Level 1. `sortOrder: 212`. Not in `PLAY_ORDER`. |

---

## 3 · Repo rules that apply here

- Do not commit, push, branch or tag.
- Client-only: no server code, no API route, no database, no new dependency.
- Never show a made-up, default or placeholder number. A value the run did not produce is left out of the raw data and reads "Not measured this run".
- TypeScript strict, no `any` beyond the two MediaPipe lines the layer already carries. No emoji in source.
- Player-facing copy uses performance language. No clinical or injury claim.
- Tests live beside their source.
- All Kathak sound goes through `src/lib/kathak/kathak-audio.ts`, synthesised, with no audio file. One message on screen at a time. A framing problem is never a penalty.
- Do not change the shell, `PLAY_ORDER`, any shared non-Kathak component, or the scoring, copy or behaviour of any existing activity.

---

## 4 · The flow: the same as Level 1, with a lock in front

Same stages, same components: poster, intake, instruction cards, camera permission, calibration, 3-2-1, the story moment and the round, score card, detailed report. The shell does all of it for a config with `usesIsotropySetup: true`. One thing is added in front: the **lock screen** (section 9), which a player sees instead of the poster until this level is open.

- **The landing and "how it works" backdrops stay black placeholders.** Use the existing `/games/kathak-chakkar/placeholder-black.svg` for the poster's hero image (fit `cover`) and for this level's `INTRO_MEDIA` poster, with no video. Do not add Kathak to `SCENES`.
- Calibration: the shared Kathak gate, unchanged, inside `CalibrationOverlay`.
- The line under the 3, 2, 1: `Ankle bells on. Listen for the tabla.` Pass it as the calibration engine's line option.

---

## 5 · What the shared modules already do (do not rebuild)

Level 1 created these. Read them in step 0 and use them as they are.

| File | What it gives you |
|---|---|
| `src/lib/kathak/kathak-geometry.ts` | the visible frame, the unit conversion, leg length `LL`, shoulder width `SW0`, hip width, trunk, mid-points, the floor line and the lifted test, smoothing, the unsure test |
| `src/lib/kathak/kathak-calibration.ts` | the gate and the 3, 2, 1, with the line option |
| `src/lib/kathak/kathak-turn.ts` | the turn tracker: the shoulder-width signal, quarters, the face reading, turn start, direction from the nose, arrival, turn time, the stall |
| `src/lib/kathak/kathak-steps.ts`, `kathak-settle.ts`, `kathak-stumbles.ts` | steps; settling and the hold; the four stumbles with their quarter |
| `src/lib/kathak/kathak-round.ts` | the round's state machine, driven by a **turn plan** |
| `src/lib/kathak/kathak-audio.ts` | the tabla strokes, the count, the turning rhythm, the closing stroke, the bells, the lamps, applause, speech |
| `src/lib/kathak/kathak-fx.ts`, `kathak-palette.ts` | the alpana floor circle, the ankle bells, the body light, the turn trail, the hold ring, the stumble smudge, the 3, 2, 1; the colours |
| `src/lib/kathak/kathak-hud.ts` | the HUD state, the HUD mapping and the messages |
| `src/lib/kathak/kathak-report.ts` | the takeaway and the "What we measured" rows, with a branch per level |
| `src/lib/kathak/kathak-lock.ts` | the clean-run record, an empty table of gated games, and the lock resolver |
| `src/lib/kathak/kathak-test-body.ts` | the synthetic body and the scripted performer, with its options |
| `src/components/games/shared/kathak-stage.tsx` | the scenery, with a `scene` property; only `classroom` is drawn so far; the caption card; the flower shower |
| `src/components/games/shared/kathak-report-view.tsx` | the report view the registry needs |
| `src/app/dev/kathak/page.tsx` and its client components | the development preview at `/dev/kathak?level=` |

The rules they enforce, so you do not have to rediscover them:
- The tabla's closing stroke is the moment of the stop; every after-the-stop measure is timed from it.
- Turns are counted in quarters from the shoulder-width signal; the face reading only overrules a clear contradiction.
- Steps are counted from whichever ankle is higher, never by label.
- A turn interrupted by a tracking gap of more than 1.5 seconds, or by a pause, is void and offered again.
- A raised hand reports dizziness and pauses the round; a second report ends it kindly.
- Turns are named by the direction they started.

If a module does not yet support something this level needs (for example a plan of full turns with no return, or the hands check), add that support **without changing what it does for Level 1**, and note it in the hand-off.

---

## 6 · The round

### 6.1 The turn plan

Six full turns: left, right, left, right, left, right. Each is four quarters (wide, narrow, wide with the back to the camera, narrow, wide facing the camera), finishes facing the camera, has no return half turn and no reversal.

### 6.2 One turn

1. **Ready:** facing the camera, inside the circle, in frame, tracking sure, for 600 ms.
2. **The call:** "Turn to your left." (or right) and the tabla count: three light strokes, then the strong "go".
3. **Turning:** the slow, even tabla rhythm, never faster. The tracker counts the quarters. The player passes through the back-to-the-camera point without stopping: that is the halfway mark, not a finish.
4. **The stop:** when four quarters are complete and the body is square again or has come to rest just short of it (Level 1's arrival rule), the tabla plays its closing stroke and falls silent. The voice: "Feet together. Hands joined. Hold."
5. **The hold:** settling and the 3-second hold, as Level 1.
6. **The finish:** a steady finish lights a lamp and the bells ring clean; otherwise the bells jangle.
7. **Rest:** 10 seconds, then the next turn.

The limits that stop the round hanging are Level 1's, as are the safety pause and the dizziness pause, except that a full turn has **45 seconds** from its start to arrive before the tabla stops anyway and the turn is filed "not finished" with the stumble "stopped mid-turn".

### 6.3 The hands are recorded, not judged

Settling is exactly Level 1's: still, with the feet together. At the end of the hold, also record whether the hands were joined at the chest: both wrists visible (0.5 or more), within 0.6 `SW0` of each other, between the shoulder line and 0.6 `TR` below it, and within 0.5 `SW0` sideways of the shoulder mid-point. Unless **both** wrists are visible, the hands are "not checked" for that finish.

The hands never change the finish, the lamp or the points. When the hands were checked and not joined, the voice adds, kindly: "Hands joined at your chest, next time."

### 6.4 Where a stumble first appears

Quarters in this level go from 0 to 4. Log each stumble's place as `start`, `quarter-1`, `quarter-2`, `quarter-3`, `quarter-4` or `after-stop`. `quarter-2` is the back-to-the-camera point, halfway round.

### 6.5 The voice during this level

- After the story moment: "Six full turns. Three start to the left, three to the right. All the way round, then stillness."
- The call, the stop and the rest lines are Level 1's.
- In the first rest only: "If you feel dizzy, raise one hand above your head and we will pause."
- On a steady finish: "Still. The teacher nods." On a finish that was not steady: "Breathe, and find the stillness on the next one."

---

## 7 · The story on screen: the rehearsal hall, late afternoon

The same school, a different room and a bigger day. Ankle bells are tied on for the first time, and the teacher stands watching every turn. It must be stunning, warm and theatrical: the player stands on the rehearsal floor of a real auditorium.

### 7.1 The story moments of this level

| Beat | When | Caption card (exact text) | Spoken (exact text) | In the scene |
|---|---|---|---|---|
| **Ankle bells on** | right after the 3, 2, 1 | Eyebrow: `Dress Rehearsal`. Line: `"Ankle bells on. I will be watching closely."` Small line: `— your teacher` | "Dress rehearsal. Ankle bells on. I will be watching closely." | The bells appear at the player's ankles one by one, each with a tiny chime, over 2 seconds (7.4). The teacher, standing, folds their arms. The work lights warm up. Lasts 5 seconds. |
| **The first stillness** | the first lamp | Line: `The first lamp of the rehearsal.` | "Good. That is the stillness." | The teacher gives one slow nod; the musicians look up. 2.5 seconds. |
| **Halfway** | after turn three | Line: `Now the other side. Same stillness.` | "Halfway. Breathe." | The light grows a little more golden. |
| **Rehearsal ends** | after turn six | Eyebrow: `Dress Rehearsal`. Line: with six lamps, `You are ready for the stage.`; otherwise `Every lamp is a stillness learned.` | With six lamps: "You are ready for the stage." Otherwise: "Well done. Your results are ready." | The small crowd applauds; the teacher unfolds their arms and claps twice; with six lamps the flower shower falls. 4 seconds. |

### 7.2 The four markers in this level

| Marker in the document | How it appears in this level |
|---|---|
| A row of lamps, one lit for every steady finish | Six brass diyas on the front edge of the rehearsal stage, along the bottom of the screen, exactly as Level 1 draws them. |
| Ankle bells ring cleanly on a steady stop and jangle on a wobble | Now the **full ghungroo**: three rows of bells round each ankle (7.4), louder and richer than the practice strand. A steady finish: one bright, tight ring. A wobble or stumble after the stop: a loose jangle and the bells shiver. Each step during the turn gives a soft chink. |
| The audience grows | Bigger than the classroom: the teacher standing and watching, two musicians (tabla and harmonium), and three fellow dancers in costume waiting in the wings: six figures in all, against the classroom's four. |
| A flower shower for six steady finishes in a row | As Level 1, at the "rehearsal ends" beat. |

### 7.3 Add the `rehearsal` scene to `KathakStage`

Keep Level 1's layout rules, positions for the lamp row and caption card, and behaviour. Do not change how the `classroom` scene looks. For `scene` set to `rehearsal`:

| Piece | Place and anchor (375 by 812 reference) | Look |
|---|---|---|
| Late-afternoon stage light | the full screen | A warm amber wash from the upper right, as from high windows behind the hall, fading out before the middle; a deeper, dusk-gold tone than the classroom. A soft vignette. Never more than 8% opacity over the middle of the screen. |
| The wings | two narrow strips, x 0 to 22 and x 353 to 375, full height below y 92 | Deep maroon velvet stage curtains, half drawn, with soft vertical folds and a thin gold edge; they frame the screen without reaching the player. |
| The work-light batten | the band from y 92 to 132, across the width | A black lighting bar with five bare rehearsal lamps, each a warm glowing bulb with a small halo; they flicker on in sequence during the "ankle bells on" beat. |
| The teacher | the bottom-right corner, x 330 to 375, y 620 to 812, anchored bottom and right | Standing, arms folded, a shawl over the shoulders, a deep maroon silhouette with a gold rim light, half in front of the curtain. On a reaction: one slow nod. At the end: claps twice. |
| The tabla player | the bottom-right, in front of the teacher, x 283 to 335, y 735 to 812 | Seated behind the drums (the drum heads pulse on each stroke while the tabla plays). Night indigo with a sandstone rim light. |
| The fellow dancers and the harmonium | the bottom-left corner, x 0 to 92, y 680 to 812, anchored bottom and left | Three dancers in costume waiting in the wings (flared skirts, dupattas, tiny glints of their own ankle bells; indigo silhouettes with rose and gold rim light), and the harmonium player seated at their feet in the corner. Idle: a slight sway. On applause the dancers clap. |
| The lamp row | as Level 1: x 96 to 279, y 748 to 800, clear of both corners | Six diyas on the stage's front edge, which is now a band of polished dark wood with a thin gold trim line. |

The caption card is the same cream card with a brass border.

### 7.4 The floor and the body

Add to `kathak-fx.ts` (new functions; do not change Level 1's drawing):

- **The full ghungroo.** Round each ankle, three rows of small golden bells on a red cord, drawn as stacked ellipses in perspective round the ankle point, eight to ten bells per row, each with a highlight and a dark slit, the rows slightly offset so they look braided. During the "ankle bells on" beat they appear bell by bell. Each step: the bells on that ankle sparkle and swing a little. A steady finish: both bands flash bright gold with a ring of tiny sparks. A jangle: they shiver for 400 ms.
- **The alpana** is the same circle as Level 1, now with a second, outer ring of small dots in lamp gold, because it is a performance floor.
- **The turn trail** now completes a full circle round the hips over the four quarters (one quarter of the ribbon per quarter turn), never brighter or faster for a faster turn.
- Everything else (body light, hold ring, stumble smudge, mirrored text, the particle limit, the canvas-call rule) is Level 1's.

### 7.5 Sound in this level

Add to `kathak-audio.ts`, without changing Level 1's sounds:
- **The full ghungroo:** the clean ring now uses about twenty bell tones and sounds fuller; the jangle is correspondingly heavier. Each step during the turn gives a soft chink of a few bells.
- **The bells being tied on:** a rising run of single small bell tones during the opening beat.
- **A harmonium drone:** a very soft, sustained reed-like chord (two or three detuned saw tones, low-pass filtered) under the tabla rhythm while the player turns, fading out with the closing stroke. It gives the rehearsal its fuller sound.
- **Applause:** a small group, warmer than the classmates' claps.

### 7.6 HUD and messages

As Level 1: no remaining time, no score; the phase label `Turn to your left`, `Turn to your right` or `Rest` with six dots; the tally of lamps out of six; the `Stumble` chip. The ready problems and the rest message as Level 1.

Quality bar: the rehearsal hall reads at first glance; the ghungroo is clearly visible at both ankles and sounds richer than in Level 1; the teacher is clearly watching; nothing in the scenery sits over the body, the floor circle or HUD text.

---

## 8 · Raw data and the score

The raw data type lives in `src/games/kathak-chakkar-l2/types.ts`. It has the same fields as Level 1, with these differences:

- `gameId` is `kathak-chakkar-l2` and `level` is 2.
- There is no `returnSupportTouches`.
- `firstStumbleAt` takes the values `start`, `quarter-1`, `quarter-2`, `quarter-3`, `quarter-4` or `after-stop`.
- New: `handsJoined`, the finishes whose hands were checked and joined; `handsNotJoined`, those checked and not joined; and `handsNotChecked`, those where both wrists could not be seen.
- `turnSize` is `full`.
- `cleanRun` is 1 under Level 1's rule: all six turns finished, no stumble anywhere, no dizziness or safety pause.
- `baseScore`: 20 per steady finish, 8 per turn finished without a stumble but not steady, 2 per turn finished with a stumble; at most 120. `bonusScore` is 0.

`scoring.ts` computes the score through `computeTenWorldsScore`, as Level 1's does, with the same "provisional" comment. The layer's result has a raw score of the steady finishes out of six as a whole percentage, and a duration of the elapsed seconds rounded.

When `cleanRun` is 1 and the layer is not in demo mode, record a clean run for `kathak-chakkar-l2` with the shared lock module.

---

## 9 · The lock: this level opens only after a clean First Lesson

The document's shared safety rule: harder levels open only after a clean earlier level. Build it small and exactly like this.

1. In `src/lib/kathak/kathak-lock.ts`, add the first entry to the table of gated games: `kathak-chakkar-l2` is opened by a clean run of `kathak-chakkar-l1`. Add a small helper that says whether a game id is in the table.
2. Create `src/components/games/shared/kathak-level-gate.tsx`, a client component that takes the config. It starts in a "checking" state and resolves, in an effect, with the lock resolver: the game id, the record checker, the `unlock` URL parameter, and whether this is a production build.
   - While checking: an empty dark screen with the page's own background class.
   - When open: the `IsotropyFlowShell` for this config, keyed by its id.
   - When locked: the **lock screen**. A full-screen dark card in the style of the poster screen. Read lines 170 to 205 of `src/components/games/isotropy-setup/poster-briefing-layer.tsx` and reuse its eyebrow, title and hook classes, and the `PillButton` component from `src/components/games/isotropy-setup/pill-button.tsx` with this game's palette. Eyebrow: `Dress Rehearsal`. Title: `The rehearsal opens after a clean First Lesson`. Line: `Perform all six half turns of Level 1 with no stumble, and the Dress Rehearsal opens.` Second, smaller line: `If you have active vertigo, perform this only when your clinician has cleared you.` One `PillButton`, `Go to the First Lesson`, which navigates to `/app/games/kathak-chakkar-l1`. One ghost `PillButton`, `Back`, to `/`.
3. In `src/app/app/games/[gameId]/page.tsx` add two imports (the helper and the gate component) and one line immediately before the line that checks `usesIsotropySetup`: when the game id is gated in the Kathak table, return the Kathak gate for this config. If a Stapu gate line already sits there, put the Kathak line directly after it. Nothing else in that file changes. While locked, the shell is not mounted, so no camera is asked for.
4. Check that the Level 1 layer records a clean run for `kathak-chakkar-l1` when its `cleanRun` is 1. If that call is missing, add that one call and nothing else.

How it meets the shell: Level 1's score card offers Level 2 as its next activity. After a clean Level 1 the record is already written, so Level 2 opens. After a Level 1 with a stumble, the same button lands on the lock screen, which sends the player back to the First Lesson. That is intended. The record lives on this device: a player who clears the browser's storage or changes phone performs Level 1 again, which is the safe direction. Say so in the hand-off.

---

## 10 · Score card and report

### 10.1 Score card

Add a `kathak-chakkar-l2` entry to `ADAPTERS` in `src/lib/isotropy/five-score-card.ts`, in the shape of Level 1's, with the event noun `turns`. Add the Level 2 branch to the takeaway builder in `src/lib/kathak/kathak-report.ts`: the same headline, stat and tip rules as Level 1, with two changes to the tips: after the stumble tips and the settling tip, and before the six-lamps tip, add `Join your hands at your chest as you stop.` for a run with any finish whose hands were checked and not joined; and the tip for six steady finishes is `Level 3 is the full chakkar, both ways.`

### 10.2 Detailed report

In `src/lib/isotropy/five-report-model.ts`, add the `FIVE_REPORT_ENTRIES` entry for `kathak-chakkar-l2`, with Level 1's body regions and sides note and the "reads" sentence `How steadily you turn all the way round, and how quickly you become still after, turning each way.`, and the case in `measuredRowsFor` that returns the report module's rows for level 2.

The Level 2 rows are Level 1's sixteen rows, in the same order and with the same labels, with these changes:
- `Turn size` reads `Full turn`.
- `Touched the support` is the plain count (there is no return half turn).
- `First stumble` reads `None`, or `Full turn, at the start`, `Full turn, a quarter of the way round`, `Full turn, half way round`, `Full turn, three quarters of the way round`, `Full turn, at the end`, or `Full turn, after the stop`.
- One row is added after `Settling time · after right turns`: `Hands joined at the finish`, valued `5 of 6` (the finishes whose hands were joined, out of those where the hands could be checked), or `Not measured this run` when none could be checked.

Seventeen rows in all, every label unique. No degree sign, no milliseconds.

### 10.3 The registry's report view

`src/components/games/kathak-chakkar-l2/report-view.tsx`: a few lines that pass the game id `kathak-chakkar-l2` to the shared `KathakReportView`.

---

## 11 · Copy to use exactly

**The config** (`src/config/games/kathak-chakkar-l2.config.ts`, exporting `kathakChakkarL2Config`, the same shape as Level 1's):

- id `kathak-chakkar-l2`; name `Kathak Chakkar · Level 2`; category `balance`; difficulty 2; `durationSeconds` 180; not Kriya 360; visible; a new game; `usesIsotropySetup` true; `sortOrder` 212.
- description: `Turn all the way round on the spot, and stand perfectly still, hands joined, when the tabla stops. Three turns start to the left and three to the right.`
- the poster: hero image the placeholder, fit `cover`; hook: `Dress rehearsal. Ankle bells on, and my teacher is watching closely. Today the turn goes all the way round, and the stillness after must be perfect. If you have active vertigo, perform this only when your clinician has cleared you.`; button label `Tie the Ankle Bells`.
- the briefing: run label `ONE RUN · ABOUT 3 MINUTES`; scene caption `The rehearsal hall in the late afternoon, ankle bells on, the teacher watching.`; the two "do" tiles `TURN ALL THE WAY ROUND` and `STAND STILL AFTER`; movement sentence `Turn all the way round on the spot in small steps when the tabla calls, then join your hands and hold still. The camera reads the turn; you never touch the phone.`; outcome line `You get a Balance score and a Muscle Age for this run.`; button label `Continue`; scene image the placeholder.
- the level card: card image the placeholder; story line `Six full turns, three starting each way, each ending in stillness.`; tags `ABOUT 3 MINUTES`, `FULL TURNS`, `LEFT AND RIGHT`.
- basic info: tagline the hook's first three sentences; duration label `About 3 minutes`; outcome, hero image, highlights and posture as Level 1.
- detailed instructions: title `Kathak Chakkar · Level 2 — Dress Rehearsal`; subtitle `Turn all the way round on the spot, then stand perfectly still when the tabla stops.`; quick steps: Level 1's first three, then `When the tabla calls, turn on the spot in small steps, in the direction called, all the way round until you face the phone again.` · `When the tabla stops, bring your feet together, join your hands at your chest and hold still for 3 seconds.` · `Rest, then the next turn. Three start to the left, three to the right.`; safety notice as Level 1.
- instructions, calibration and scoring as Level 1, with this level's quick steps.

As in Level 1, the flow shows only the name, the poster, the "do" tiles and the deck; the other text completes the config.

**Intro media and palette:** the same values as Level 1, under the key `kathak-chakkar-l2`.

**The instruction deck** (a teaching-deck constant and a `DECKS` entry). No digit except the round length.

| Id | Eyebrow | Headline | Detail | Motion |
|---|---|---|---|---|
| `turn` | `How it works` | `All the way round` | `Small steps on the spot, the way the voice calls, until you face the phone again.` | `head` |
| `bells` | `Tonight` | `Ankle bells on` | `They ring clean when you stop still, and jangle if you wobble.` | `hold` |
| `still` | `When it stops` | `Feet together, hands joined` | `The moment the tabla falls silent, join your hands at your chest and hold still.` | `hold` |
| `setup` | `Where you stand` | `Three metres back` | `Clear a circle of floor about one metre wide, chair within reach. Dizzy? Raise a hand to pause.` | `approach` |

Length headline `About 180 seconds` (it must contain `durationSeconds`). Length detail `Six full turns, three starting each way, with a rest between. Never a race.` "Reads" sentence `How steadily you turn all the way round, and how quickly you become still after.`

---

## 12 · Build steps

**The existing non-Kathak files you edit (these nine, nothing else), each beside Level 1's entry:** `src/config/games/index.ts` · `src/config/isotropy/intro-media.ts` · `src/config/isotropy/instruction-deck.ts` · `src/config/games/palette.ts` · `src/components/games/registry.ts` · `src/lib/isotropy/five-score-card.ts` · `src/lib/isotropy/five-report-model.ts` · `src/app/page.tsx` (add `kathak-chakkar-l2` to `DEMO_VISIBLE_GAMES` after Level 1's id) · `src/app/app/games/[gameId]/page.tsx` (the lock, section 9).

### Step 0 · Check Level 1 and set up

- If `node_modules` is missing, run `npm install`.
- Confirm these exist: every file in the table of section 5, `src/games/kathak-chakkar-l1/activity.ts`, `src/components/games/kathak-chakkar-l1/game-layer.tsx` and `src/config/games/kathak-chakkar-l1.config.ts`. If any is missing: blocker.
- Confirm that `src/config/games/kathak-chakkar-l2.config.ts` and `src/games/kathak-chakkar-l2/` do not exist (otherwise: blocker). The shared modules may already mention this level's id; that is fine.
- Run the type check and the test suite once. Write down the number of type errors and the failing test names as the baseline. If any Kathak test is failing: blocker.
- Read, to learn the real names: `src/lib/kathak/kathak-round.ts`, `src/lib/kathak/kathak-turn.ts`, `src/lib/kathak/kathak-settle.ts`, `src/games/kathak-chakkar-l1/activity.ts`, `src/games/kathak-chakkar-l1/types.ts`, `src/components/games/kathak-chakkar-l1/game-layer.tsx`, `src/lib/kathak/kathak-report.ts`, `src/lib/kathak/kathak-lock.ts`, `src/components/games/shared/kathak-stage.tsx`. Skim `kathak-fx.ts`, `kathak-audio.ts`, `kathak-hud.ts` and `kathak-test-body.ts` for their exports only.

### Step 1 · Config and pre-game wiring

Create the config (section 11). Make the edits to `index.ts`, `intro-media.ts`, `instruction-deck.ts` and `palette.ts`.

Check: the type check.

### Step 2 · Full turns and the hands check in the shared modules

Make sure the round module accepts this level's plan (full turns, no return, finish facing) and the turn tracker's arrival works for four quarters; add the hands record of 6.3 as an option that Level 1 does not use (it records, it never changes the finish); add the six place names of 6.4. If any of it already exists, use it as it is.

Check: the type check, and the pure tests of 13.1.

### Step 3 · The rehearsal scene, the ghungroo and the new sounds

Build section 7: the `rehearsal` scene in `KathakStage`, the new drawing functions in `kathak-fx.ts`, and the new sounds in `kathak-audio.ts`. Do this before the layer, so the layer can use them.

Check: the type check.

### Step 4 · The engine and the layer

Create `src/games/kathak-chakkar-l2/` (the same six files as Level 1) and `src/components/games/kathak-chakkar-l2/game-layer.tsx` and `report-view.tsx`, by copying Level 1's and changing only what this level changes: the ids and names, the turn plan, the 45-second turn limit, the story beats and voice lines of 6.5 and 7.1, the scene `rehearsal`, the full ghungroo, the countdown line, the raw data of section 8, and the clean-run record for this level. Extend the scripted performer for Level 2 (a full turn at about 2 seconds a quarter, hands joined at the stop, and an option to leave the hands at the sides) and make the preview page load this level's layer when `level` is 2.

Add the registry entry.

Check: the type check, and the engine tests of 13.2.

### Step 5 · The lock

Build section 9.

Check: the type check, and the lock tests of 13.3.

### Step 6 · Score card and report

Build section 10 and its two edits.

Check: the tests of 13.4.

### Step 7 · The launcher

`src/app/page.tsx`: add `kathak-chakkar-l2` to `DEMO_VISIBLE_GAMES` after `kathak-chakkar-l1`.

Check: the wiring tests of 13.5.

### Step 8 · Full check, then the look

Run section 14. Then section 15, once.

### Step 9 · Hand-off (section 16)

---

## 13 · Tests

Drive the real engine with the synthetic body and the reactive driver Level 1's tests use (find it beside `src/games/kathak-chakkar-l1/activity.test.ts`).

### 13.1 Pure (beside their sources)

- A full turn gives four quarters and arrives facing; passing the back-to-the-camera point without stopping does not arrive early.
- A full turn that stalls at the back-to-the-camera point for 3 seconds gives "stopped mid-turn" at `quarter-2`.
- The hands record: joined hands are recorded as joined; hands at the sides as not joined; one or both wrists hidden give "not checked"; the finish is the same in all three; Level 1's behaviour is unchanged when the option is off.

### 13.2 The engine (`src/games/kathak-chakkar-l2/activity.test.ts`)

1. Six calm, correct full turns: `steadyFinishes` 6, three each side, `stumbles` 0, `cleanRun` 1, `baseScore` 120, `handsJoined` 6, both turn times about 7.2 seconds (45 degrees a second, measured from 18 degrees past square to 18 degrees short of it).
2. The turns alternate starting to the left, and there is no return half turn.
3. Hands left at the sides on one finish: that finish is still steady and earns 20 points, `handsNotJoined` 1, and the kind reminder is spoken.
4. A stall at the halfway point: `stumbleStoppedMidTurn` 1 and `firstStumbleAt` is `quarter-2`.
5. An extra step after the stop and a sideways step, each on its own turn: one of each.
6. A turn that never comes round within 45 seconds: filed "not finished", with the stumble.
7. A raised hand in a rest pauses for dizziness, as in Level 1.
8. Every number in the raw data is finite.
9. Level 1's engine test file still passes untouched.

### 13.3 The lock (add cases beside `kathak-lock.ts`)

- `kathak-chakkar-l2` with no Level 1 record is locked; with one it is open; `unlock` set to 1 opens it only outside production; a store that throws means locked.
- `kathak-chakkar-l1` is never gated.
- Read as text, `src/app/app/games/[gameId]/page.tsx` contains the Kathak gate, and it comes before `<IsotropyFlowShell`.

### 13.4 Card and report (add cases to `kathak-report.test.ts`)

- The Level 2 takeaway, including the hands tip and the six-lamps tip.
- The Level 2 rows: seventeen, every label unique; `Turn size` reads `Full turn`; the `First stumble` row reads `Full turn, half way round` for `quarter-2`; `Hands joined at the finish` reads `Not measured this run` when no finish could be checked.
- The score card inputs give a score for the clean run and none for a run with no turn started (with Level 1's escape rule if importing `five-score-card.ts` fails).

### 13.5 Wiring (add cases to `src/config/games/kathak-chakkar.test.ts`)

- The Level 2 config is registered and visible; `buildActivityDeck` for it does not throw and gives six cards.
- Its intro media has no video.
- `nextActivity` over the visible configs after `kathak-chakkar-l1` is the Level 2 config: Level 1's score card now offers Level 2, which is intended.
- Read as text: `registry.ts` and `src/app/page.tsx` contain `kathak-chakkar-l2`; the Level 2 layer contains the scene `rehearsal` and the clean-run record call.

---

## 14 · Done means

Run the type check (`npx tsc --noEmit`), the test suite (`npx vitest run`) and the build (`npm run build`). No new type error against the baseline; every new test passes; the only failures are those in the step 0 baseline. Run the build once: fix a failure in a file you created or edited; report, and do not fix, a failure in a file you did not touch.

---

## 15 · A look, once (time-boxed)

If `scripts/kathak-shoot.mjs` exists from Level 1: start the dev server on port 3111 in the background (or use the one already running), and add a level-2 shot list to its table, saving into `Claude outputs/kathak-check/level-2/`: 2 seconds into `calibrating`; 1 second into `intro` (the bells appearing); 4 seconds into the first `turning` (the back-to-the-camera point); 1.5 seconds into the first `hold`; the start of the first `rest`; and 2 seconds into the fourth turn's `hold`. Open the screenshots and judge them against the quality bar in 7.6. Fix what is clearly wrong, in at most two rounds. Stop the server if you started it.

If the script does not exist, or anything fails for a reason to do with the environment: skip this step and say so. Do not debug the environment. Never claim a look you did not take.

---

## 16 · Hand-off

A short message with:

1. Files created and files edited, one per line.
2. Anything the code made you do differently from this file, one line each (including any name that differed from section 5).
3. The results of the checks in section 14, and whether section 15 ran.
4. Every new player-facing string, for approval.
5. How the lock behaves, in three lines: what opens it, that it lives on this device, and how to open it for testing.
6. The provisional values: the points, the 45-second limit, the hands-at-the-chest record.
7. A phone checklist: perform a clean Level 1 first; open `/app/games/kathak-chakkar-l2`; stand 3 metres back; check that the bells appear at your ankles, that the tabla keeps playing as you pass your back to the camera and stops when you face it again, that a lamp lights for a still finish with the feet together, that the bells jangle for a wobble, and that the report shows the hands row. On a laptop, `/dev/kathak?level=2` plays a scripted round without a camera.
8. What was not done.
