# FIX — The Bhangra Kickback: the game measures a movement nobody is asked to perform

Repo root: `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`

## §0 — Ground rules (read before touching anything)

1. **Do not modify** `src/lib/scoring/ten-worlds-spine.ts`, `src/lib/scoring/musculage-bonus.ts`, `src/components/reports/**`, or the shared report template. They are correct and shared with 26 other games. "Muscle Age 42" is `age × 2.0` — the standard clamp for a score of 0. It is a symptom.
2. Mixed CRLF/LF across the repo. **Preserve each file's existing line endings.**
3. Do not invent constants. Use the numbers given here; anything you derive must be derived from constants already in the file, with a comment saying how.
4. Gates: `npx tsc --noEmit` and `npm run lint` clean. `npm run build` fails on `next/font` in sandbox — pre-existing, unrelated, ignore.
5. Do not touch any other game directory.

## §1 — The primary defect: wrong axis

**File:** `src/games/bhangra-kickback/activity.ts`

The scoring gate is:

```ts
const mark = _markPos(a.leg);              // { x: restKnee.x, y: restKnee.y - cal.kickReachY }
const reached = knee.y <= mark.y;          // knee must RISE in image space
```

with `kickReachY = Math.max(0.04, thighLen * 0.35)` from `src/games/bhangra-kickback/calibration.ts` — roughly 7 % of frame height above the standing rest position of the knee.

The spoken instruction is:

> *"Kick your bent leg back and up to the mark, then lower it with control."*

A bent-leg kickback is **hip extension**: the knee travels backward (along the camera's z axis, which a front-facing capture cannot see) and in image space stays level or drops. It does not rise. The only movement that satisfies `knee.y <= restKneeY - 0.07` is a **front knee raise / march** — a different exercise, a different joint action, and a different clinical parameter from the one the report claims to measure.

Consequence: a player who does exactly what the game asks scores `cleanKicksCompleted = 0` in every session, forever, independent of timing or lighting. `baseScore = 0`; dhol beats need 5 clean kicks in a row so `bonusScore = 0` too; the spine then returns `displayScore 0` and `musculage = age × 2`.

The file header documents this as a deliberate "single-axis simplification, the same one Kalbelia Knee Open applies on the lateral axis". It is not a valid simplification here: Kalbelia's knee-open genuinely moves along the lateral (x) axis in a front view; hip extension moves along z, which has no front-view projection at all.

**This must be resolved by a decision, not a threshold tweak.** Pick one of the two options in §2 — do not attempt both, and do not attempt a third.

## §2 — Decision: pick ONE

### Option A (recommended) — measure hip extension properly, side-on

Change the game to a **side-on** capture, the convention already used by The Zanskar Ice Crossing, The Mallakhamb Pole and The Kabaddi Raiders of Haryana in this same repo. Side-on, hip extension is a real, large, measurable signal.

- Track `leftHip`/`rightHip` (23/24), `leftKnee`/`rightKnee` (25/26) **and** `leftAnkle`/`rightAnkle` (27/28).
- Score the kickback on the **hip–knee segment angle relative to the torso vertical**, or, if you keep it to hips and knees only, on the **horizontal (x) displacement of the knee behind the hip**, normalised by `thighLen`:
  ```
  extension = (hipX - kneeX) * facingSign / thighLen     // facingSign = +1 or -1, resolved at calibration
  ```
  A clean kickback is `extension >= EXTENSION_TARGET_K`. Derive `EXTENSION_TARGET_K` from the same 0.35 fraction the current code uses for `KICK_REACH_K` so the difficulty intent is preserved, and say in a comment that the fraction was carried over unchanged from the vertical version.
- Resolve `facingSign` during calibration by asking the player to face a wall (the ghost overlay already implies a facing) and recording whether the toe/knee sits left or right of the hip.
- Update `drawStandingKickbackGhost` in `src/games/bhangra-kickback/ui.ts` and every instruction string to say **side-on**, and update `src/config/games/bhangra-kickback.config.ts` instruction slides accordingly.

### Option B — keep the front-facing camera, change the exercise to match the gate

If side-on capture is unacceptable for this activity, then the vertical knee-lift gate stays and **the exercise, the name of the movement, the instructions, the voice lines, the ghost overlay and the report copy all change to a standing marching knee raise**. `RawGameData.cleanKicksCompleted` and every "kickback" string become "knee raise". The clinical category in `src/config/games/bhangra-kickback.config.ts` and `report-adapter.ts`'s `testLabel` must be re-checked against what a knee raise actually measures (hip *flexion*, not extension) before shipping.

Option B is honest but changes the product. **Ask Govind before choosing B.** If you cannot ask, implement A and flag the decision in your summary.

## §3 — Secondary defect: a rep is cancelled before it can finish

Independent of §2, this alone would cap the game near zero.

**File:** `src/games/bhangra-kickback/activity.ts`

`_processBase()` force-faults the rep in progress the moment the next scheduled kick is due:

```ts
while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
  if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now);
  _activateBase(baseIdx, now);
  baseIdx++;
}
```

So the real budget for KICK **+** LOWER is the inter-kick gap, not `windowMs + LOWER_WINDOW_MS`. Verified by running `_buildBaseSchedule()` (20 reps, 500…18500 ms, `Math.pow(frac, 0.85)`):

```
rep  0: gap 1473   kick window 1252
rep  1: gap 1183   kick window 1006
rep  5: gap  970   kick window  900
rep 10: gap  880   kick window  900   ← window LONGER than the whole budget
rep 18: gap  809   kick window  900   ← window LONGER than the whole budget
rep 19: gap 2500   kick window 2125
```

`LOWER_WINDOW_MS = 900` sits on top of the kick. Bhangra has **no** `HOLD_GRACE_MS` (Kabaddi has 400 ms), so its LOWER phase is a flat 900 ms with no allowance for the natural pause at full extension. Reps 1–18 are impossible for any human.

### Fix

Rewrite `_buildBaseSchedule()` to a uniform cadence whose spacing is never less than the true rep cost:

```ts
function _buildBaseSchedule(): ScheduledKick[] {
  const n = GAME.BASE_KICK_COUNT;
  const start = 500;
  const end = GAME.BAISAKHI_BEAT_START_MS - 1500;

  // A rep costs (kick window) + (lower window). The scheduler must never
  // place the next rep closer than that, or the rep in progress is cancelled
  // before it can finish — this was the zero-score defect.
  const kickWindow = Math.min(
    GAME.KICK_WINDOW_FIRST,
    Math.max(900, Math.floor((end - start) / Math.max(1, n - 1)) - GAME.LOWER_WINDOW_MS),
  );
  const repCost = kickWindow + GAME.LOWER_WINDOW_MS;
  const spacing = Math.max(repCost, Math.floor((end - start) / Math.max(1, n - 1)));

  const out: ScheduledKick[] = [];
  for (let i = 0; i < n; i++) {
    out.push({ timeMs: start + i * spacing, windowMs: kickWindow });
  }
  return out;
}
```

This will not fit 20 reps in 18.5 s. Reduce `BASE_KICK_COUNT` to the largest value that fits **and** divides 120 evenly, then set `PTS_BASE = 120 / BASE_KICK_COUNT`. `TEN_WORLDS_BASE_CEILING` is 120 and is shared across every Ten Worlds game — a perfect run must still reach exactly 120. Update every hard-coded `20` / `/20`:

- `activity.ts` HUD label `Kick x/20` and `kicksText`
- `src/components/games/bhangra-kickback/game-layer.tsx` initial `kicksText: '0/20'`
- `src/components/games/bhangra-kickback/report-adapter.ts` — `(rawData.cleanKicksCompleted / 20) * 100` and `${rawData.cleanKicksCompleted}/20`
- `src/games/bhangra-kickback/types.ts` — the `// out of 20` comment

Apply the same treatment to `_buildBaisakhiSchedule()`: 8 kicks at 1000 ms spacing with 1000→750 ms windows plus `BAISAKHI_LOWER_WINDOW_MS = 500` means a rep costs up to 1500 ms and gets 1000 ms. Reduce `BAISAKHI_KICK_COUNT` so `span / count ≥ BAISAKHI_KICK_WINDOW_FIRST + BAISAKHI_LOWER_WINDOW_MS`, recompute `PTS_BAISAKHI`, and update `BONUS_CEILING` in `src/games/bhangra-kickback/scoring.ts` so it still equals `MAX_BEATS × PTS_BEAT + BAISAKHI_KICK_COUNT × PTS_BAISAKHI`, plus every `/8` in `baisakhiBeatStat()` and `types.ts`.

Finally, in both pre-emption loops, a rep already in `LOWER` should be resolved on its merits rather than faulted:

```ts
  if (activeBase && !activeBase.resolved) {
    if (activeBase.phase === 'LOWER') _resolveBaseClean(activeBase, now);
    else _resolveBaseFault(activeBase, now);
  }
```

## §4 — Third defect: absolute coordinates never re-baseline

**File:** `src/games/bhangra-kickback/activity.ts`

Both gates compare against positions frozen at calibration:

```ts
const mark = _markPos(a.leg);                                       // built from cal.leftKneeRest / cal.rightKneeRest
const lowered = Math.abs(knee.y - restKnee.y) <= cal.lowerToleranceY; // lowerToleranceY ≈ 0.025–0.03
```

Nothing is expressed relative to the hip. Over 30 s of standing dynamic work the player *will* shift weight or drift a few centimetres toward or away from the camera. Once the live resting knee sits more than ~0.03 of frame height from the frozen `restKneeY`, the LOWER check can never pass again, and every remaining rep faults even if the KICK succeeded.

### Fix

Express both gates **relative to the live hip** of the working leg, which moves with the player:

```ts
  // Hip-relative: the knee's offset below its own hip, in thigh-lengths.
  // Immune to the player drifting nearer/further or shifting weight, which
  // permanently broke the absolute-coordinate version.
  const kneeDrop = (knee.y - hip.y) / cal.thighLen;
```

Capture `restKneeDropLeft` / `restKneeDropRight` at calibration (the same `_calibSuccess` frame already has the hips and knees) and store them on `CalibrationData` alongside the existing fields. Then:

- KICK reached: `kneeDrop <= restKneeDrop - REACH_K` (Option B), or the extension test from §2 Option A.
- LOWERED: `Math.abs(kneeDrop - restKneeDrop) <= LOWER_TOL_K`.

Carry `REACH_K = 0.35` and `LOWER_TOL_K = 0.12` over unchanged from `calibration.ts`'s `KICK_REACH_K` / `LOWER_TOL_K` so the difficulty intent is preserved, and note in a comment that the units changed from "fraction of frame height" to "fraction of thigh length".

Keep drawing the marker at the live hip-relative position so what the player sees matches what is being tested (`_markPos` must take the current hip, not the calibrated rest).

## §5 — Fourth defect: leg parity desync

`_nextLeg()` increments a single `globalRepIndex` shared by the base round and the Baisakhi Beat. Because `_activateBase` and `_activateBaisakhi` both call it, and because the base loop can activate several reps in one frame when frames are dropped, the marker can end up on the leg the player is not moving.

Fix: derive the leg from the **schedule index**, not a mutable counter:

```ts
function _legForIndex(i: number): 'LEFT' | 'RIGHT' {
  return i % 2 === 0 ? 'RIGHT' : 'LEFT';
}
```

Call it with `idx` in `_activateBase` and with `GAME.BASE_KICK_COUNT + idx` in `_activateBaisakhi` so the alternation continues cleanly across the transition. Delete `globalRepIndex` and its reset.

## §6 — Verification (mandatory)

1. `npx tsc --noEmit` — zero errors.
2. `npm run lint` — clean.
3. **Prove the schedule.** Temporarily export `_buildBaseSchedule` / `_buildBaisakhiSchedule`, run them in a throwaway `scripts/` file, and print per rep: `timeMs`, `gap to next`, `windowMs`, `gap - (windowMs + LOWER_WINDOW_MS)`. **Every value in the last column must be ≥ 0.** Paste both tables into your summary.
4. **Prove the ceiling.** Assert `BASE_KICK_COUNT × PTS_BASE === 120` and `MAX_BEATS × PTS_BEAT + BAISAKHI_KICK_COUNT × PTS_BAISAKHI === BONUS_CEILING`.
5. **Prove the score.** Call `computeBhangraKickbackScore` with `{ baseScore: 120, bonusScore: BONUS_CEILING }` at age 21 and with all-zeros. Expect `displayScore 100` and `musculage 20` for the perfect run; `displayScore 0` and `musculage 42` for the zero run.
6. **Prove the axis change is real.** Write down, in your summary, the exact expression that now decides `reached`, and state in one sentence which joint action it measures. If that sentence does not say "hip extension" (Option A) or does not match a renamed knee-raise exercise (Option B), the fix is wrong.
7. `grep -rn "/20\|/8\b\|globalRepIndex" src/games/bhangra-kickback src/components/games/bhangra-kickback` — no stale hit.

## §7 — Report back

State: which option you took in §2 and why; the exact `reached` expression; the chosen `BASE_KICK_COUNT`, `PTS_BASE`, `BAISAKHI_KICK_COUNT`, `PTS_BAISAKHI`; both schedule tables; the four numbers from §6.5; every file touched. If you took Option A, list every instruction/ghost/config string you changed from front-facing to side-on — a missed one leaves the player standing the wrong way.
