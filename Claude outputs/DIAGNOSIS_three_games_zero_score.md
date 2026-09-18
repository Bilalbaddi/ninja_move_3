# Why the report shows score 0 / Muscle Age 42

**Repo audited:** `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move\src`
**Games:** The Kabaddi Raiders of Haryana, The Bhangra Kickback, The Living Root Bridge
**Date:** 06 Sep 2026

---

## 1. The "42" is not a report bug

The report is doing exactly what it was told to. Trace:

```
activity.ts   →  baseScore = cleanReps × PTS_BASE        (0 reps ⇒ 0)
                 bonusScore = collectibles                (0)
ten-worlds-spine.ts
              →  preCondPct   = (0 + 0) / 120 × 100 = 0
              →  conditionedPct = 0 × ageFactor    = 0
              →  displayScore   = 0
              →  musculageRaw   = age × MUSCULAGE_MAX_FACTOR   (division guard, spine line ~78)
musculage-bonus.ts
              →  clampMusculage → age × 2.0
```

`MUSCULAGE_MAX_FACTOR = 2.0`. A player aged **21** with a score of 0 gets **42** — every time, in every one of these games. The number 42 is literally "your age, doubled, because the engine recorded zero repetitions".

So there is nothing to fix in `report-adapter.ts`, `report-view.tsx`, `GameReportV6.tsx` or the scoring spine. **The defect is in the three `activity.ts` engines: reps you actually performed are never being counted as clean.**

Secondary consequence worth knowing: because the clamp is `[max(14, age×0.5), age×2.0]`, *any* conditioned score at or below 50 shows the same 42. The report cannot distinguish "you scored 0" from "you scored 30". That is worth changing separately (see §4).

---

## 2. Three root causes, shared across all three games

### Root cause A — a rep is cancelled before it can finish (Kabaddi, Bhangra)

Both engines schedule 20 reps and, in `_processBase()`, do this at the top of every frame:

```ts
while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
  if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now);  // ← kills the rep in progress
  _activateBase(baseIdx, now);
  baseIdx++;
}
```

A rep is a **two-phase** gate: RISE, then LOWER. But the rep is force-faulted the moment the *next* scheduled rep is due. So the real budget for RISE **plus** LOWER is the inter-rep gap, not the RISE window plus the LOWER window.

Computed from `_buildBaseSchedule()` (20 reps, 500 ms → 18 500 ms, `pow(frac, 0.85)`):

| rep # | gap = total budget for RISE **and** LOWER | RISE window advertised | LOWER window advertised |
|---|---|---|---|
| 0 | 1 473 ms | 1 252 ms | 1 300 ms (Kabaddi: 400 grace + 900) / 900 ms (Bhangra) |
| 1 | 1 183 ms | 1 006 ms | same |
| 5 | 970 ms | 900 ms | same |
| 10 | 880 ms | 900 ms | same |
| 18 | **809 ms** | 900 ms | same |
| 19 | 2 500 ms | 2 125 ms | same |

Read row 18: the RISE window (900 ms) is **longer than the entire budget** (809 ms). Even a perfectly instant rise leaves 0 ms to lower. For reps 1–18 a full reverse crunch or kickback (realistically 1.5–2.5 s down-and-up) is **structurally impossible**. Only rep 0 and rep 19 have any budget at all, and rep 0 still demands rise + lower inside 1.47 s.

That alone caps these two games at 2 of 20 clean reps for a superhuman player, and 0 for a real one.

The same applies to the Final Raid / Baisakhi Beat (1 s slots, 750–1000 ms rise window, 500 ms lower) — which is why `bonusScore` is 0 too.

### Root cause B — the movement being measured is not the movement being asked for (Bhangra)

`games/bhangra-kickback/activity.ts` scores a kickback as:

```ts
const reached = knee.y <= mark.y;          // mark.y = restKneeY − kickReachY
```

i.e. **the knee must rise vertically in the image by `thighLen × 0.35`** (≈ 7 % of frame height) above where it stood at calibration.

The instruction spoken to the player is *"Kick your bent leg back and up to the mark"*. A bent-leg kickback is hip **extension** — knee travels backward (in z, invisible to a front-facing camera) and, in image space, stays level or drops slightly. It does not rise. The only movement that satisfies this check is a **front knee raise / march**, which is a different exercise and a different clinical parameter.

The file header openly documents this as a deliberate "single-axis simplification". It is not a viable simplification: a player who follows the on-screen instruction scores exactly zero, forever, regardless of timing.

### Root cause C — thresholds are absolute image coordinates with no re-baselining (all three)

Every gate compares live landmarks against a position frozen at calibration time:

| game | rise target | return target |
|---|---|---|
| Kabaddi | `cal.targetKneeY` (absolute) | `cal.restKneeY − cal.lowerToleranceY` (absolute) |
| Bhangra | `restKneeY − cal.kickReachY` (absolute) | `abs(knee.y − restKneeY) ≤ cal.lowerToleranceY` (absolute) |
| Living Root | `toeRestY − 0.028` (absolute) | heel within `0.02` of `heelRestY` (absolute) |

Nothing is expressed relative to the hip, the torso, or a rolling baseline. So any of the following permanently breaks every remaining rep in the round:

- the player shifts weight, steps, or sways (guaranteed over 30 s of dynamic work)
- the player drifts a few centimetres nearer or further from the camera
- MediaPipe re-acquires the pose slightly differently after a lost frame

Once the live rest position sits below the frozen `restKneeY`, the return check `abs(knee.y − restKneeY) ≤ 0.025` can never pass again — so even reps whose RISE succeeded fault on LOWER for the rest of the session.

---

## 3. Per-game extras

### The Living Root Bridge — additional blockers

1. **`_processReal()` only runs when all 12 landmarks are visible**, including `leftHeel/rightHeel` (29/30) and `leftFootIndex/rightFootIndex` (31/32) at `visibility ≥ 0.4`:
   ```ts
   if (roles) { _processReal(roles, now, elapsed); _processDecoy(roles, now, elapsed); }
   ```
   `pose_landmarker_lite` reports low confidence on heel and foot-index constantly — those are its weakest points, and calibration *forces the player far from the camera* (full body plus feet must be in frame). On frames where roles is null nothing advances at all — which is why the session ends with `cleanSteps = 0` **and** `flatFootedStumbles = 0`, i.e. no evidence a step was ever evaluated.

2. **The toe-lift threshold is unreachable at the required standing distance.** `TOE_LIFT_THRESH = 0.028` is an absolute fraction of frame height, not scaled to body size. Standing far enough back for feet-in-frame, the foot is roughly 25 px long at 720p; 0.028 ≈ 20 px. The toe must rise ~80 % of the foot's own on-screen length while the heel simultaneously stays inside `HEEL_STAY_TOL = 0.02` (≈ 14 px). A real toe raise lifts the toe *and* nudges the heel marker — the two gates work against each other.

3. **The hold restarts on any dropped frame.** `HOLD_MS = 450` must be continuous; `a.holding` resets to false on a single bad frame. In phase 3 the window is only **611 ms**, i.e. 161 ms of slack. One frame of noise = failed step. All 10 steps of phase 3 sit at that slack.

4. **The decoy destroys the bonus layer.** `_checkSupportShift()` faults if either ankle drifts more than `shoulderW × 0.20` (≈ 0.02–0.03) from its calibrated position. Lifting your toes *moves your ankle*. Decoys fire every 4th step, each one calls `_breakStreak()`, and pearls need 5 clean steps in a row — so `rainPearlsCollected` is 0 by construction.

### The Kabaddi Raiders of Haryana — additional notes

- The shoulder-lift fault is sticky for the whole rep and is evaluated during LOWER as well as RISE. `shoulderLiftTol = torsoLen × 0.12`; combined with root cause C, once the frozen `restShoulderY` drifts, every rep is flagged momentum-assisted.
- Calibration requires **ankles** visible (`lm[27]`, `lm[28]`) while lying supine and side-on — the very landmarks the runtime detector deliberately excludes, with the comment "the ankles pass behind the thighs". Calibration can therefore stall on the exact body position the game requires.
- `BONUS_CEILING = 84` is consistent (4 × 5 + 8 × 8), no issue there.

### The Bhangra Kickback — additional notes

- No `HOLD_GRACE_MS` at all (Kabaddi has 400 ms), so its LOWER phase is 900 ms flat — even tighter than Kabaddi's under the same schedule.
- Legs alternate via `globalRepIndex`, and the counter is shared with the Baisakhi Beat. If any base rep is skipped the leg parity flips, so the marker can appear on the leg the player is not moving.

### Shared, lower priority

- `MAX_PEARLS = 4` in Living Root but `BONUS_CEILING = 30` (6 pearls) in its `scoring.ts` — 20 of the 30 bonus points are unreachable, so the bonus layer is silently capped at 67 %.
- The report cannot tell 0 from 30: `clampMusculage` floors the visible result at `age × 2.0`. Every failed session in every game reads identically.

---

## 4. What to hand to Claude Code

Four prompts, in this order:

1. `FIX_KABADDI_RAIDERS_HARYANA.md`
2. `FIX_BHANGRA_KICKBACK.md`
3. `FIX_LIVING_ROOT_BRIDGE.md`

Each is self-contained and anti-hallucination: exact file, exact current code, exact replacement, exact gate. They can be run in any order and in separate sessions — they touch disjoint files, apart from the shared decision recorded in each one's §0.

Run them one at a time and re-test the game on camera after each. Do **not** let a session "fix" `ten-worlds-spine.ts`, `musculage-bonus.ts`, the report adapters or `GameReportV6.tsx` — those are correct and are shared by 27 games.
