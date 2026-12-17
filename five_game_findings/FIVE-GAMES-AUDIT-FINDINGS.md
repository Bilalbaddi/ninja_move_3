# Five Games — Independent Audit Findings

Audited: `Kriya_ninja_move` (zip `Kriya_ninja_move__36_`), branch state at commit `f2096d3`.
Games: The Bhangra Kickback, The Kabaddi Raiders of Haryana, The Zanskar Ice Crossing, The Bihu Boat Race, The Nagada Duel.

Prompts checked against:
- `five-games-FUN-and-JOINT-FOCUS-PROMPT.md` (the master spec)
- `files46.zip` — the four per-game AUTO prompts (Zanskar, Kabaddi, Bihu, Nagada)
- `files45.zip` — Prompt A (compliance audit), Prompt B (rep-count fix), Prompt C (orb feedback)

**Verdict: the measurement half of the work landed. The presentation half did not. The two games you report as miscounting were also the only two whose rep budget was cut in half by an earlier fix.**

---

## 0. What WAS delivered (credit where due)

Verified present in code, not just in reports:

| Item | Evidence |
|---|---|
| Shared fun layer | `src/lib/fun/` — event-bus, streak-meter, act-banner, particles, audio-manager, trophy-shelf, cosmetic-scheduler, prng, kill-switch (each with a `.test.ts`) |
| Shared Joint Focus layer | `src/lib/joint-focus/` — spotlight, range-gauge, body-map, smoothing, side-mapping, orbs, orb-runtime, orb-tones, orbs-draw |
| Orbs (Prompt C) | `*.orbs.ts` configs for bhangra, kabaddi, zanskar, bihu; none for nagada (correct per Prompt C) |
| Theme configs | `*.theme.ts` for all five |
| Kill switch | `src/lib/fun/kill-switch.ts` — `?fun=0`, defaults to enabled, SSR-safe |
| Per-rep log | `repLog` / `RepLogEntry` in all five `activity.ts` + `types.ts` |
| Derived ceilings | `BASE_CEILING` / `BONUS_CEILING` / `TOTAL_CEILING` exported from each `scoring.ts` |
| Session recording + replay | `src/games/*/replay.test.ts`, `docs/DEBUG_SESSION_RECORDING.md`, `?debug=1` "Download session" button |
| Diagnostics | `?debug=1` overlay + `window.__KRIYA_DIAG()` in all five game-layers |
| QA checklists | `docs/qa/{bhangra,kabaddi,bihu,nagada,zanskar}-QA-checklist.md` |
| Tags | `pre-fun-*`, `fun-*`, `audit-fixed-*`, `orbs-*`, `pre-orbs` all present |
| Test suites | 6–19 test files per game |

So Prompts A, B and C were all run to completion. The gap is not laziness — it is that **every prompt's acceptance criterion was a passing test, and "does this look like a village akhara" is not a test.** The work converged on what could be asserted.

---

## 1. Why the games look the same as the old version

### 1.1 No story-world scene was ever built (the core issue)

Each of the five game-layers renders exactly three visual surfaces:

1. `<video>` — raw mirrored camera
2. `<canvas ref={canvasRef}>` — the pre-existing skeleton + engine marker drawing
3. `<canvas ref={funCanvasRef}>` — the "fun" canvas

The fun canvas draw loop (`bhangra-kickback/game-layer.tsx:267–318`, same shape in all five) draws:
- a teal `ctx.arc()` spotlight ring
- `orbRuntime.frame(...)`
- `particles.forEachActive(...)` → a 3px amber `ctx.arc()` per particle

That is the entire visual upgrade.

Count of scene art in the game-layers:

```
bhangra-kickback         <img|<svg: 0    gradient|backgroundImage: 0
kabaddi-raiders-haryana  <img|<svg: 0    gradient|backgroundImage: 0
nagada-duel              <img|<svg: 0    gradient|backgroundImage: 0
bihu-boat-race           <img|<svg: 2    gradient|backgroundImage: 0
zanskar-ice-crossing     <img|<svg: 3    gradient|backgroundImage: 0
```

(The 2–3 SVGs in Bihu/Zanskar are the mini body-map figure, not scene art.)

**Missing entirely:** the champion drummer and the fire tug-of-war bar (Nagada), the defender line and floodlit mud pitch (Kabaddi), the rival boat and riverbank crowd (Bihu), the akhara rows and dancers (Bhangra), the creeping frost and warmth pulse (Zanskar). Every one of these is named in the spec (§3.1) and in each per-game prompt (§7).

### 1.2 The particle pool is constructed, updated, drawn — and never filled

`new ParticlePool(48)` exists in all five (`bhangra:207, kabaddi:271, bihu:277, nagada:243, zanskar:265`).
`particles.update(16)` and `particles.forEachActive(...)` run every frame.

**`particles.spawn()` call count per game-layer:**

```
bhangra-kickback         0
kabaddi-raiders-haryana  0
bihu-boat-race           0
zanskar-ice-crossing     0
nagada-duel              1   ← nagada-duel/game-layer.tsx:298
```

Nagada's single call spawns one particle at a hard-coded `x: 0.5, y: 0.45`, drawn as a 3px amber dot.

So in four of five games the "world reacts to every rep" requirement produces **literally nothing on screen**, and the per-frame particle loop is pure overhead.

Also note `particles.update(16)` passes a fixed 16 ms instead of a real delta — particle lifetimes drift with frame rate.

### 1.3 The fun layer is text, not visuals

| Spec asked for | What ships |
|---|---|
| Act visual identity — light, colour, crowd size, weather | A centred text line (`actState.showBanner` → `<p>{currentAct.label}</p>`) |
| Mini body map with the working muscle group shaded | A text label `<p>{bodyMapState.label}</p>` — except Kabaddi, which has a real 96×48 SVG (`kabaddi-raiders-haryana/body-map-figure.tsx`) |
| Range gauge — an arc filling next to the active joint | A percentage number in a black box |
| Streak meter charging toward the collectible | Five 8×8px dots |
| Collectible flies into the top-right tally | Nothing — the tally number increments |
| Seeded cosmetic surprises (camel, kite, lamp boat) | A **sentence**: `nagada-duel/game-layer.tsx:833–840` renders `"A camel caravan crosses the dunes"` as text in a box |
| End screen: haul animates in, item presented, "Perform again" | Three lines of text in a black box |

`COSMETIC_LABELS` at `nagada-duel/game-layer.tsx:81–88` is the clearest single artefact of the gap: the spec's "cosmetic surprise events" were implemented as English descriptions of events that never happen.

### 1.4 The theme configs carry no art direction

All five `*.theme.ts` files are 79–96 lines and contain only: act labels + start times, joint maps, `streakWindow`/`maxCollectibles` (imported from `activity.ts`), a `cosmeticsPool` of strings, a collectible threshold, and `voiceLineKeys`.

**No palette. No act colours. No background or sprite references. No rival definition.** There is nothing for a scene renderer to draw even if one existed.

### 1.5 Zero new assets shipped

`public/games/<slug>/` contains only `*-hero`, `*-card`, `*-scene` images — all pre-existing, and used by the **pre-game briefing** (`config.isotropySetup.sceneImage`), not in-game.

Every game-layer carries a variant of this comment:

> `// No assetUrl anywhere yet, so every key falls back to the existing synthesized tone/speech call.`

So:
- All game audio is the same old synth tones from each game's `audio.ts`.
- The spec's **audio-first requirement for the three lying-down games** (Kabaddi supine, Zanskar supine, Bihu prone — §3.3) is unmet. Those patients cannot see the screen, and the audio did not change.
- Voice lines are live `speechSynthesis`, not the pre-recorded files the spec required.

### 1.6 The pre-game flow is unchanged

All five configs set `usesIsotropySetup: true`, so they run the same `PosterBriefingLayer` → `LevelConfirmAboutYouLayer` → camera consent path as every other game in the repo. Nothing before the camera view looks different either.

---

## 2. Why The Bhangra Kickback and The Kabaddi Raiders miscount reps

Six causes. The first two explain most of what a patient actually sees.

### 2.1 The cue budget was halved — in these two games only

| Game | Base reps | Points/rep | Spec | File |
|---|---|---|---|---|
| **Kabaddi** | **8** | 15 | ~20 × 6 | `kabaddi-raiders-haryana/activity.ts:46` |
| **Bhangra** | **10** | 12 | ~20 × 6 | `bhangra-kickback/activity.ts:81` |
| Zanskar | 20 | 6 | 20 × 6 | untouched |
| Bihu | 15 | 8 | 15 × 8 | untouched |
| Nagada | 30 | 4 | 30 × 4 | untouched |

An earlier fix cycle (`FIX_KABADDI_RAIDERS_HARYANA.md`, `FIX_BHANGRA_KICKBACK.md`) reduced the counts so that `riseWindow + holdGrace + lowerWindow` would fit between cues, then raised points-per-rep to keep base = 120.

Consequences for the patient:
- They perform continuously for 30 s (~20 reps) and the HUD reads "Tucks 6/8". The tally is roughly half of what they did — this *is* the "reps not counted properly" report.
- One missed rep now costs **15 points** in Kabaddi (12.5% of the whole base score) and **12** in Bhangra. Scores jump in huge steps and feel arbitrary.
- The movement is now slow and sparse: Kabaddi cues every 2.5 s with 2.2 s gaps of nothing, which is neither the spec's tempo nor a "raid".

### 2.2 The on-screen tally never includes the special-moment reps

```
bhangra-kickback/activity.ts:839-840   countValue: cleanKicksCompleted,  countTotal: GAME.BASE_KICK_COUNT   // 10
kabaddi-raiders-haryana/activity.ts:878-879  countValue: cleanTucksCompleted, countTotal: GAME.BASE_TUCK_COUNT  // 8
```

Baisakhi Beat kicks increment `baisakhiBeatKicksCompleted`; Final Raid tucks increment `finalRaidTucksCompleted`. Both are **scored** (`_getRawData().bonusScore`) but never added to `countValue`.

A flawless run therefore performs 15 credited reps (Bhangra) or 13 (Kabaddi) while the tally tops out at 10 / 8. The screen and the score genuinely disagree.

Prompt B asked for a test that "the on-screen tally, the per-rep log and the scored rep count are always equal". `count-plumbing.test.ts` passes because it compares the base counter with the base counter. The special-moment path was never included.

### 2.3 The rest-latch lockout — the silent killer

**Kabaddi.** A single module-level flag:
```
activity.ts:274   let signalRested = true;
activity.ts:538   if (frac <= _lowerTolFrac()) signalRested = true;
activity.ts:541   if (frac >= 1 && signalRested) { ... }
activity.ts:548   signalRested = false;              // on reach
```
`_step()` — the only place `signalRested` is written — runs **only while a rep is active or trailing**. `_processBase` returns early once `a.resolved` (`:574`), so frames between cues are not evaluated at all.

A patient who rests with knees partly flexed (the normal resting position for a reverse crunch) never produces a frame with `frac <= _lowerTolFrac()` inside a cue window. From that point on, **every rep fails `rise-timeout` regardless of how good the tuck is**, with no message and no visible reason.

**Bhangra.** Same bug, per-leg, and worse:
```
activity.ts:300   const legRested = { LEFT: true, RIGHT: true };
activity.ts:525   if (Math.abs(extension) <= GAME.EXTENSION_LOWER_TOL_K) legRested[a.leg] = true;
activity.ts:530   const across = !leaning && legRested[a.leg] && extension >= GAME.EXTENSION_TARGET_K;
activity.ts:538   legRested[a.leg] = false;
```
A leg is only stepped during **its own** cue — every second cue. If the right leg is parked between 0.12 and 0.35 thigh-lengths of extension (a very natural post-kick stance), `legRested.RIGHT` can never become true again, and **every remaining RIGHT cue for the rest of the round faults**. Half the game stops counting, silently.

Secondary effect of the same line: `across` requires `legRested` AND `extension >= TARGET`, so a patient whose leg is already at or past the target when the cue fires cannot score that rep at all.

### 2.4 The lower windows are too short for the target patient

| | Base lower | Special-moment lower |
|---|---|---|
| Bhangra | 900 ms | **500 ms** (`BAISAKHI_LOWER_WINDOW_MS`) |
| Kabaddi | 900 ms + 400 ms grace | **500 ms** (`FINAL_RAID_LOWER_WINDOW_MS`) |

The patient population is 40–70, often in mild pain, told to "lower with control". 900 ms is tight; 500 ms in the special moment is not achievable with control. The rep feels completed and logs as `lower-timeout`. This is under-counting that the patient experiences as the game being broken.

### 2.5 Bonus ceilings collapsed — these two games no longer grade on the same scale

```
REACHABLE_RAID_POINTS = floor(BASE_TUCK_COUNT 8 / STREAK_WINDOW 5) = 1
Kabaddi BONUS_CEILING = 1×5 + 5×8 = 45     (spec 84)   TOTAL = 165  (spec 204)

REACHABLE_DHOL_BEATS  = floor(BASE_KICK_COUNT 10 / STREAK_WINDOW 5) = 2
Bhangra BONUS_CEILING = 2×5 + 5×8 = 50     (spec 84)   TOTAL = 170  (spec 204)
```

Zanskar (84), Bihu (75) and Nagada (114) are all at spec.

`computeMuscleMood({ bonusScore, bonusCeiling })` is fed each game's own ceiling, so **two of the five games now derive muscle mood from a different denominator than the other three.** That is a clinical comparability defect in the Musculage, not just a display bug — and it is not something a patient or a doctor can see.

### 2.6 Bhangra's side-on signal has no side-swap protection

```
activity.ts:413   _extension = ((hip.x - knee.x) * aspect * cal.facingSign) / cal.thighLen
```
Side-on, the two knees overlap in the image and MediaPipe routinely swaps `LEFT_KNEE`/`RIGHT_KNEE` for a few frames. The shared holder built for exactly this — `src/lib/joint-focus/side-mapping.ts` — is imported by **nothing except its own test**:

```
$ grep -rn "side-mapping" src/ --include=*.ts --include=*.tsx | grep -v "\.test\."
src/lib/joint-focus/side-mapping.ts:2: * side-mapping.ts — MediaPipe can swap which physical side a LEFT/RIGHT ...
```

So the engine has no swap protection at all. A swap during a kick either credits the wrong leg or drops the rep. The wrong-leg check that does exist (`~:800`) is display-only and never faults or corrects.

---

## 3. Other gaps against the prompts (lower priority, but real)

1. **Reduced motion disables feedback rather than reducing it.** `if (!reducedMotionRef.current) particles.update(16)` — with `prefers-reduced-motion`, particles stop entirely. The spec (§3.4) says *reduce* shake/particles, *keep* feedback.
2. **Fun-layer performance budget never measured on device.** `perf-budget.bench.test.ts` and `orbs-perf.bench.test.ts` measure in jsdom with a fake canvas, not a mid-range Android.
3. **The spotlight uses a hard-coded colour** (`#00E5CC`) in every game rather than the game's theme, so all five spotlights look identical.
4. **Nagada has no `.orbs.ts`** — correct per Prompt C — but it also therefore has no compensation feedback at all for the half-push-up trick.
5. **`docs/qa/*` exist but the real-device pass was never run** (that's on you, not on the model — but it is why none of this was caught before deploy).

---

## 4. What I could not verify

- Test suite results and `tsc --noEmit` — `node_modules` was excluded from the zip, so nothing could be executed. All findings above are from reading source.
- Actual on-device frame rates and MediaPipe swap frequency.
- Whether `Kriya_Top_5_Games_Combined.docx` (the original spec referenced by every prompt) still matches; it was not in the upload.

---

## 5. Recommended order of work

1. **Rep counting** (§2.1–2.4, 2.6) — Bhangra + Kabaddi. Nothing else matters if the numbers are wrong.
2. **Ceiling comparability** (§2.5) — falls out of fixing §2.1.
3. **Scene renderer + real particles + audio assets** (§1) — all five.
4. **Reduced-motion, spotlight theming, on-device perf** (§3).

The paste-ready Claude Code prompt for steps 1–3 is in `FIVE-GAMES-FIX-PROMPT.md`.
