# FIX — The Living Root Bridge: no step is ever evaluated

Repo root: `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`

## §0 — Ground rules (read before touching anything)

1. **Do not modify** `src/lib/scoring/ten-worlds-spine.ts`, `src/lib/scoring/musculage-bonus.ts`, `src/components/reports/**`, or the shared report template. They are correct and shared with 26 other games. "Muscle Age 42" is `age × 2.0` — the standard clamp for a score of 0. Symptom, not cause.
2. Mixed CRLF/LF across the repo. **Preserve each file's existing line endings.**
3. Do not invent constants. Numbers given here are exact; anything derived must be derived from constants already in the file, with a comment saying how.
4. Gates: `npx tsc --noEmit` and `npm run lint` clean. `npm run build` fails on `next/font` in sandbox — pre-existing, unrelated, ignore.
5. **Ground rule from the original build spec that still holds:** this activity has no rush/time-pressure bonus layer. Do not add one.
6. Do not touch any other game directory.

## §1 — Defect 1 (the primary one): the whole engine is gated on the two least reliable landmarks

**File:** `src/games/living-root-bridge/activity.ts`, `_onFrame`

```ts
if (lm) {
  drawSkeleton(lm, ctx, w, h);
  const roles = _getRoles(lm);
  if (roles) {
    _processReal(roles, now, elapsed);
    _processDecoy(roles, now, elapsed);
  }
}
```

`_getRoles()` returns `null` unless **all twelve** of hips, knees, ankles, heels (29/30), foot indices (31/32) and shoulders clear `VIS_MIN = 0.4`.

Heel and foot-index are `pose_landmarker_lite`'s weakest points, and calibration *forces the player far from the camera* — `feetNotCut` plus full-body-in-frame. So on a large share of frames `roles` is null, and on those frames **nothing at all advances**: no step is activated, no step is resolved, no deadline is checked.

Diagnostic signature to confirm on the player's session: if `cleanStepsCompleted === 0` **and** `flatFootedStumbles === 0`, no step was ever evaluated — which is different from "the player failed every step". Check this first; it is the fastest way to confirm the cause.

### Fix

Split the frame handler into two responsibilities. Scheduling and deadline expiry must run on **every** frame; the pose-dependent gate runs only when landmarks are available.

```ts
    // Scheduling and deadline expiry must never depend on landmark quality —
    // a frame the camera could not read is not a step the player failed.
    const roles = lm ? _getRoles(lm) : null;
    _processReal(roles, now, elapsed);
    _processDecoy(roles, now, elapsed);
```

Change `_processReal(roles: LandmarkRoles | null, ...)` and `_processDecoy(roles: LandmarkRoles | null, ...)` to accept null, and inside them:

- always run the `while` scheduling loop;
- when `roles === null`, **extend the active step's deadline by the blind interval** rather than letting it expire. Add `lastSeenMs` to `ActiveStep` (set it at activation and on every sighted frame) and do:
  ```ts
    if (!roles) {
      const dt = Math.max(0, now - a.lastSeenMs);
      a.deadlineMs += dt;
      if (a.holding) a.holdStartMs += dt;   // a blind frame must not restart the hold
      a.lastSeenMs = now;
      return;
    }
    a.lastSeenMs = now;
  ```
  This is the exact pattern `src/games/kabaddi-raiders-haryana/activity.ts` already uses in `_processBase` — copy its shape so the two engines stay consistent.

Additionally, **narrow `_getRoles` to what is actually used**. `_footLift()` reads only heel and foot-index; `_checkSupportShift()` reads only ankles; nothing reads hips, knees or shoulders at runtime. Requiring twelve landmarks when four are used is the largest single cause of null frames. Reduce the gate to `leftHeel, rightHeel, leftFootIndex, rightFootIndex, leftAnkle, rightAnkle`, and lower `VIS_MIN` for the foot landmarks specifically to `0.25` with a comment explaining that `pose_landmarker_lite` under-reports foot confidence at the standing distance this activity requires.

## §2 — Defect 2: the toe-lift and heel-stay thresholds fight each other

**File:** `src/games/living-root-bridge/activity.ts`

```ts
  TOE_LIFT_THRESH: 0.028,   // absolute fraction of frame height
  HEEL_STAY_TOL: 0.02,      // absolute fraction of frame height
```

Both are **absolute** fractions of frame height, not scaled to the player's on-screen size. Standing far enough back that the feet are in frame, the foot is roughly 25 px long at 720p; `0.028` ≈ 20 px. The toe must rise about 80 % of the foot's own on-screen length while the heel marker stays inside 14 px. Lifting the toes rotates the foot about the heel, which moves the heel landmark too — so the two gates work against each other, and the harder the player tries, the more likely the heel gate fails.

### Fix

Scale both thresholds to the player's foot, measured at calibration.

In `src/games/living-root-bridge/calibration.ts`, capture a per-foot length at `_lock()` (EWMA it the same way as the other fields):

```ts
    // On-screen foot length, used to scale the toe-lift / heel-stay gates so
    // they mean the same thing regardless of how far back the player stands.
    footLen: Math.max(0.02, (leftFootLen + rightFootLen) / 2),
```
where each `footLen = Math.hypot(toe.x - heel.x, toe.y - heel.y)` for that foot. Add `footLen: number` to `CalibrationData` in `src/games/living-root-bridge/types.ts`.

Then in `activity.ts` replace the two constants with fractions of `cal.footLen`:

```ts
  TOE_LIFT_K: 0.35,     // toe must rise 35% of its own foot length
  HEEL_STAY_K: 0.45,    // heel may move up to 45% of a foot length
```

and in `_footLift()`:

```ts
    const heelsDown = Math.abs(heelY - heelRestY) < cal.footLen * GAME.HEEL_STAY_K;
    return { lifted: ema > cal.footLen * GAME.TOE_LIFT_K, heelsDown };
```

`0.35` is chosen because a normal standing toe raise clears roughly a third to a half of the foot's length; state that reasoning in a comment. Do not tune further without a real capture.

## §3 — Defect 3: the hold restarts on a single bad frame, inside windows that have 161 ms of slack

**File:** `src/games/living-root-bridge/activity.ts`

`HOLD_MS = 450` must be *continuous* — `a.holding` is set back to `false` on any frame where `inHold` is false, discarding all accumulated hold time.

Verified schedule from `_buildRealSchedule()` (phases 6 / 8 / 10 steps across 0–10 s / 10–20 s / 20–30 s):

```
steps  0– 5 : window 1019–1409 ms   slack over the 450 ms hold: 569–959 ms
steps  6–13 : window  764–1154 ms   slack: 314–704 ms
steps 14–23 : window       611 ms   slack: 161 ms      ← all ten of the final steps
```

161 ms of slack means: after the marker appears, the player has 161 ms to get the toes up before the 450 ms hold can no longer fit. One noisy frame and the step is lost. Compounding this, `src/components/games/living-root-bridge/game-layer.tsx` drops frames adaptively (`if (frameCount % adaptiveSkip !== 0) return;`, `adaptiveSkip` up to 3) — at 10 evaluations per second a 450 ms hold is sampled roughly four times, and one bad sample restarts it.

### Fix, in this order

1. **Make the hold tolerant.** Accumulate hold time instead of requiring an unbroken run, allowing a short lapse:
   ```ts
     // A dropped or noisy frame must not discard the hold the player has
     // already earned. Accumulate, and only decay after a sustained lapse.
     HOLD_LAPSE_GRACE_MS: 150,
   ```
   Track `a.holdAccumMs` and `a.lastInHoldMs`; add the frame delta to `holdAccumMs` while `inHold`, and reset only when `now - a.lastInHoldMs > HOLD_LAPSE_GRACE_MS`. Resolve clean when `holdAccumMs >= HOLD_MS`.

2. **Give phase 3 real slack.** `_buildRealSchedule()` must guarantee `windowMs >= HOLD_MS + WINDOW_SLACK_MIN` for every step. Add `WINDOW_SLACK_MIN: 450` to `GAME` and clamp:
   ```ts
     const windowMs = Math.max(GAME.HOLD_MS + GAME.WINDOW_SLACK_MIN, Math.min(GAME.WINDOW_MS_MAX, Math.round(gap * 0.65)));
   ```
   Then reduce `PHASE_STEP_COUNTS` until every phase's spacing accommodates that window. The counts must still sum to a total that divides 120 evenly — `PTS_REAL = 120 / totalSteps` — because `TEN_WORLDS_BASE_CEILING` is 120 and shared. Print the chosen counts and `PTS_REAL`.

3. **Stop the frame skipper from starving the hold.** In `game-layer.tsx`, cap `adaptiveSkip` at 2 rather than 3 for this game, with a comment that a 450 ms hold needs at least ~15 evaluations per second.

Update every hard-coded `24` / `/24` that the new total changes:
`activity.ts` (`Step x/24`, `stepsText`), `game-layer.tsx` (`stepsText: '0/24'`), `report-adapter.ts` (`${rawData.cleanStepsCompleted}/24`, and the `earlySteps`/`lateSteps` divisor of 12), `types.ts` (`// out of 24`, `// out of 12`). The early/late split in `_resolveStepClean` uses `a.idx < 12` — change it to `a.idx < totalSteps / 2`.

## §4 — Defect 4: the decoy makes the bonus layer unreachable

**File:** `src/games/living-root-bridge/activity.ts`

```ts
  SUPPORT_SHIFT_TOL_K: 0.20,   // fraction of shoulderW
  ...
  const tol = bl.shoulderW * GAME.SUPPORT_SHIFT_TOL_K;   // ≈ 0.02–0.03
  const lShift = _dist2d(roles.leftAnkle, bl.leftAnkleRest);
```

Lifting your toes moves your ankle — that is the anatomy of the movement being tested. So the decoy check fires on the player's own correct execution. Decoys are scheduled every 4th step (`DECOY_STRIDE = 4`), each hit calls `_breakStreak()`, and a rain pearl needs 5 clean steps in a row (`STREAK_WINDOW = 5`). The two are arithmetically incompatible: **`rainPearlsCollected` is 0 by construction**, so `bonusScore` is 0 even in a session where steps do register.

### Fix

1. **Measure lateral weight shift, not total ankle displacement.** Vertical ankle movement is the toe raise itself. Compare **x only**, and use the *non-stepping* foot as the reference — the stepping foot is supposed to move:
   ```ts
     // A wet-root fault is a sideways weight transfer onto the other foot, not
     // the vertical ankle travel that the toe raise itself produces. Compare
     // the horizontal axis only, and only on the foot that is NOT stepping.
     const supportSide = activeStep?.side === 'RIGHT' ? 'LEFT' : 'RIGHT';
   ```
2. Raise the tolerance to `shoulderW * 0.35` and add a **dwell**: the shift must persist for 200 ms before it counts, so a single frame of noise cannot fault the player. Add `SUPPORT_SHIFT_DWELL_MS: 200`.
3. Change `DECOY_STRIDE` from 4 to 6 so a decoy cannot land inside every pearl window. With `STREAK_WINDOW = 5`, a stride of 6 leaves at least one clean run of 5 reachable per stretch. State the arithmetic in a comment.

## §5 — Defect 5: absolute coordinates never re-baseline

`leftHeelRestY`, `rightHeelRestY`, `leftToeRestY`, `rightToeRestY`, `leftAnkleRest`, `rightAnkleRest` are all frozen at calibration and never updated. Over 30 s of standing balance work the player drifts. Once the live resting toe sits below the frozen `toeRestY`, `liftRaw = toeRestY - toeY` is negative at rest and the player must lift further and further to clear the threshold — until they cannot.

### Fix

Add a slow rolling re-baseline, updated **only while no step is active**, so a toe lift can never drag the baseline:

```ts
  // Slow re-baseline of the resting toe/heel height, updated only between
  // steps. Absorbs postural drift over the 30s round; too slow for a single
  // toe lift to move it.
  REST_BASELINE_EMA: 0.03,
```

Track `leftToeRestLive`, `rightToeRestLive`, `leftHeelRestLive`, `rightHeelRestLive`, prime them from `cal` on the first sighted frame, and update them in `_onFrame` when `activeStep === null || activeStep.resolved`. Use the live values in `_footLift()` in place of `bl.leftToeRestY` etc. Do the same for the ankle rest positions used by `_checkSupportShift()`.

## §6 — Defect 6 (small): the bonus ceiling is 50 % unreachable

`src/games/living-root-bridge/scoring.ts` sets `BONUS_CEILING = 30` ("6 rain pearls × 5"), but `activity.ts` sets `MAX_PEARLS = 4`, so only 20 points are attainable. The doc comment already admits this. `computeMuscleMood`'s rule 6 tests `bonusScore >= 0.5 × bonusCeiling`, so the mismatch shifts that gate.

Fix by making the ceiling match the engine: `BONUS_CEILING = MAX_PEARLS × PTS_PEARL`. Import the values rather than restating them if the module boundary allows; otherwise assert the equality in a comment and in the §7 verification. **Do not raise `MAX_PEARLS` to 6** without checking that the new `PHASE_STEP_COUNTS` from §3 can produce six non-overlapping runs of five clean steps — with 24 steps it cannot (24 / 5 = 4 complete runs).

## §7 — Verification (mandatory)

1. `npx tsc --noEmit` — zero errors.
2. `npm run lint` — clean.
3. **Prove the schedule.** Temporarily export `_buildRealSchedule` and `_buildDecoySchedule`, run them in a throwaway `scripts/` file, and print per step: `timeMs`, `side`, `gap`, `windowMs`, `windowMs - HOLD_MS`. **Every value of the last column must be ≥ `WINDOW_SLACK_MIN`.** Print the decoy times too and confirm no decoy falls inside a run of five consecutive real steps. Paste both tables.
4. **Prove the ceiling.** Assert `totalSteps × PTS_REAL === 120` and `MAX_PEARLS × PTS_PEARL === BONUS_CEILING`.
5. **Prove the score.** Call `computeLivingRootBridgeScore` at age 21 with a perfect run (`baseScore: 120`, `bonusScore: BONUS_CEILING`) and a zero run. Perfect must give `displayScore 100`, `musculage 20`; zero must give `displayScore 0`, `musculage 42`.
6. **Prove the blind-frame handling.** Write a unit-style harness that drives `_processReal` with a null-roles frame stream for 2 s and asserts that `flatFootedStumbles === 0` — a camera that cannot see the player must never manufacture faults.
7. `grep -rn "/24\|/12\|TOE_LIFT_THRESH\|HEEL_STAY_TOL\|SUPPORT_SHIFT_TOL_K" src/games/living-root-bridge src/components/games/living-root-bridge` — no stale hit.

## §8 — Report back

State: the new `PHASE_STEP_COUNTS`, `totalSteps`, `PTS_REAL`, `MAX_PEARLS`, `BONUS_CEILING`; both tables from §7.3; the four numbers from §7.5; the result of §7.6; and every file touched. Call out explicitly whether the player's failing session showed `flatFootedStumbles === 0` — if it did, §1 was the primary cause and everything else is hardening.
