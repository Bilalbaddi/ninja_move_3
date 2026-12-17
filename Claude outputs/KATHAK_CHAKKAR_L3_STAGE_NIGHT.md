# Kathak Chakkar · Level 3 · Stage Night

A build prompt for Claude Code. Repo: `Kriya_ninja_move` (Next.js 14, client-only, vitest). Game id `kathak-chakkar-l3`.

**How to run it.** Keep this file in the repo at `Claude outputs/KATHAK_CHAKKAR_L3_STAGE_NIGHT.md`. Open Claude Code at the repo root and send this one line:

> Read "Claude outputs/KATHAK_CHAKKAR_L3_STAGE_NIGHT.md" and build it exactly as written, step by step.

**Levels 1 and 2 must be built first.** This is a separate activity with its own route, config, engine, score and report. It reuses the shared Kathak modules those builds created, including the lock; step 0 checks that they exist.

This prompt is written in plain English on purpose. It contains no code. Turn the rules into code yourself, following the files it tells you to read.

---

## 0 · How to work on this (read this first)

The design is finished. Your job is to build it, not to redesign it.

1. **No planning phase.** Do not enter plan mode, do not write a design document, do not audit the repo.
2. **One step at a time, in the order of section 12.** For each step, read only the files that step names, write the code, run that step's check, move on. Keep a todo list with one item per step.
3. **Everything you need is here.** When a small detail is missing, copy what Kathak Chakkar Level 2 does and keep going. Do not weigh alternatives.
4. **When this file and the code disagree, the code wins.** Levels 1 and 2 were built by earlier sessions and may have named something a little differently. Use the name that exists. Adapt in the smallest way, write one line about it in your hand-off notes, keep going.
5. **Two strikes.** If the same check fails twice for the same reason, stop and tell me what failed and what you tried.
6. **Search and read only under `src/`, `public/` and `scripts/`.** Never read or edit `.claude/worktrees/`; ignore every search hit inside it. Ignore the legacy folders at the repo root and every other file in `Claude outputs/` and `docs/`.
7. **Do not open these large files in full.** Use Grep: `src/components/games/isotropy-flow/isotropy-flow-shell.tsx`, `src/components/games/bhangra-kickback/game-layer.tsx`, `src/components/games/nagada-duel/game-layer.tsx`, `src/styles/isotropy-flow.css`, `src/lib/isotropy/score-card-copy.ts`, `src/config/games/launcher-cards.ts`, `src/components/games/registry.ts`.
8. **Do not change Levels 1 and 2.** Their behaviour, data, copy and tests stay exactly as they are. You may add to the shared Kathak modules; you may not change what they do for the other two levels. Do not import from or change any Stapu Champion file.
9. **Keep your messages short.**
10. **Stop and ask me only for these four blockers:**
    - Step 0 finds Level 1 or Level 2 missing, or their tests failing.
    - `src/config/games/kathak-chakkar-l3.config.ts` or `src/games/kathak-chakkar-l3/` already exists.
    - A test of an existing activity (Levels 1 and 2 included) can only pass by changing that activity's behaviour, score or copy.
    - A file this prompt tells you to copy from does not exist and has no obvious equivalent.

---

## 1 · What you are building

**Kathak Chakkar: the stillness after the spin.**

**The story so far.** "I have joined a Kathak class in Lucknow. My teacher says: Anyone can spin. A dancer is known by the stillness after." The player learned the half turn in class, then the full turn at the dress rehearsal with ankle bells on.

**This level: Stage Night.** Story moment: **the full chakkar on stage, one way and then the other.** What changes: **a full turn one way, then straight into a full turn the other way**, finishing facing the camera. The audience is now a full hall.

**How it is performed:** as in Level 2, except the turn. Phone upright about 3 metres away, a clear circle of floor about 1 metre wide, a chair back within reach. Facing the camera with arms relaxed for the camera check. The tabla plays a short count; all cues are by sound. On the cue the player turns all the way round in the direction called; as they come round to face the phone, the tabla calls the change and they go **straight into** a full turn the other way. When the tabla stops, they bring the feet together, join the hands at the chest and hold still for 3 seconds. A lamp lights for each steady finish. Three turns start to the left and three to the right, with a 10-second rest between them. A stumble is counted for extra steps after stopping, a step sideways, stopping mid-turn, or touching the support.

**Safety, from the source document.** Turns are slow and never rewarded for speed. The activity pauses if the player reports dizziness. Anyone with active vertigo performs this only when a clinician has cleared it. This level opens only after a clean Dress Rehearsal on this device. Two full turns in a row is the most demanding moment in the activity, so the voice and the rests stay unhurried.

**What the doctor reads:** turn time for each direction (each stage turn has one of each), steps used, settling time, left against right, and stumbles by type with where they first appear, now including the change of direction.

---

## 2 · Decisions already made (do not reopen)

| # | Decision |
|---|---|
| 1 | Game id `kathak-chakkar-l3`. Player-facing name `Kathak Chakkar · Level 3`. Level name `Stage Night`. |
| 2 | Six stage turns, alternating and starting to the left. A turn that **starts** to the left is a full turn to the left, then a full turn to the right; one that starts to the right is the mirror. |
| 3 | **The change of direction.** When the first full turn arrives facing the camera, the tabla does **not** stop: it plays a short rising roll (7.5) and the voice says "And back." The player goes straight into the second full turn. The tabla's closing stroke sounds only when the second full turn has come round. |
| 4 | Each stage turn has two **segments**, one to each side. Each segment has its own turn time and its own step count, filed under its own direction. So every level-three run gives six segments to the left and six to the right. |
| 5 | Settling after the stop is filed under the direction of the **last** segment, the one the body is settling from. |
| 6 | Everything else about calling, stopping, settling, the hands check, stumbles, rests, voiding an interrupted turn and the dizziness pause is Level 2's, unchanged. |
| 7 | **The lock.** This level opens only when this device holds a clean Level 2 record. Outside production, `unlock` set to 1 opens it for testing. |
| 8 | Score: 20 points per steady finish, 8 for a stage turn finished with no stumble but not steady in time, 2 for one finished with a stumble, nothing for one not finished; at most 120; no bonus; provisional. |
| 9 | No countdown clock. Silent cap: 600 seconds on the round clock, not counting dizziness and safety pauses. `durationSeconds: 240` (about four minutes, a calm run) is only the typical length printed on cards. |
| 10 | Flow, placeholders, canvas crop and report rules: as the other levels. `sortOrder: 213`. Not in `PLAY_ORDER`. |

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

## 4 · The flow: the same as Level 2, with its lock in front

Same stages and components as Level 2, with the Kathak lock screen in front until this level is open (section 9).

- **The landing and "how it works" backdrops stay black placeholders.** Use `/games/kathak-chakkar/placeholder-black.svg` for the poster's hero image (fit `cover`) and for this level's `INTRO_MEDIA` poster, with no video. Do not add Kathak to `SCENES`.
- Calibration: the shared Kathak gate, unchanged.
- The line under the 3, 2, 1: `The hall is full. Listen for the tabla.`

---

## 5 · What the shared modules already do (do not rebuild)

| File | What it gives you |
|---|---|
| `src/lib/kathak/kathak-geometry.ts` | the visible frame, units, body sizes, mid-points, the floor line, smoothing, the unsure test |
| `src/lib/kathak/kathak-calibration.ts` | the gate and the 3, 2, 1, with the line option |
| `src/lib/kathak/kathak-turn.ts` | quarters from the shoulder-width signal, the face reading, turn start, direction from the nose, arrival, turn time, the stall |
| `src/lib/kathak/kathak-steps.ts`, `kathak-settle.ts`, `kathak-stumbles.ts` | steps; settling, the hold and the hands check; the four stumbles with their place |
| `src/lib/kathak/kathak-round.ts` | the round's state machine, driven by a turn plan (half turns with a return in Level 1; full turns in Level 2) |
| `src/lib/kathak/kathak-audio.ts` | the tabla, the count, the rhythm, the closing stroke, the practice bells and the full ghungroo, the harmonium drone, lamps, applause, speech |
| `src/lib/kathak/kathak-fx.ts`, `kathak-palette.ts` | the alpana, the bells, the body light, the turn trail, the hold ring, the smudge, the 3, 2, 1; the colours |
| `src/lib/kathak/kathak-hud.ts`, `kathak-report.ts` | the HUD state and messages; the takeaway and rows, with branches for Levels 1 and 2 |
| `src/lib/kathak/kathak-lock.ts` and `src/components/games/shared/kathak-level-gate.tsx` | the clean-run record, the table of gated games (Level 2 is in it), the resolver, the gate and its lock screen |
| `src/lib/kathak/kathak-test-body.ts` | the synthetic body and the reactive scripted performer |
| `src/components/games/shared/kathak-stage.tsx` | the scenery with the `classroom` and `rehearsal` scenes, the caption card, the flower shower |
| `src/components/games/shared/kathak-report-view.tsx` | the report view the registry needs |
| `src/app/dev/kathak/page.tsx` and its client components | the preview at `/dev/kathak?level=` |

If a module does not yet support what this level needs (the change of direction, two segments per turn), add it **without changing what it does for Levels 1 and 2**, and note it in the hand-off.

---

## 6 · The round

### 6.1 The turn plan

Six stage turns, starting left, right, left, right, left, right. Each is eight quarters: four quarters in the starting direction, then four in the other. Each finishes facing the camera. No return half turn.

### 6.2 One stage turn

1. **Ready:** facing the camera, inside the circle, in frame, tracking sure, for 600 ms.
2. **The call:** "Turn to your left, then back." (or "Turn to your right, then back.") and the tabla count: three light strokes, then the strong "go".
3. **The first full turn:** the slow, even tabla rhythm. The tracker counts quarters one to four.
4. **The change.** When four quarters are complete and the body is square again or has come to rest just short of it (Level 1's arrival rule), that moment is the **turning point**: the end of the first segment. The tabla plays its short rising roll and the voice says "And back." The tabla rhythm carries straight on.
5. **The second full turn.** Its segment starts when, after the turning point, the shoulder ratio stays below 0.85 for 150 ms. Its direction is read from the nose, as for any turn start. The tracker counts quarters five to eight.
6. **The stop:** when eight quarters are complete and the body has arrived (Level 1's arrival rule), the closing stroke, then silence. The voice: "Feet together. Hands joined. Hold."
7. **The hold and the finish:** as Level 2, with the hands recorded but never judged.
8. **Rest:** 10 seconds, then the next stage turn.

### 6.3 What is measured in each segment

- **Turn time** of the first segment: the turning point minus the turn start. Of the second segment: the arrival minus the second segment's start.
- **Steps** are counted per segment.
- **Direction**: each segment's own direction, read from the nose at its start. If the second segment goes the **same** way as the first instead of reversing, the stage turn still counts; its second segment is filed under the direction actually turned, and the turn record notes "did not change direction". Count those in `noChangeTurns`. Never ask the player to correct it mid-turn.
- **The change itself.** The time from the turning point to the second segment's start is the **change pause**. Keep it in the turn log. If the body stays facing the camera at the turning point for 2.5 seconds without starting the second turn, that is the stumble "stopped mid-turn", placed `change`.

### 6.4 Where a stumble first appears

Quarters in this level go from 0 to 8. Log each stumble's place as `start`, `quarter-1` to `quarter-4` (the first full turn), `change` (at the turning point), `quarter-5` to `quarter-8` (the turn back), or `after-stop`.

### 6.5 The limits that stop the round hanging

Level 2's limits, safety pause and dizziness pause, except that a stage turn has **90 seconds** from its start to arrive before the tabla stops anyway ("Stop where you are, and rest.") and the turn is filed "not finished", with the stumble "stopped mid-turn" placed where the player was.

### 6.6 The voice during this level

- After the story moment: "Six stage turns. Each one goes all the way round, and straight back the other way. Three start to the left, three to the right."
- The call: "Turn to your left, then back." or "Turn to your right, then back."
- The change: "And back."
- The stop, the hold and the rest lines are Level 2's. In the first rest only: "If you feel dizzy, raise one hand above your head and we will pause."
- On a steady finish: "Still. The hall is silent." On a finish that was not steady: "Breathe. The next one is yours."

---

## 7 · The story on screen: the stage, at night, a full hall

This is the summit of the story, and it must look like it: a real proscenium stage at night, a warm spotlight, velvet curtains, footlights, a full hall in the dark, and the player at the centre of it in their own room. Stunning, theatrical and calm.

### 7.1 The story moments of this level

| Beat | When | Caption card (exact text) | Spoken (exact text) | In the scene |
|---|---|---|---|---|
| **Curtain up** | right after the 3, 2, 1 | Eyebrow: `Stage Night`. Line: `The hall is full. One way, then the other, and then stillness.` | "Stage night. The hall is full. One way, then the other, and then, stillness." | The house lights dim, the curtains part a little further, the spotlight opens on the player over 1.5 seconds, the hall's murmur falls quiet. Lasts 5 seconds. |
| **From the wings** | just before the first call | Line: `"Remember: the stillness after."` Small line: `— your teacher, from the wings` | "Remember. The stillness after." (softly) | The teacher's silhouette appears at the edge of the wings, then steps back. 2.5 seconds. |
| **The first stillness** | the first lamp | Line: `The first lamp on the stage.` | "Beautiful." | A ripple of applause through the hall. 2.5 seconds. |
| **Halfway** | after stage turn three | Line: `Now the other side. The hall is with you.` | "Halfway. Breathe." | The spotlight warms a little. |
| **Curtain call** | after stage turn six | Eyebrow: `Stage Night`. Line: with six lamps, `A full hall on its feet.`; otherwise `The hall applauds. Every lamp is a stillness.` | With six lamps: "Six lamps. A full hall on its feet." Otherwise: "Well done. Your results are ready." | With six lamps: a standing ovation (the audience silhouettes rise row by row) and the flower shower. Otherwise warm applause, seated. 5 seconds. |

### 7.2 The four markers in this level

| Marker in the document | How it appears in this level |
|---|---|
| A row of lamps, one lit for every steady finish | Six brass diyas set along the very front of the stage, just above the footlights, drawn as in Level 1. Here a newly lit lamp also sends a soft glow across the stage floor. |
| Ankle bells ring cleanly on a steady stop and jangle on a wobble | The full ghungroo of Level 2, with the stage's sound (7.5): the clean ring now carries a soft hall echo. |
| The audience grows | **A full hall**: rows of seated silhouettes filling the whole bottom band below the stage edge, from wall to wall, with the musicians at the side of the stage. |
| A flower shower for six steady finishes in a row | At the curtain call: a richer shower than the other levels, about 90 petals of marigold and rose, falling for 4 seconds, with a few petals settling on the stage edge. |

### 7.3 Add the `stage` scene to `KathakStage`

Keep the other scenes unchanged and the positions of the lamp row and caption card. For `scene` set to `stage`:

| Piece | Place and anchor (375 by 812 reference) | Look |
|---|---|---|
| The spotlight | the full screen | A soft warm cone of light from the top centre falling on the middle of the screen, made by **darkening outside it**, never by painting over the body: a gentle dark vignette (night indigo, up to 45% opacity at the corners, falling to nothing over the middle third). |
| The proscenium | the band from y 92 to 150, across the width, and the two edges | A carved, gilded arch top with a deep maroon velvet valance gathered in swags along the top band. |
| The curtains | two strips, x 0 to 26 and x 349 to 375, full height below y 92 | Deep maroon velvet with rich folds, a gold fringe at the inner edge, catching a little of the spotlight. During "curtain up" they part from 40 px to 26 px wide. |
| The musicians | the right side of the stage, x 285 to 349, y 630 to 722, in front of the right curtain | The tabla player and the harmonium player seated at the side of the stage, warm-lit silhouettes; the drum heads pulse on each stroke while the tabla plays. |
| The teacher in the wings | the right edge, x 335 to 375, y 420 to 600, shown only during "from the wings" | A partial silhouette at the curtain's edge, gold rim light. |
| The lamp row | x 96 to 279, y 722 to 750, on the very front of the stage | Six diyas on the stage edge, a little smaller than in the other levels. |
| The footlights | a strip at y 750 to 758, across the width | A row of small warm stage lights glowing upwards. |
| The full hall | the bottom band, y 758 to 812, the whole width, anchored bottom | Three rows of audience head-and-shoulder silhouettes in night indigo, the front row lit faintly by the stage, the back rows almost black, with a few tiny phone-screen or saree-border glints. Idle: a very faint breathing sway. On applause: hands rise and clap in a wave across the rows. For the ovation: the rows rise in turn, back row first. |

### 7.4 The floor and the body

Add to `kathak-fx.ts`, without changing the other levels' drawing:
- **The stage alpana.** A larger, richer floor circle for the performance: Level 2's circle plus a third ring of small gold leaves, and a faint warm glow from the spotlight under it.
- **The turn trail** draws its ribbon round the hips for the first full turn in lamp gold, and for the turn back in rose, so the two directions are visibly different. Never brighter or faster for a faster turn.
- **The turning point:** at the moment of the change, a single soft ring of light pulses outwards from the feet across the alpana.
- The ghungroo, the body light, the hold ring, the stumble smudge and the mirrored-text rule are as before.

### 7.5 Sound in this level

Add to `kathak-audio.ts`, without changing the other levels' sounds:
- **The hall.** A soft room echo on every sound in this level (a short synthesised reverb, a decaying noise impulse of about 1.2 seconds, mixed low).
- **The change roll.** A quick, light rising figure on the right drum (four fast Na strokes rising in pitch), which tells the player to change direction without stopping the rhythm.
- **The hall falling silent.** Under "curtain up", a low murmur of a crowd (filtered noise) that fades to nothing.
- **Applause:** a full hall, richer and longer; for the ovation, a swelling applause with a few cheers (short bright noise bursts), 4 seconds.

### 7.6 HUD and messages

As Level 2: the phase label `Turn to your left` or `Turn to your right` (the stage turn's starting direction) or `Rest`, with six dots; the tally of lamps out of six; the `Stumble` chip.

Quality bar: the stage reads at first glance and is beautiful; the spotlight makes the player glow without hiding them; the full hall fills the bottom of the screen; the two turn directions are visibly and audibly distinct; nothing in the scenery sits over the body, the floor circle or HUD text, apart from the flower shower.

---

## 8 · Raw data and the score

The raw data type lives in `src/games/kathak-chakkar-l3/types.ts`. It has Level 2's fields, with these differences:

- `gameId` is `kathak-chakkar-l3` and `level` is 3.
- `leftTurnSec`, `rightTurnSec`, `leftSteps` and `rightSteps` are the medians over the **segments** to each side (up to six each), not over whole stage turns.
- `leftSettleSec` and `rightSettleSec` group the settling times by the direction of the last segment.
- New: `noChangeTurns` (stage turns whose second segment did not change direction) and, in each turn log entry, both segments' direction, turn time and steps, and the change pause.
- `firstStumbleAt` takes the values of 6.4.
- `turnSize` is `double`.
- `cleanRun`: Level 1's rule (kept for completeness; no level follows this one).
- `baseScore`: 20 per steady finish, 8 per stage turn finished without a stumble but not steady, 2 per stage turn finished with a stumble; at most 120. `bonusScore` is 0.

`scoring.ts` computes the score through `computeTenWorldsScore`, with the same "provisional" comment as the other levels. The layer's result: a raw score of the steady finishes out of six as a whole percentage; a duration of the elapsed seconds rounded.

---

## 9 · The lock: this level opens only after a clean Dress Rehearsal

1. In `src/lib/kathak/kathak-lock.ts`, add the second entry to the table of gated games: `kathak-chakkar-l3` is opened by a clean run of `kathak-chakkar-l2`.
2. The line in `src/app/app/games/[gameId]/page.tsx` exists from Level 2 and needs no change. The gate component needs one change: its lock-screen copy is now chosen by the game id. This level's copy: eyebrow `Stage Night`; title `The stage opens after a clean Dress Rehearsal`; line `Perform all six full turns of Level 2 with no stumble, and Stage Night opens.`; the smaller vertigo line as Level 2's; the primary button `Go to the Dress Rehearsal`, which navigates to `/app/games/kathak-chakkar-l2`; the ghost button `Back` to `/`. Keep Level 2's copy for Level 2.
3. Check that the Level 2 layer records a clean run for `kathak-chakkar-l2` when its `cleanRun` is 1. If that call is missing, add that one call and nothing else.

Level 2's score card offers Level 3 as its next activity: after a clean Level 2 it opens, otherwise the lock screen sends the player back to the Dress Rehearsal. The record lives on this device only.

---

## 10 · Score card and report

### 10.1 Score card

Add a `kathak-chakkar-l3` entry to `ADAPTERS`, with the event noun `turns`. Add the Level 3 branch to the takeaway builder: Level 2's headline, stat and tip rules, with two changes: right after the stumble tips, a run with a stage turn that did not change direction gives the tip `At the front, change direction and turn back.`; and the tip for six steady finishes is `That is stage standard.`

### 10.2 Detailed report

Add the `FIVE_REPORT_ENTRIES` entry for `kathak-chakkar-l3`, with the same body regions, the sides note `Each stage turn goes both ways: turn times and steps are listed for each direction, and settling by the direction of the last turn.`, and the "reads" sentence `How steadily you turn all the way round one way and straight back the other, and how quickly you become still after.`; and the case in `measuredRowsFor` for level 3.

The Level 3 rows are Level 2's seventeen rows with these changes:
- `Turn size` reads `Full turn each way`.
- The turn-time and steps rows read the segment medians: `Turn time · to the left` is the median left segment, and so on.
- `First stumble` reads `None`, or (each beginning `Full turn each way, `) `at the start`, `a quarter into the first turn`, `half way through the first turn`, `three quarters into the first turn`, `at the end of the first turn`, `at the change of direction`, `a quarter into the turn back`, `half way through the turn back`, `three quarters into the turn back`, `at the end of the turn back`, or `after the stop`.
- One row is added after `Left and right`: `Changed direction`, valued `6 of 6` (the stage turns whose second segment went the other way, out of those that reached the turning point), or `Not measured this run`.

Eighteen rows in all, every label unique. No degree sign, no milliseconds.

### 10.3 The registry's report view

`src/components/games/kathak-chakkar-l3/report-view.tsx`: a few lines that pass the game id `kathak-chakkar-l3` to the shared `KathakReportView`.

---

## 11 · Copy to use exactly

**The config** (`src/config/games/kathak-chakkar-l3.config.ts`, exporting `kathakChakkarL3Config`, the same shape as the other two):

- id `kathak-chakkar-l3`; name `Kathak Chakkar · Level 3`; category `balance`; difficulty 3; `durationSeconds` 240; not Kriya 360; visible; a new game; `usesIsotropySetup` true; `sortOrder` 213.
- description: `Turn all the way round one way, straight back the other way, and stand perfectly still when the tabla stops. Three turns start to the left and three to the right.`
- the poster: hero image the placeholder, fit `cover`; hook: `Stage night. The hall is full. The full chakkar, one way and then the other, and the moment the tabla falls silent, I must be still. If you have active vertigo, perform this only when your clinician has cleared you.`; button label `Take the Stage`.
- the briefing: run label `ONE RUN · ABOUT 4 MINUTES`; scene caption `A proscenium stage at night, spotlight warm, the hall full.`; the two "do" tiles `TURN ONE WAY, THEN BACK` and `STAND STILL AFTER`; movement sentence `Turn all the way round in small steps when the tabla calls, straight back the other way, then join your hands and hold still. The camera reads the turn; you never touch the phone.`; outcome line `You get a Balance score and a Muscle Age for this run.`; button label `Continue`; scene image the placeholder.
- the level card: card image the placeholder; story line `Six stage turns, each one way and then the other, each ending in stillness.`; tags `ABOUT 4 MINUTES`, `ONE WAY, THEN BACK`, `LEFT AND RIGHT`.
- basic info: tagline the hook's first three sentences; duration label `About 4 minutes`; outcome, hero image, highlights and posture as the other levels.
- detailed instructions: title `Kathak Chakkar · Level 3 — Stage Night`; subtitle `Turn all the way round one way, straight back the other way, then stand perfectly still.`; quick steps: Level 1's first three, then `When the tabla calls, turn all the way round in small steps in the direction called.` · `As you face the phone again, the tabla calls the change: turn straight back the other way, all the way round.` · `When the tabla stops, bring your feet together, join your hands at your chest and hold still for 3 seconds.`; safety notice as Level 1.
- instructions, calibration and scoring as the other levels, with this level's quick steps.

**Intro media and palette:** the same values as Level 1, under the key `kathak-chakkar-l3`.

**The instruction deck** (a teaching-deck constant and a `DECKS` entry). No digit except the round length.

| Id | Eyebrow | Headline | Detail | Motion |
|---|---|---|---|---|
| `turn` | `How it works` | `One way, then the other` | `All the way round in small steps, then straight back the other way when the tabla calls.` | `head` |
| `still` | `When it stops` | `Feet together, hands joined` | `The moment the tabla falls silent, join your hands at your chest and hold still.` | `hold` |
| `hall` | `Tonight` | `A full hall` | `Every steady finish lights a lamp. Six in a row bring the flower shower.` | `clock` |
| `setup` | `Where you stand` | `Three metres back` | `Clear a circle of floor about one metre wide, chair within reach. Dizzy? Raise a hand to pause.` | `approach` |

Length headline `About 240 seconds` (it must contain `durationSeconds`). Length detail `Six stage turns, three starting each way, with a rest between. Never a race.` "Reads" sentence `How steadily you turn both ways, and how quickly you become still after.`

---

## 12 · Build steps

**The existing non-Kathak files you edit (these eight, nothing else), each beside Level 2's entry:** `src/config/games/index.ts` · `src/config/isotropy/intro-media.ts` · `src/config/isotropy/instruction-deck.ts` · `src/config/games/palette.ts` · `src/components/games/registry.ts` · `src/lib/isotropy/five-score-card.ts` · `src/lib/isotropy/five-report-model.ts` · `src/app/page.tsx` (add `kathak-chakkar-l3` to `DEMO_VISIBLE_GAMES` after Level 2's id). The page at `src/app/app/games/[gameId]/page.tsx` needs no change: Level 2 added the gate line.

### Step 0 · Check Levels 1 and 2 and set up

- If `node_modules` is missing, run `npm install`.
- Confirm these exist: every file in the table of section 5, both earlier levels' engines, layers and configs. If any is missing: blocker.
- Confirm that `src/config/games/kathak-chakkar-l3.config.ts` and `src/games/kathak-chakkar-l3/` do not exist (otherwise: blocker).
- Run the type check and the test suite once. Write down the baseline. If any Kathak test is failing: blocker.
- Read, to learn the real names: `src/lib/kathak/kathak-round.ts`, `src/lib/kathak/kathak-turn.ts`, `src/games/kathak-chakkar-l2/activity.ts`, `src/games/kathak-chakkar-l2/types.ts`, `src/components/games/kathak-chakkar-l2/game-layer.tsx`, `src/lib/kathak/kathak-report.ts`, `src/lib/kathak/kathak-lock.ts`, `src/components/games/shared/kathak-level-gate.tsx`, `src/components/games/shared/kathak-stage.tsx`. Skim `kathak-fx.ts`, `kathak-audio.ts`, `kathak-hud.ts` and `kathak-test-body.ts` for their exports only.

### Step 1 · Config and pre-game wiring

Create the config (section 11). Make the edits to `index.ts`, `intro-media.ts`, `instruction-deck.ts` and `palette.ts`.

Check: the type check.

### Step 2 · The change of direction in the shared modules

Make sure the round module accepts this level's plan (eight quarters, a turning point after four, a second segment) and the turn tracker reports the turning point, the second segment's start and direction, both segments' times and steps, the change pause, and the stall at the turning point; add the place names of 6.4. If any of it already exists, use it as it is.

Check: the type check, and the pure tests of 13.1.

### Step 3 · The stage scene and its sounds

Build section 7: the `stage` scene in `KathakStage`, the new drawing in `kathak-fx.ts`, the new sounds in `kathak-audio.ts`. Do this before the layer, so the layer can use them.

Check: the type check.

### Step 4 · The engine and the layer

Create `src/games/kathak-chakkar-l3/` (the same six files) and `src/components/games/kathak-chakkar-l3/game-layer.tsx` and `report-view.tsx`, by copying Level 2's and changing only what this level changes: the ids and names, the turn plan, the 90-second limit, the change roll and "And back.", the story beats and voice lines of 6.6 and 7.1, the scene `stage`, the countdown line, and the raw data of section 8. Level 3 writes no clean-run record (no level follows it). Extend the scripted performer for Level 3 (a full turn, a half-second pause at the turning point, a full turn back, hands joined at the stop) and make the preview page load this level's layer when `level` is 3. The preview has no lock.

Add the registry entry.

Check: the type check, and the engine tests of 13.2.

### Step 5 · The lock

Build section 9.

Check: the type check, and the lock tests of 13.3.

### Step 6 · Score card and report

Build section 10 and its two edits.

Check: the tests of 13.4.

### Step 7 · The launcher

`src/app/page.tsx`: add `kathak-chakkar-l3` to `DEMO_VISIBLE_GAMES` after `kathak-chakkar-l2`.

Check: the wiring tests of 13.5.

### Step 8 · Full check, then the look

Run section 14. Then section 15, once.

### Step 9 · Hand-off (section 16)

---

## 13 · Tests

Drive the real engine with the synthetic body and the reactive driver the Level 1 tests use.

### 13.1 Pure (beside their sources)

- A full turn left then a full turn right gives eight quarters, a turning point after four, two segment times and two step counts, and the second segment's direction is right.
- A second turn that goes the same way still completes, and is flagged "did not change direction".
- Standing facing at the turning point for 3 seconds gives "stopped mid-turn" placed `change`.
- Levels 1 and 2's plans still behave exactly as before.

### 13.2 The engine (`src/games/kathak-chakkar-l3/activity.test.ts`)

1. Six calm, correct stage turns: `steadyFinishes` 6, `stumbles` 0, `cleanRun` 1, `baseScore` 120, six segments to each side, segment turn times about 7.2 seconds (45 degrees a second, from 18 degrees past square to 18 degrees short of it).
2. The stage turns alternate their starting direction, starting to the left; the change roll and "And back." come at every turning point; the tabla stops only after the second segment.
3. A stage turn whose second segment does not change direction: `noChangeTurns` 1, and that segment is filed under the direction turned.
4. A stall at the turning point: `stumbleStoppedMidTurn` 1, `firstStumbleAt` is `change`.
5. An extra step after the stop: `stumbleExtraSteps` 1, no lamp for that turn.
6. A stage turn that has not come round within 90 seconds: filed "not finished", with the stumble.
7. Settling times are grouped by the last segment's direction.
8. A raised hand in a rest pauses for dizziness, as before.
9. Every number in the raw data is finite.
10. Level 1's and Level 2's engine test files still pass untouched.

### 13.3 The lock (add cases beside `kathak-lock.ts`)

- `kathak-chakkar-l3` with no Level 2 record is locked; with one it is open; `unlock` set to 1 opens it only outside production.
- The lock screen copy is chosen by game id: Level 3's names the Dress Rehearsal and links to it; Level 2's is unchanged.

### 13.4 Card and report (add cases to `kathak-report.test.ts`)

- The Level 3 takeaway, including the change-of-direction tip and the six-lamps tip.
- The Level 3 rows: eighteen, every label unique; `Turn size` reads `Full turn each way`; `First stumble` reads `Full turn each way, at the change of direction` for `change`; `Changed direction` reads `5 of 6` for a run with one no-change turn.
- The score card inputs give a score for the clean run and none for a run with no turn started.

### 13.5 Wiring (add cases to `src/config/games/kathak-chakkar.test.ts`)

- The Level 3 config is registered and visible; `buildActivityDeck` for it does not throw and gives six cards; its intro media has no video.
- `nextActivity` after `kathak-chakkar-l2` is Level 3's config, and after Level 3 it is null unless a later activity exists.
- The lock table gates Levels 2 and 3 only.
- Read as text: `registry.ts` and `src/app/page.tsx` contain `kathak-chakkar-l3`; the Level 3 layer contains the scene `stage`.

---

## 14 · Done means

Run the type check (`npx tsc --noEmit`), the test suite (`npx vitest run`) and the build (`npm run build`). No new type error against the baseline; every new test passes; the only failures are those in the step 0 baseline. Run the build once: fix a failure in a file you created or edited; report, and do not fix, a failure in a file you did not touch.

---

## 15 · A look, once (time-boxed)

If `scripts/kathak-shoot.mjs` exists: start the dev server on port 3111 in the background (or use the one already running), and add a level-3 shot list to its table, saving into `Claude outputs/kathak-check/level-3/`: 2 seconds into `calibrating`; 1 second into `intro` (curtain up); 1 second into the "from the wings" beat; 4 seconds into the first `turning`; 0.5 second into the first `change` (the light ring and the colour change of the trail; add `change` to the HUD stages for the moment between the turning point and the second segment's start); 1.5 seconds into the first `hold`; and the start of the first `rest`. Also open `/app/games/kathak-chakkar-l3` once with no record (the screenshot must show the lock screen) and once with `?unlock=1` (it must show the poster). Open the screenshots and judge them against the quality bar in 7.6. Fix what is clearly wrong, in at most two rounds. Stop the server if you started it.

If the script does not exist, or anything fails for a reason to do with the environment: skip this step and say so. Do not debug the environment. Never claim a look you did not take.

---

## 16 · Hand-off

A short message with:

1. Files created and files edited, one per line.
2. Anything the code made you do differently from this file, one line each (including any name that differed from section 5).
3. The results of the checks in section 14, and whether section 15 ran.
4. Every new player-facing string, for approval.
5. How the lock behaves for this level, in two lines.
6. The provisional values: the points, the 90-second limit, the stall at the turning point, and grouping the settling time by the last segment.
7. A phone checklist: perform a clean Level 2 first; open `/app/games/kathak-chakkar-l3`; stand 3 metres back; check that "And back." comes as you face the phone after the first turn, that the tabla keeps going through the change and stops only after the turn back, that turning the same way twice is accepted but noted, that a lamp lights only for a still finish, that six lamps bring the ovation and the flower shower, and that the report shows a turn time for each direction. On a laptop, `/dev/kathak?level=3` plays a scripted round without a camera.
8. What was not done.
