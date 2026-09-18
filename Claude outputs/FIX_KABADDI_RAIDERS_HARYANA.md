# FIX — The Kabaddi Raiders of Haryana: every clean tuck scores 0

Repo root: `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`

## §0 — Ground rules (read before touching anything)

1. **Do not modify** `src/lib/scoring/ten-worlds-spine.ts`, `src/lib/scoring/musculage-bonus.ts`, `src/components/reports/**`, or `src/components/games/kabaddi-raiders-haryana/report-adapter.ts`. They are correct and shared with 26 other games. The reported "Muscle Age 42" is `age × 2.0`, the standard clamp for a score of 0 — it is a *symptom*, not the bug.
2. Every file in this repo is mixed CRLF/LF. **Preserve each file's existing line endings.**
3. Do not invent constants. Where this prompt gives a number, use exactly that number. Where it asks you to derive one, derive it from code already in the file and say so in a comment.
4. Gates after every change: `npx tsc --noEmit` and `npm run lint` must both be clean. `npm run build` fails on `next/font` in sandbox — that is pre-existing and unrelated; ignore it.
5. Do not touch any other game directory.

## §1 — The confirmed defect

**File:** `src/games/kabaddi-raiders-haryana/activity.ts`

A tuck is a two-phase gate: `RISE` (knees curl to `cal.targetKneeY`) then `LOWER` (knees return near `cal.restKneeY`). But `_processBase()` force-faults the rep in progress the instant the next scheduled tuck is due:

```ts
while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
  if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now);
  _activateBase(baseIdx, now);
  baseIdx++;
}
```

So the real budget for RISE **+** LOWER is the inter-tuck gap, not `windowMs + HOLD_GRACE_MS + LOWER_WINDOW_MS`.

Gaps produced by the current `_buildBaseSchedule()` (verified by running it — 20 reps across 500…18500 ms with `Math.pow(frac, 0.85)`):

```
rep  0: gap 1473   rise window 1252
rep  1: gap 1183   rise window 1006
rep  2: gap 1093   rise window  929
rep  3: gap 1038   rise window  900
rep  5: gap  970   rise window  900
rep 10: gap  880   rise window  900   ← window LONGER than the whole budget
rep 18: gap  809   rise window  900   ← window LONGER than the whole budget
rep 19: gap 2500   rise window 2125
```

`LOWER` needs `HOLD_GRACE_MS (400) + LOWER_WINDOW_MS (900) = 1300 ms` on top of the rise. Reps 1–18 therefore cannot be completed by any human. `cleanTucksCompleted` ends at 0, `baseScore = 0`, and because raid points require 5 clean tucks in a row, `bonusScore = 0` as well.

Two further confirmed problems in the same file and its calibration:

- **Absolute-coordinate drift.** `cal.targetKneeY`, `cal.restKneeY` and `cal.restShoulderY` are frozen image coordinates captured once at calibration. Nothing re-baselines them. As soon as the player settles, shifts, or MediaPipe re-acquires the pose slightly differently, `kneePos.y >= cal.restKneeY - cal.lowerToleranceY` can never be satisfied again, so even a successful RISE always faults on LOWER.
- **Calibration demands landmarks the runtime deliberately excludes.** `src/games/kabaddi-raiders-haryana/calibration.ts` `_getRoles()` requires ankles `lm[27]`/`lm[28]` at `visibility ≥ 0.4` while the player lies supine and side-on. `activity.ts`'s own `RuntimeRoles` comment says the ankles "pass behind the thighs/far leg at the exact moment a tuck folds the knees toward the chest". Calibration can stall on exactly the body position the game requires.

## §2 — Change 1: give a rep the time it actually needs

**File:** `src/games/kabaddi-raiders-haryana/activity.ts`

### 2.1 Rebuild the base schedule around the true rep cost

Replace `_buildBaseSchedule()` so the inter-tuck gap is never smaller than the worst-case time one rep takes, and derive that from the constants already in `GAME` rather than a magic number.

Add to the `GAME` object, immediately after `LOWER_WINDOW_MS`:

```ts
  // The minimum wall-clock cost of one complete tuck: the rise window plus
  // the full lower allowance. The scheduler must never place the next tuck
  // closer than this, or the rep in progress is cancelled before it can
  // finish (this was the zero-score defect).
  MIN_REP_COST_MS: 0, // computed below in _buildBaseSchedule
```

…and rewrite `_buildBaseSchedule()` to:

```ts
function _buildBaseSchedule(): ScheduledTuck[] {
  const n = GAME.BASE_TUCK_COUNT;
  const start = 500;
  const end = GAME.FINAL_RAID_START_MS - 1500;

  // A rep costs (rise window) + (hold grace) + (lower window). The schedule
  // must give it at least that much before the next rep pre-empts it.
  const riseWindow = Math.min(
    GAME.RISE_WINDOW_FIRST,
    Math.max(900, Math.floor((end - start) / Math.max(1, n - 1)) - (GAME.HOLD_GRACE_MS + GAME.LOWER_WINDOW_MS)),
  );
  const repCost = riseWindow + GAME.HOLD_GRACE_MS + GAME.LOWER_WINDOW_MS;

  // Uniform cadence — the pow(0.85) ramp made the LAST reps the tightest,
  // which is the opposite of the intended warm-up-then-quicken feel and is
  // what pushed every late rep below its own rise window.
  const spacing = Math.max(repCost, Math.floor((end - start) / Math.max(1, n - 1)));

  const out: ScheduledTuck[] = [];
  for (let i = 0; i < n; i++) {
    out.push({ timeMs: start + i * spacing, windowMs: riseWindow });
  }
  return out;
}
```

**Then fix the count/duration arithmetic that this exposes.** With `spacing = repCost` and the current constants, 20 reps no longer fit inside 18.5 s. Resolve it by reducing `BASE_TUCK_COUNT` to whatever fits, and — this is mandatory — keep the base ceiling at 120 by recomputing `PTS_BASE`:

```
PTS_BASE = 120 / BASE_TUCK_COUNT      // must divide evenly
```

`TEN_WORLDS_BASE_CEILING` is 120 and is shared across every Ten Worlds game; `cleanTucksCompleted × PTS_BASE` must still reach exactly 120 on a perfect run. Pick the largest `BASE_TUCK_COUNT` that (a) fits `start + (n-1) × spacing ≤ end` and (b) divides 120 evenly. Print the chosen values in your summary. Update every hard-coded `20` and `/20` in:

- `activity.ts` HUD label `Tuck x/20`
- `src/components/games/kabaddi-raiders-haryana/game-layer.tsx` initial `tucksText: '0/20'` and the HUD default state
- `src/components/games/kabaddi-raiders-haryana/report-adapter.ts` — `(rawData.cleanTucksCompleted / 20) * 100` and the stat `${rawData.cleanTucksCompleted}/20`
- `src/games/kabaddi-raiders-haryana/types.ts` — the `// out of 20` comment

### 2.2 Do the same for the Final Raid

`_buildFinalRaidSchedule()` places 8 tucks 1000 ms apart with rise windows of 1000→750 ms and `FINAL_RAID_LOWER_WINDOW_MS = 500`. Same defect: a rep costs up to 1500 ms and gets 1000 ms.

Reduce `FINAL_RAID_TUCK_COUNT` so that `span / count ≥ FINAL_RAID_RISE_WINDOW_FIRST + FINAL_RAID_LOWER_WINDOW_MS`, and recompute `PTS_FINAL_RAID` so `BONUS_CEILING` in `src/games/kabaddi-raiders-haryana/scoring.ts` still equals `MAX_RAID_POINTS × PTS_RAID_POINT + FINAL_RAID_TUCK_COUNT × PTS_FINAL_RAID`. Update the `BONUS_CEILING` constant and its doc comment, and every `/8` in `report-adapter.ts` (`finalRaidStat`) and `types.ts`.

### 2.3 Stop the pre-emption from being silent

In `_processBase()`, a tuck that is pre-empted mid-LOWER is currently counted the same as one never attempted. Change the pre-emption branch so a rep already in `LOWER` is *resolved on its merits* rather than faulted:

```ts
while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
  if (activeBase && !activeBase.resolved) {
    // A rep that reached the top and was still lowering when the next
    // marker fell is a completed rise, not a missed rep.
    if (activeBase.phase === 'LOWER') _resolveBaseClean(activeBase, now);
    else _resolveBaseFault(activeBase, now);
  }
  _activateBase(baseIdx, now);
  baseIdx++;
}
```

Apply the equivalent change in `_processFinalRaid()` (there the pre-emption currently just sets `resolved = true`, silently discarding the rep — make a `LOWER`-phase rep count toward `finalRaidTucksCompleted` if `!shoulderFaulted`).

## §3 — Change 2: make the gates relative, not absolute

**File:** `src/games/kabaddi-raiders-haryana/activity.ts`

Introduce a slow rolling baseline so drift cannot permanently disqualify the player. Add to `GAME`:

```ts
  // Rolling re-baseline of the resting knee/shoulder height. Slow enough that
  // a tuck cannot drag it, fast enough to absorb postural drift over 30s.
  REST_BASELINE_EMA: 0.02,
```

In `createActivityEngine`, add module-local state:

```ts
  let restKneeYLive = 0;
  let restShoulderYLive = 0;
  let restPrimed = false;
```

Reset both in `_resetState()` (`restPrimed = false`).

In `_onFrame`, after `kneePos` / `shoulderY` are computed and **only when no tuck is active or the active tuck is unresolved and still in `RISE` before any upward travel** — i.e. when the body is at rest — update the baselines:

```ts
    // Re-baseline only while the knee is at or below its current resting
    // height (i.e. NOT mid-tuck), so a tuck can never drag the baseline up.
    if (kneePos !== null && shoulderY !== null) {
      if (!restPrimed) {
        restKneeYLive = cal.restKneeY;
        restShoulderYLive = cal.restShoulderY;
        restPrimed = true;
      } else if (kneePos.y >= restKneeYLive - cal.lowerToleranceY) {
        const b = GAME.REST_BASELINE_EMA;
        restKneeYLive = b * kneePos.y + (1 - b) * restKneeYLive;
        restShoulderYLive = b * shoulderY + (1 - b) * restShoulderYLive;
      }
    }
```

Then replace every use of the frozen values inside `_processBase()` and `_processFinalRaid()`:

| current | replacement |
|---|---|
| `cal.targetKneeY` | `restKneeYLive - (cal.restKneeY - cal.targetKneeY)` |
| `cal.restKneeY - cal.lowerToleranceY` | `restKneeYLive - cal.lowerToleranceY` |
| `cal.restShoulderY - cal.shoulderLiftTol` | `restShoulderYLive - cal.shoulderLiftTol` |

Do the same substitution in `_markPos()` so the drawn marker follows the live baseline, and in the `drawShoulderGroundedIndicator` call in `_onFrame`.

Keep `cal.targetKneeY` as the *reach distance* source — only the origin becomes live.

## §4 — Change 3: unblock calibration

**File:** `src/games/kabaddi-raiders-haryana/calibration.ts`

`_getRoles()` requires shoulders, hips, knees **and ankles**. The ankles are occluded in the required supine side-on pose and the runtime detector already excludes them for that exact reason.

Drop the ankles from the visibility gate, and derive `ankleMid` defensively:

```ts
function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
  const lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  // Ankles are NOT part of the gate: lying side-on they pass behind the far
  // leg during the tuck, which is why activity.ts's RuntimeRoles excludes
  // them too. They are still captured for ankleMid when available.
  if (![ls, rs, lh, rh, lk, rk].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftHip: lh, rightHip: rh,
    leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra,
  };
}
```

`ankleMid` is stored in `CalibrationData` but never read by `activity.ts` — confirm that with a grep before relying on it, and if that holds, this is safe.

Also update the two checklist labels and the two `speak()` strings that say "shoulders, hips, knees and ankles" so the on-screen copy matches what is actually being checked.

## §5 — Change 4: make a bad score legible (small, do it last)

`clampMusculage` floors the visible result at `age × 2.0`, so a score of 0 and a score of 30 both read "42" and the player cannot tell them apart. **Do not change the clamp** — it is shared. Instead, in `src/components/games/kabaddi-raiders-haryana/report-adapter.ts`, when `score === 0`, set `heroEyebrow` to a copy line that says no clean tuck was recorded and points at framing, and set `focus` to the framing guidance rather than a training cue. One `if`, no logic changes elsewhere.

## §6 — Verification (mandatory, do not skip)

1. `npx tsc --noEmit` — zero errors.
2. `npm run lint` — clean.
3. **Prove the schedule.** Write a throwaway script under `scripts/` that imports `_buildBaseSchedule` (export it temporarily if needed) and prints, for every rep: `timeMs`, `gap to next`, `windowMs`, and `gap - (windowMs + HOLD_GRACE_MS + LOWER_WINDOW_MS)`. **Every row of that last column must be ≥ 0.** Paste the table into your summary. Do the same for `_buildFinalRaidSchedule`.
4. **Prove the ceiling.** Assert `BASE_TUCK_COUNT × PTS_BASE === 120` and `MAX_RAID_POINTS × PTS_RAID_POINT + FINAL_RAID_TUCK_COUNT × PTS_FINAL_RAID === BONUS_CEILING`.
5. **Prove the score.** Call `computeKabaddiRaidersScore` with a perfect run (`baseScore: 120`, `bonusScore: BONUS_CEILING`, `age: 21`) and with a zero run, and print `displayScore` and `musculage` for both. Perfect must give `displayScore 100`; zero must give `42`.
6. Grep the whole game for stale literals: `grep -rn "/20\|/8\b" src/games/kabaddi-raiders-haryana src/components/games/kabaddi-raiders-haryana` — no hit may still refer to the old counts.

## §7 — Report back

State: the chosen `BASE_TUCK_COUNT`, `PTS_BASE`, `FINAL_RAID_TUCK_COUNT`, `PTS_FINAL_RAID`; the schedule table from §6.3; the four numbers from §6.5; and every file you touched. If any change in §2 forces a different `BASE_TUCK_COUNT` than you expected, say so explicitly rather than adjusting `TEN_WORLDS_BASE_CEILING`.
