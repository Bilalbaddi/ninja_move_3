# Stapu Champion · Level 3 · The Final

Build prompt for Claude Code. Repo: `Kriya_ninja_move` (Next.js 14, client-only, vitest). Game id `stapu-champion-l3`.

**To run it:** keep this file in the repo at `Claude outputs/STAPU_CHAMPION_L3_THE_FINAL.md`, open Claude Code at the repo root, and send:

```
Read "Claude outputs/STAPU_CHAMPION_L3_THE_FINAL.md" and build it exactly as written, step by step.
```

**Needs Levels 1 and 2 first.** This is a separate activity with its own route, config, engine, score and report. It reuses the shared Stapu modules those builds created. Step 0 checks they exist.

---

## 0 · How to work on this (read first)

The design is finished. Your job is to build it, not to decide it.

1. **No planning phase.** Do not enter plan mode, do not write a design document, do not audit the repo.
2. **One step at a time, in the order of section 12.** For each step: read only the files that step names, write the code, run that step's check, move on. Keep a todo list with one item per step.
3. **Everything you need is here.** When a detail is missing, copy what Stapu Level 1 does and keep going. Do not weigh alternatives.
4. **When this file and the code disagree, the code wins.** Levels 1 and 2 were built by earlier sessions and may have named something a little differently from this file. Use the name that exists. Adapt in the smallest way, add one line to your hand-off notes, keep going.
5. **Two strikes.** If the same check fails twice for the same reason, stop and tell me what failed and what you tried.
6. **Search and read only under `src/`, `public/` and `scripts/`.** Never read or edit `.claude/worktrees/` (an old copy of the repo); ignore any search hit inside it. Ignore the legacy folders at the repo root and every other file in `Claude outputs/` and `docs/`.
7. **Do not open these files in full.** Use Grep: `src/components/games/isotropy-flow/isotropy-flow-shell.tsx`, `src/components/games/bhangra-kickback/game-layer.tsx`, `src/components/games/nagada-duel/game-layer.tsx`, `src/styles/isotropy-flow.css`, `src/lib/isotropy/score-card-copy.ts`, `src/config/games/launcher-cards.ts`, `src/components/games/registry.ts`.
8. **Do not change Levels 1 and 2.** Their behaviour, data, copy and tests stay exactly as they are. You may add to the shared Stapu modules; you may not change what they do for the other two levels. Touch nothing else you were not asked to touch.
9. **Keep your messages short.**
10. **Stop and ask me only for these four blockers:**
    - Step 0 finds Level 1 or Level 2 missing, or their tests failing.
    - `src/config/games/stapu-champion-l3.config.ts` or `src/games/stapu-champion-l3/` already exists.
    - A test of an existing activity (Levels 1 and 2 included) can only pass by changing that activity's behaviour, score or copy.
    - A file this prompt tells you to copy from does not exist and has no obvious equivalent.

---

## 1 · What you are building

**Stapu Champion** is a balance activity built on stapu, the childhood hopscotch game.

**The story so far.** It is the summer holidays and the whole lane is playing stapu. The lane champion challenged you. You warmed up on a small court, then the champion drew a bigger one and you found your farthest reach.

**This level, The Final.** The real stapu, with the whole lane watching. The boxes are back at the Level 1 distance, about half the leg length. Now the player **hops**: standing on one leg with the other foot in the air and hands on hips, they hop into the lit box, hold the landing still for 2 seconds, and hop back to the centre. Five rounds of the two boxes on one leg, then five on the other: 20 hops in all.

**What the doctor reads from it:** clean landings per leg; how quickly each leg becomes steady after a hop, left against right; slips by type (free foot touched down, extra hop, hands off hips); and how much the standing knee, hip and trunk moved during the hold.

**Safety, from the source document.** A chair back stays within reach. Level 3 opens only after a clean Level 2. It is not for anyone with a recent leg injury unless a clinician has cleared it. The shell asks its pain question only once a day, so it cannot be relied on here: that warning is written on the poster, on the lock screen and on an instruction card (sections 9 and 11). Add no extra question screen.

---

## 2 · Decisions already made (do not reopen)

| # | Decision |
|---|---|
| 1 | Game id `stapu-champion-l3`. Player-facing name `Stapu Champion · Level 3`. Level name `The Final`. |
| 2 | Leg one hops on the **right** leg with the **left** foot in the air (the left foot moves first, as in the other levels). Leg two is the mirror. |
| 3 | Two boxes at `0.50 LL` either side of a centre mark: one on the free leg's side, one on the standing leg's side. |
| 4 | An attempt runs from take-off until the player is back at the centre. Steadiness and the extra-hop rule belong to the 2-second hold. The free foot and the hands are watched all the way back. |
| 5 | Between attempts the free foot may come down to rest at the centre. From take-off until the player is back at the centre it must stay up. (The source document does not speak about resting between hops; this allowance is a decision to confirm.) |
| 6 | A landing that does not become steady inside the 2 seconds is "not steady in time": not clean, not a slip. |
| 7 | **The lock.** Level 3 opens only when this device holds a clean Level 2 record (`hasCleanRun('stapu-champion-l2')`): both legs, no slips, no reaching for the chair. It is a device-level check. Outside production, `?unlock=1` opens it for testing. |
| 8 | No clock is shown. Nothing rewards speed. Silent cap: 270 seconds on the play clock. The config's `durationSeconds: 180` is only the typical length printed on cards. |
| 9 | The score is local, through the Ten Worlds spine: **6 points per clean landing**, ceiling 120, no bonus. Provisional. |
| 10 | Flow, placeholders, canvas crop and report rules: the same as Levels 1 and 2. `sortOrder: 203`. Not in `PLAY_ORDER`. |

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

## 4 · The flow: the same as Levels 1 and 2

Same nine stages, same components: poster, intake, instruction cards, camera permission, calibration, 3-2-1, the round, score card, detailed report. One thing is added in front: the lock screen (section 9), which a player sees instead of the poster until Level 3 is open.

- **Landing and "how it works" backdrops stay black placeholders.** Use `/games/stapu-champion/placeholder-black.svg` for `isotropySetup.poster.heroImage` (`heroFit: 'cover'`) and for the `INTRO_MEDIA['stapu-champion-l3']` poster, with no `video`. Do not add Stapu to `SCENES` in `src/components/games/shared/instruction-scene/settings.ts`.
- Calibration: the shared Stapu gate, unchanged (both feet down, hands on hips). The one-leg stance is checked by the engine at the start of each hop, not by calibration.
- The line under the 3-2-1: `Hop in. Hold still.` Pass it as the calibration engine's `countdownLine` option.

---

## 5 · What the shared modules already do (do not rebuild)

| File | What it gives you |
|---|---|
| `src/lib/stapu/stapu-geometry.ts` | `visibleFrame`, the unit conversion, leg length `LL`, shoulder width `SW`, the floor-level test, the court-room test, smoothing, the unsure test |
| `src/lib/stapu/stapu-calibration.ts` | The gate and the 3-2-1. Hands the engine `LL`, `SW`, floor lines, hand baselines, the direction of the player's left side |
| `src/lib/stapu/stapu-slips.ts` | Hands off hips and reached for support (used here as they are), plus the tap-level slips (not used here) |
| `src/lib/stapu/stapu-control.ts` | Knee wobble, hip drop, trunk lean |
| `src/lib/stapu/stapu-fx.ts`, `stapu-palette.ts` | Chalk strokes, the stone, the puff, the smudge, the skeleton, the mirrored-text helper, the countdown; the colours |
| `src/lib/stapu/stapu-audio.ts`, `stapu-hud.ts` | Cues, speech, the HUD state, the HUD mapping and the messages |
| `src/lib/stapu/stapu-report.ts` | `stapuTakeaway(level, raw)` and `stapuMeasuredRows(level, raw)`, with branches for Levels 1 and 2 |
| `src/lib/stapu/stapu-lock.ts` | `recordCleanRun` and `hasCleanRun` (Level 2 writes the record) |
| `src/lib/stapu/stapu-test-body.ts` | `stapuBody(pose)` for tests and `stapuDemoFrame(level, tMs)` for the preview page |
| `src/components/games/shared/stapu-lane.tsx` | The scenery, with `afternoon` and `golden` scenes drawn |
| `src/components/games/shared/stapu-report-view.tsx` | The report view the registry needs |
| `src/app/dev/stapu/page.tsx` and its client component | The development preview at `/dev/stapu?level=` |

The rules those modules enforce:
- Every timer reads the **play clock** (`clock.nowMs() - heldMs`). A pause or a hold freezes everything at once.
- The round **holds** (no counting, no clock) while tracking is unsure or the player is too far. (Levels 1 and 2 also hold on their body-relative court-room rule; this level replaces that rule, see 6.1.)
- The canvas is `object-cover` like the video, and the engines are told the visible frame, so the boxes sit at the player's real feet.
- Support touches are counted and logged with their time, never scored.
- The first cue of each leg names the standing leg, and three slipped or supported attempts in a row bring up the 6-second rest card. Both carry over to this level.
- In raw data a leg is named by the leg the player was **standing on**: `standRight…`, `standLeft…`. Here that is the hopping leg.

---

## 6 · The round

Build the hop logic as one new pure module, `src/lib/stapu/stapu-hops.ts` (the hop court, the attempt state machine, the landing and time-to-steady detector), and a thin engine around it. All distances are in `LL`.

### 6.1 The court

- **Centre mark:** where the hopping ankle is when the leg begins.
- **Position `p`:** the hopping ankle's sideways offset from the centre, positive toward the free leg's own side.
- **Boxes:** free-side box at `p = +0.50`, standing-side box at `p = -0.50`. Landing zone half-width `0.15`. Centre zone half-width `0.15`.
- The court is fixed on the floor for the leg. It does not follow the player during an attempt.
- **Court room is measured from the court, not from the body.** The player leaves the centre on purpose here, so the shared body-relative rule must not run during this round. Instead: whenever the court is placed or re-centred, both boxes' far edges (`0.65 LL` either side of the centre mark) must be inside the visible frame with the 3% margin. If they are not, hold with "Step back to the middle." and place the court when the player stands where it fits. Once placed, a court that fits keeps fitting: a player holding still in a box never triggers this hold.

### 6.2 One attempt

1. `ready` — the player is on one leg with the correct foot lifted (see below), the hopping ankle is in the centre zone at floor level, hands on hips, steady for 400 ms. The box lights. A 6-second window opens.
2. `flight` — the hopping ankle leaves the centre zone. Slip detection runs from here.
3. `landed` — the hopping ankle is inside the lit box's zone and within `0.05 LL` of the ankle floor line for 80 ms. The first of those frames is `t0`.
4. `hold` — 2000 ms from `t0`. Watch for slips (6.3), measure the time to steady (6.4) and the control measures. Cue on screen: "Hold."
5. `back` — cue "Hop back." The attempt is over when the hopping ankle has been in the centre zone at floor level for 500 ms. The free foot and the hands are still watched here; steadiness and extra hops are not.

A miss, or a slip in flight, has no hold: go straight to `back` (the player may already be at the centre).

Outcome, decided when the attempt is over:
- **clean landing** — landed in the lit box, became steady inside the hold, no slip from take-off until back at the centre.
- **slipped** — any slip from take-off until back at the centre.
- **not steady in time** — landed, no slip, but never steady inside the hold. Count `unsettledLandings`. Not clean, not a slip.
- **missed** — the window ran out with no landing in the box, or the foot came to rest at floor level outside the box for 300 ms, and there was no slip.

**Which foot is up.** Write this small rule in `stapu-hops.ts`, on top of the shared floor-level test:
- A foot is **lifted** when it has not been at floor level for 150 ms. A free foot whose ankle visibility is under 0.4 also counts as lifted: in a front view a foot on the floor is always visible, so an unseen foot is tucked behind the standing leg.
- A foot is **down** when it has been at floor level for 100 ms.
- Leg one needs the left foot lifted and the right foot down; leg two the mirror.
- Because of this, the free ankle is **not** a required landmark in this level. The unsure test here needs the shoulders, the hips, both knees, the hopping leg's ankle and the wrists.

Rules that stop the round hanging:
- In `ready` with the free foot down for 6 s: cue "Lift your left foot." (or right). At 15 s: file the attempt as missed and move on.
- The wrong foot lifted: cue "Other leg." Nothing is counted and the box does not light.
- Only in `ready`, before the box lights: on one leg and steady but outside the centre zone for 1.5 s, slide the whole court (300 ms) so its centre is under the player, then carry on. This never runs in `flight`, `hold` or `back`.
- In `back` for 6 s without returning: cue "Hop back to the middle." At 10 s: re-centre the court on the player and go to `ready`.

### 6.3 Slips and support

Counted only from take-off until the player is back at the centre. Each type at most once per attempt. `slips` is the number of attempts with at least one slip.

| Type | Raw key | Rule |
|---|---|---|
| Free foot touched down | `slipFootDown` | From take-off until back at the centre: the free foot is down (visible and at floor level for 100 ms). In flight that is a step, not a hop |
| Extra hop | `slipHop` | In `hold`, after a 250 ms grace from `t0`: the hopping ankle rises more than `0.08 LL` above the ankle floor line for 80 ms, or moves more than `0.10 LL` sideways from where it landed for 150 ms |
| Hands off hips | `slipHandsOff` | The shared rule, unchanged, from take-off until back at the centre |
| Reached for support | `supportTouches` | The shared rule, unchanged. Not a slip |

Keep the `slipLog` as the other levels do, support touches included.

### 6.4 Time to steady

After `t0`, find the first moment from which **both** of these stay true for a continuous 400 ms: the hip mid-point's sideways speed (measured over the last 100 ms) is under `0.20 LL` per second, and its sideways position stays within `0.04 LL` of where it was at that moment. The time to steady is that moment minus `t0`. If the hold ends with no such moment, the landing is "not steady in time" and contributes no time.

Per leg, save the **median** over that leg's **clean** landings, in seconds with one decimal. A leg with no clean landing saves nothing.

All the numbers in 6.1 to 6.4 are named, exported constants with a one-line reason. They are starting values to be tuned on a phone.

### 6.5 The round

- Leg one: hop on the right leg, left foot up. Five rounds, each round the free-side box then the standing-side box. 10 attempts.
- Switch: the shared 6-second `ActivitySwitch` card: `eyebrow="Leg one done"`, the title "Now hop on your left leg" with the second line "Move your chair to your other side", gems for leg one's clean landings out of 10.
- Leg two: the mirror. 10 attempts.
- The round ends after 20 attempts, or at 270 s on the play clock, filing what was done.
- Spoken: leg one "The final. The whole lane is watching. Stand on your right leg. Hop into the glowing box and hold still." Leg two "Swap legs. Stand on your left leg." End "Well done. Your results are ready."

---

## 7 · The screen: the lane at dusk

Same place, the last light of the day. The whole lane has come out to watch.

### 7.1 Scenery: add the `dusk` scene to `StapuLane`

Keep the layout, positions and behaviour of the other scenes. For `scene="dusk"`:

- **Light:** a deeper indigo wash on the top 30% (`rgba(43,47,85,0.30)` to clear) and a low warm glow along the kerb. Still never more than 8% opacity over the middle of the screen.
- **String lights:** the flag string now carries small warm bulbs between the flags, each with a soft marigold glow, twinkling gently and out of step.
- **Friends:** five. Three on the bottom left, two on the bottom right. The champion stands by the slate as in Level 2.
- **Slate:** title `The Final`. The player's row counts clean landings; the champion's row is full at 20.
- **Whole-lane cheer:** a longer cheer (1400 ms): every friend's arms up, two bounces, the string lights flashing brighter once. Triggered by a new prop, `bigCheerKey`.

Do not change how the `afternoon` and `golden` scenes look.

### 7.2 Floor (new functions in `stapu-fx.ts`; do not change the other levels' drawing)

- **The court:** a chalk centre mark (a small chalk cross inside a dashed ring) and two chalk boxes, each `0.30 LL` wide to match the landing zone, lying on the floor as trapezoids, numbered 1 and 2 in chalk. The lit box fills with breathing marigold.
- **The hold ring:** when the player lands, a chalk ring around the box fills round over the 2 seconds. It turns marigold the instant the body is steady.
- **The stone hops with the player:** it arcs from the centre into the box (350 ms) when the player takes off. When the hold ends steady and without a slip it lands with the chalk puff and a chime. On a slip, a miss or "not steady in time" it rolls back to the centre. The slate's tally stroke is added when the attempt is over and clean.
- **Slip:** the smudge across the centre mark's ring, the coral tint at the feet, a low scuff.
- The body as light, the held wash and the mirrored numerals as the other levels do them.

### 7.3 HUD, messages, markers

- `ActivityHud`: `remainMs={null}`, `score={null}`, phase dots for the leg with the label `Right leg` or `Left leg` (the hopping leg), `tally={{ value: cleanLandings, total: 20, label: 'landings' }}`, the `Slip` chip.
- Cues (`TIER_ACTION`): "Stand on your right leg." or "Stand on your left leg." (the start of a leg) · "Lift your left foot." · "Other leg." · "Hold." · "Hop back." · "Hop back to the middle." · "Hands on your hips." Court room and framing as the other levels.

| PDF marker | On screen |
|---|---|
| The stone slides into the box with a chalk puff | The stone hops in with the player and lands with the puff on a clean landing; a new tally stroke on the slate |
| My score sits beside the champion's on a chalk scoreboard | The slate: clean landings against the champion's 20 |
| Lane friends cheer | At every clean round (both boxes clean). The whole lane cheers at the end of a leg with every landing clean |
| The chalk line smudges when I slip | The smudge, the coral tint, the friends lean in |

Quality bar: the lit box and the hold ring must be obvious from three metres; a clean landing, a slip and "not steady in time" must each look different; nothing in the scenery may sit over the body, the court or HUD text.

---

## 8 · Raw data and the score

`RawGameData` in `src/games/stapu-champion-l3/types.ts`. A measure the run did not produce is an optional field left out, never `0`.

```
gameId: 'stapu-champion-l3'
level: 3
elapsedSec                    seconds on the PLAY clock, one decimal, never above 270
attempts, missed
landings                      landings in a box
cleanLandings                 0-20
standRightClean, standLeftClean          0-10 each (the hopping leg)
unsettledLandings
standRightSettleSec?, standLeftSettleSec?   median time to steady, one decimal; left out when that leg had no steady landing
slips, standRightSlips, standLeftSlips
slipFootDown, slipHop, slipHandsOff
supportTouches
standRightKneeWobblePct?, standLeftKneeWobblePct?, standRightHipDropPct?, standLeftHipDropPct?, standRightTrunkLeanPct?, standLeftTrunkLeanPct?   measured during the hold
legsCompleted                 0, 1 or 2
restBreaks
cleanRun                      1 when both legs finished with no slips and no support touches; else 0
heldMs, pauseCount, pausedTotalMs
baseScore                     Math.min(120, cleanLandings * 6)
bonusScore                    0
slipLog: [{ t, type, leg, attempt }]
```

- `scoring.ts`: `computeStapuL3Score(raw, age)` through `computeTenWorldsScore`. Above the points constant: "Provisional, uncalibrated. To be confirmed by the clinical owner against published single-leg hop and landing norms."
- The layer's `onComplete`: `rawScore = Math.round(cleanLandings / 20 * 100)`, `duration = Math.round(elapsedSec)`.

---

## 9 · The lock: Level 3 opens only after a clean Level 2

A safety rule from the source document. Build it small and exactly like this.

1. `src/lib/stapu/stapu-lock.ts` (exists from Level 2; if it does not, create it with `recordCleanRun` and `hasCleanRun` on the `localStorage` key `kriya.cleanRun.v1.<gameId>`, inside `try/catch`). Add:

```ts
/** The game whose clean run on this device opens each gated game. */
export const STAPU_LOCKED_BY: Readonly<Record<string, string>> = Object.freeze({
  'stapu-champion-l3': 'stapu-champion-l2',
});
export function isLockGated(gameId: string): boolean {
  return gameId in STAPU_LOCKED_BY;
}
/** Pure. `unlockParam` is the value of `?unlock=`; it only counts outside production. */
export function resolveLock(gameId: string, has: (id: string) => boolean, unlockParam: string | null, isProduction: boolean): 'open' | 'locked' {
  const requires = STAPU_LOCKED_BY[gameId];
  if (!requires) return 'open';
  if (!isProduction && unlockParam === '1') return 'open';
  return has(requires) ? 'open' : 'locked';
}
```

2. `src/components/games/shared/stapu-level-gate.tsx`, a client component taking `{ config }`. Its state starts as `'checking'` and is resolved in an effect with `resolveLock(config.id, hasCleanRun, new URLSearchParams(window.location.search).get('unlock'), process.env.NODE_ENV === 'production')`.
   - `'checking'`: an empty dark screen (`min-h-screen`, the page's own background class).
   - `'open'`: `<IsotropyFlowShell key={config.id} config={config} />`.
   - `'locked'`: the lock screen. A full-screen dark card in the style of the poster screen. Read lines 170 to 205 of `src/components/games/isotropy-setup/poster-briefing-layer.tsx` and reuse the eyebrow's, the title's and the hook's classes, and the `PillButton` component from `src/components/games/isotropy-setup/pill-button.tsx` with `palette={getGamePalette(config.id)}`. Title: `Level 3 opens after a clean Level 2`. Line: `Perform The Big Court on both legs with no slips and without reaching for the chair, and The Final unlocks.` Second line, smaller: `The Final is a hop. Skip it if your leg, knee or ankle has been sore lately, unless your clinician has cleared you.` One `PillButton`, `Go to Level 2`, whose `onClick` calls `router.push('/app/games/stapu-champion-l2')`. One `PillButton` with `variant="ghost"`, `Back`, to `/`.
3. `src/app/app/games/[gameId]/page.tsx`: two added imports (`isLockGated`, `StapuLevelGate`) and one added line, immediately before `if (config.usesIsotropySetup) {`:

```tsx
if (isLockGated(config.id)) return <StapuLevelGate config={config} />;
```

   Nothing else in that file changes. While locked, the shell is not mounted, so no camera is requested.
4. Check that the Level 2 layer calls `recordCleanRun('stapu-champion-l2')` when its `cleanRun` is 1. If the call is missing, add that one call and nothing else.

How it meets the shell: Level 2's score card offers Level 3 as its next activity. After a clean Level 2 the record is already written, so Level 3 opens. After a Level 2 with a slip, the same button lands on the lock screen, which sends the player back to Level 2. That is intended.

This check lives on the device. A player who clears the browser's storage or changes phone performs Level 2 again; that is the safe direction. Say so in the hand-off.

---

## 10 · Score card and report

### 10.1 Score card

Add a `'stapu-champion-l3'` entry to `ADAPTERS` in `src/lib/isotropy/five-score-card.ts`: `eventNoun: 'landings'`, `score` through `computeStapuL3Score`, `takeaway: (raw) => stapuTakeaway(3, raw)`.

Add the Level 3 branch to `stapuTakeaway`:

- Headline: `${cleanLandings} of 20 clean landings`.
- Stat: the slower leg's time to steady. `{ value: '0.8 s', label: 'Time to steady', note, tone }`. Note: both legs measured and more than 0.3 s apart: `Slower on your left leg` (or right); both measured and within 0.3 s: `Both legs alike`; one leg measured: `One leg measured`. Tone `watch` when the legs are more than 0.3 s apart or the slower one is over 1.2 s, else `good`. No time to steady on either leg: the stat is `null`.
- Tip, first that applies: most frequent slip is free foot touched down: `Keep your free foot up.` · extra hop: `One hop in. Then hold still.` · hands off hips: `Keep your hands on your hips.` · any "not steady in time": `Land soft. Hold still.` · under 20 clean: `Aim for the middle of the box.` · full clean round: `That is champion standard.`

### 10.2 Detailed report

In `src/lib/isotropy/five-report-model.ts` add the `FIVE_REPORT_ENTRIES` entry (the same `ht` and `sidesNote` as the other levels; `reads: 'How cleanly you land a one-leg hop, and how quickly each leg becomes still after it.'`) and the case `case 'stapu-champion-l3': return stapuMeasuredRows(3, raw);`.

Add the Level 3 branch to `stapuMeasuredRows`. Rows in this order, every label unique:

| Label | Value |
|---|---|
| `Clean landings · left leg` | `6 of 10` |
| `Clean landings · right leg` | `8 of 10` |
| `Left and right` | From the two legs' clean landings, as Level 1 writes its gap row: `25% fewer on the left leg`, or `Within 10% of each other` with the real number, or `Not measured this run` |
| `Time to steady · left leg` | `0.6 s`, or `Not measured this run` when that leg had no steady landing |
| `Time to steady · right leg` | the same |
| `Steadying` | Both legs measured and more than 0.3 s apart: `0.5 s slower on the left leg` (or right). Both measured and within 0.3 s: `Both legs alike`. Otherwise `Not measured this run` |
| `Not steady in time` | the count |
| `Hops missed` | the count |
| `Free foot touched down` | the count |
| `Extra hop` | the count |
| `Hands left hips` | the count |
| `Reached for support` | the count |
| `Knee wobble (left · right)` | as the other levels write it |
| `Hip drop (left · right)` | as the other levels write it |
| `Trunk lean (left · right)` | as the other levels write it |

No degree sign, no milliseconds (seconds are fine). List the new strings in the hand-off for the clinical owner.

### 10.3 The registry's report view

`src/components/games/stapu-champion-l3/report-view.tsx`: a few lines that pass `gameId="stapu-champion-l3"` to the shared `StapuReportView`.

---

## 11 · Copy to use exactly

**Config** (`src/config/games/stapu-champion-l3.config.ts`, `export const stapuChampionL3Config`, the same shape as the other two):

- `id: 'stapu-champion-l3'` · `name: 'Stapu Champion · Level 3'` · `category: 'balance'` · `difficulty: 3` · `durationSeconds: 180` · `isKriya360: false` · `isVisible: true` · `isNewGame: true` · `usesIsotropySetup: true` · `sortOrder: 203`
- `description`: `Hop on one leg into each chalk box, hold the landing still, and hop back. Five rounds on each leg.`
- `isotropySetup.poster`: the placeholder, `heroFit: 'cover'`, `hook`: `The real stapu, with the whole lane watching. Hop into each chalk box on one leg, land, and hold still before you hop back. Skip this level if your leg, knee or ankle has been sore lately, unless your clinician has cleared you.`, `ctaLabel: 'Start the Final'`
- `isotropySetup.briefing`: `runLabel: 'ONE RUN · ABOUT 3 MINUTES'`, `sceneImage` the placeholder, `sceneCaption`: `The lane at dusk, string lights on, everyone out to watch the final.`, `doTiles: ['HOP INTO THE BOX', 'LAND AND HOLD']`, `movementSentence`: `Hop on one leg into the glowing chalk box, hold the landing still, then hop back to the middle. The camera reads the landing.`, `outcomeLine`: `You get a Balance score and a Muscle Age for this run.`, `ctaLabel: 'Continue'`
- `isotropySetup.levelCard`: `cardImage` the placeholder, `storyLine`: `Hop in, hold the landing, hop back: five rounds on your right leg, then five on your left.`, `tags`: `ABOUT 3 MINUTES` · `2 CHALK BOXES` · `RIGHT LEG, THEN LEFT`
- `basicInfo`: `tagline` the poster hook's first two sentences; `durationLabel: 'About 3 minutes'`; `highlights`: `Standing, whole body in frame` · `One leg, the other foot in the air` · `A chair back within reach`; `outcome`, `heroImage`, `posture` as the other levels.
- `detailedInstructions.title`: `Stapu Champion · Level 3 — The Final`; `subtitle`: `Hop into each chalk box on one leg and hold the landing still.`
- `quickSteps`: `Place your phone upright about 3 metres in front of you, with your whole body in view.` · `Keep a chair back within arm's reach, a little behind you.` · `Stand on both feet with your hands on your hips while the camera measures you.` · `Stand on your right leg with your left foot in the air. Hop into the glowing box.` · `Hold the landing still for two seconds, then hop back to the middle.` · `Five rounds of the two boxes, then swap legs.`
- `safetyNotice`: `Keep a chair back within arm's reach, a little behind you. Perform this on a floor that is not slippery, barefoot or in shoes, never in socks. Skip this level if your leg, knee or ankle has been sore lately, unless your clinician has cleared you.`
- `instructions`, `calibration`, `scoring`: as the other levels, with this level's quick steps.

**Intro media, palette:** the same values as the other levels, under the key `'stapu-champion-l3'`.

**Instruction deck** (a `TeachingDeck` constant and a `DECKS` entry). No digit other than the round length.

| Id | Eyebrow | Headline | Detail | Motion |
|---|---|---|---|---|
| `hop` | `How it works` | `Hop into the glowing box` | `On one leg, your other foot in the air, hands on hips. One hop in.` | `jump` |
| `hold` | `Then` | `Land and hold still` | `Stay steady for two seconds, then hop back to the middle.` | `hold` |
| `safe` | `Before you start` | `Chair within reach` | `Three metres back, on a floor that is not slippery. Not for a leg that has been sore lately.` | `approach` |
| `swap` | `Halfway` | `Then swap legs` | `Five rounds on your right leg, then five on your left.` | `clock` |

`lengthHeadline: 'About 180 seconds'` · `lengthDetail: 'No clock runs. Take your time between hops. It starts on its own once you are in frame.'` · `reads: 'How cleanly you land on one leg, and how quickly you become still.'`

---

## 12 · Build steps

**Existing non-Stapu files you edit (these nine, nothing else):**
`src/config/games/index.ts` · `src/config/isotropy/intro-media.ts` · `src/config/isotropy/instruction-deck.ts` · `src/config/games/palette.ts` · `src/components/games/registry.ts` · `src/lib/isotropy/five-score-card.ts` · `src/lib/isotropy/five-report-model.ts` · `src/app/page.tsx` (add `'stapu-champion-l3'` to `DEMO_VISIBLE_GAMES` after Level 2's id) · `src/app/app/games/[gameId]/page.tsx` (the lock, section 9).

### Step 0 · Check Levels 1 and 2 and set up

- If `node_modules` is missing, run `npm install`.
- Confirm these exist: every file in the table of section 5, `src/games/stapu-champion-l1/activity.ts`, `src/games/stapu-champion-l2/activity.ts`, and both levels' layers and configs. If any is missing: blocker.
- Check that `src/config/games/stapu-champion-l3.config.ts` and `src/games/stapu-champion-l3/` do not exist (else: blocker). The shared modules may already mention this id; that is fine.
- Run `npx tsc --noEmit` and `npx vitest run` once. Save the number of type errors and the failing test names as the baseline. If any Stapu test is failing: blocker.
- Read, to learn the real names: `src/games/stapu-champion-l1/activity.ts`, `src/games/stapu-champion-l1/types.ts`, `src/components/games/stapu-champion-l1/game-layer.tsx`, `src/lib/stapu/stapu-slips.ts`, `src/lib/stapu/stapu-report.ts`, `src/components/games/shared/stapu-lane.tsx`, `src/lib/stapu/stapu-lock.ts`. Skim `stapu-geometry.ts`, `stapu-fx.ts`, `stapu-hud.ts` and `stapu-test-body.ts` for their exports only.

### Step 1 · Config and pre-game wiring

Create the config (section 11). Make the edits to `index.ts`, `intro-media.ts`, `instruction-deck.ts` and `palette.ts`.

Check: `npx tsc --noEmit`.

### Step 2 · The hop detector

Create `src/lib/stapu/stapu-hops.ts` (section 6) as a pure module: no DOM, no clock of its own; it is stepped with the play clock and the smoothed landmarks.

Check: the pure tests of 13.1.

### Step 3 · The dusk scene and the hop court

Build 7.1 and 7.2 first, so the layer can use them: the `dusk` scene and the `bigCheerKey` prop in `StapuLane`, and the new drawing functions in `stapu-fx.ts` (the centre mark, the two hop boxes, the hold ring, the hopping stone).

Check: `npx tsc --noEmit`.

### Step 4 · The engine and the layer

Create `src/games/stapu-champion-l3/` (the same six files as the other levels) and `src/components/games/stapu-champion-l3/game-layer.tsx` and `report-view.tsx`, by copying Level 1's and changing only what this level changes: the ids and names, the hop court in place of the tap court, the 270 s cap, the raw data of section 8, `scene="dusk"`, `bigCheerKey`, the HUD label and tally, the countdown line, the switch card's title, the demo frames (`stapuDemoFrame(3, …)`). Keep the engine shape, the pause contract, the play clock, the holds, the camera handling and the wake lock exactly as they are.

Add the registry entry.

Add the Level 3 script to `stapuDemoFrame`: stand on both feet for 4.5 s; lift the left foot; from 5 s, ten 5-second slots hopping on the right leg, the free-side box then the standing-side box in turn. Each slot: wait 1.0 s at the centre, hop out in 0.3 s (the whole body moves `0.5 LL` sideways and the hopping ankle rises `0.12 LL` on the way), stay still for 2.6 s, hop back in 0.3 s, rest for 0.8 s; the free foot stays up throughout. In the fourth slot the free foot touches down for half a second during the hold. Then both feet down for 7.5 s; lift the right foot; the same ten slots on the left leg from 63 s; then stand still. Make the preview page load this level's layer for `?level=3` (the preview has no lock).

Check: `npx tsc --noEmit` and the engine tests of 13.2.

### Step 5 · The lock

Build section 9.

Check: `npx tsc --noEmit` and the lock tests of 13.3.

### Step 6 · Score card and report

Build section 10 and the edits to `five-score-card.ts` and `five-report-model.ts`.

Check: the tests of 13.4.

### Step 7 · Launcher

`src/app/page.tsx`: add `'stapu-champion-l3'` to `DEMO_VISIBLE_GAMES` after `'stapu-champion-l2'`.

Check: the wiring tests of 13.5.

### Step 8 · Full check, then the look

Run section 14. Then section 15, once.

### Step 9 · Hand-off (section 16)

---

## 13 · Tests

Drive the real engine with the synthetic body and a hand-cranked clock, reusing the harness of `src/games/stapu-champion-l1/activity.test.ts`. A hop in the synthetic body is the whole body translated sideways with the hopping ankle lifted for a few frames in between, and the free ankle held high throughout.

### 13.1 Pure — `src/lib/stapu/stapu-hops.test.ts`

- A landing inside the zone at floor level for 80 ms sets `t0`; a landing 0.2 short of the box centre does not.
- Time to steady: a hip that is still from `t0` gives 0.0; a hip that sways for 0.5 s and then stills gives about 0.5; a hip that sways past 2 s gives none.
- The extra-hop rule fires on a second rise after the grace, and not inside the grace.
- A free foot at floor level in flight is a foot-down; the same foot resting at the centre between attempts is not.
- A free ankle with visibility 0.2 counts as lifted and does not hold the round.
- The court re-centres after 1.5 s steady outside the centre zone.

### 13.2 Engine — `src/games/stapu-champion-l3/activity.test.ts`

1. Twenty clean hops, each landing steady at 0.5 s: `cleanLandings: 20`, `standRightClean: 10`, `standLeftClean: 10`, both settle times about 0.5, `slips: 0`, `unsettledLandings: 0`, `cleanRun: 1`, `baseScore: 120`.
2. Free foot down during the hold: `slipFootDown: 1`, that landing is not clean.
3. A second small hop after landing: `slipHop: 1`, not clean.
4. A landing that keeps swaying past 2 s: `unsettledLandings: 1`, not clean, no time recorded for it, `slips: 0`.
5. Stepping across with the free foot on the floor: `slipFootDown: 1`.
6. Landing short of the box: missed, not a slip.
7. Resting with the foot down at the centre between hops: nothing counted.
8. The wrong foot lifted: the "Other leg." cue, the box does not light, nothing counted.
9. A leg with no clean landing has no `…SettleSec` key.
10. Pause and resume, and a framing hold, in the middle of a hold: the same outcome as without them.
11. Every number in the raw data is finite; `elapsedSec` is no more than 270.
12. Free foot down during the hop back: `slipFootDown: 1`, that landing is not clean.
13. A player holding still in a box never causes the court-room hold; a court whose boxes do not fit the visible frame holds with "Step back to the middle." and lights nothing.
14. The first cue of each leg names the standing leg; three slipped landings in a row show the rest card once (`restBreaks: 1`).
15. The Level 1 and Level 2 engine test files still pass untouched.

### 13.3 The lock — add cases to `src/lib/stapu/stapu-lock.test.ts`

- `resolveLock`: a game with no requirement is open; `stapu-champion-l3` with no record is locked; with a record it is open; `unlock=1` opens it outside production and does nothing in production.
- `hasCleanRun` is false when storage throws.
- Source text: `src/app/app/games/[gameId]/page.tsx` contains `StapuLevelGate`, and it appears before `<IsotropyFlowShell`.

### 13.4 Card and report — add cases to `src/lib/stapu/stapu-report.test.ts`

Fixtures defined in the test file: a full clean run; a run where the left leg takes 0.5 s longer to steady; a run with a leg that never steadied; a run with no clean landing.

- The takeaway of 10.1 for each: the slower-leg run's note is `Slower on your left leg` with tone `watch`; the run with no time to steady has `stat: null`.
- The rows of 10.2: fifteen rows, every label unique. The slower-leg run's `Steadying` row reads `0.5 s slower on the left leg`. The never-steadied leg's time row reads `Not measured this run`. No degree sign, no `ms`.
- `scoreCardInputsFor` gives a score for the clean run and `score: null` for the run with no clean landing. If importing `five-score-card.ts` into a test fails because of another activity's module, drop this one assertion, test `computeStapu…Score` directly instead, and say so in the hand-off.

### 13.5 Wiring — add cases to `src/config/games/stapu-champion.test.ts`

- The Level 3 config is registered and visible; `buildActivityDeck('stapu-champion-l3')` does not throw and returns six cards.
- `introMediaFor('stapu-champion-l3')` has no `video`.
- `nextActivity(VISIBLE_GAME_CONFIGS, 'stapu-champion-l2')` is the Level 3 config, and for Level 3 it is null.
- `isLockGated` is true for Level 3 only.
- Source text: `registry.ts` and `src/app/page.tsx` contain `'stapu-champion-l3'`; the Level 3 layer contains `scene="dusk"`; the Level 2 layer contains `recordCleanRun('stapu-champion-l2')`.

---

## 14 · Done means

```
npx tsc --noEmit
npx vitest run
npm run build
```

No new type error against the baseline; every new test passes; the only failures are the ones in your step 0 baseline. `npm run build` once: fix a failure in a file you created or edited; report, and do not fix, a failure in a file you did not touch.

---

## 15 · A look, once (time-boxed)

If `scripts/stapu-shoot.mjs` exists: start `npx next dev -p 3111` in the background (or use the server already on that port) and capture:

1. `/dev/stapu?level=3` at 2 s, 6 s, 7 s, 9 s, 12 s, 23 s, 58 s and 66 s, counted from the demo marker (calibration, the lit box, a hold, a hop back, the next hold, the slip in the fourth slot, the switch card, leg two), into `Claude outputs/stapu-check/level-3/`.
2. `/app/games/stapu-champion-l3` once: the screenshot must show the lock screen.
3. `/app/games/stapu-champion-l3?unlock=1` once: the screenshot must show the poster.

Open the screenshots and check them against the quality bar in 7.3. Fix what is clearly wrong, in at most two rounds. Stop the server if you started it.

If the script does not exist, or anything fails for an environment reason: skip this step and say so. Do not debug the environment. Never claim a look you did not see.

---

## 16 · Hand-off

A short message with:

1. Files created and files edited, one per line.
2. Anything the code made you do differently from this file, one line each (including any name that differed from section 5).
3. The check results of section 14, and whether section 15 ran.
4. Every new player-facing string, for approval.
5. How the lock behaves, in three lines, including that it is device-level, that a chair touch in Level 2 keeps it closed, and how to open it for testing.
6. The provisional values: 6 points per clean landing, the landing, extra-hop and time-to-steady thresholds, and the rule that an unseen free foot counts as lifted. Two decisions to confirm: the free foot may rest between hops, and only Level 3 is locked (Level 2 opens without a clean Level 1).
7. A phone checklist: perform a clean Level 2 first; open `/app/games/stapu-champion-l3`; stand 3 m back; check that the box lights only on one leg, that a landing starts the hold ring, that putting the free foot down is a slip, that a wobbly landing reads "not steady in time", that the leg switch is clear, and that the report shows time to steady for each leg. On a laptop, `/dev/stapu?level=3` plays a scripted round without a camera.
8. What was not done.
