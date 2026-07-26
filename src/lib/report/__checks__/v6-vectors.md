# V6 report — verification vectors

Cross-checks the ported v6-metrics.ts helpers and the frozen `computeCDE`
pipeline against the vectors in the rollout spec (§8). All observed values
match — no mismatches to reconcile.

## computeCDE (frozen, `src/games/cat-stance/scoring.ts`) — unchanged, sanity-checked only

| green | red | age | preCond% | cohort | factor | display | musculage | match |
|---|---|---|---|---|---|---|---|---|
| 12 | 0 | 43 | 100 | 1 | 1.10 | 100 | 39 | ✅ |
| 6 | 2 | 43 | 81 | 1 | 1.00 | 81 | 53 | ✅ |
| 3 | 5 | 60 | 68 | 3 | 1.00 | 68 | 88 | ✅ |
| 0 | 8 | 30 | 61 | 0 | 0.75 | 45.75 | 66 | ✅ |
| 9 | 1 | 55 | 91 | 2 | 1.10 | 100 (capped) | 55 | ✅ |

## Derived reads (`src/lib/report/v6-metrics.ts`)

| helper | input | expected | observed | match |
|---|---|---|---|---|
| `deltaPill` | musculage 48, age 43 | `+5 to reclaim`, amber | `+5 to reclaim`, amber | ✅ |
| `deltaPill` | musculage 39, age 43 | `4 yr younger`, green | `4 yr younger`, green | ✅ |
| `deltaPill` | musculage 43, age 43 | `right at your age`, blue | `right at your age`, blue | ✅ |
| `buildTrajectory` | `dummyTrend(43)` = `[51,50,48]` | state `younger`, `deltaYears -3`, from 51, to 48 | state `younger`, deltaYears -3, from 51, to 48 | ✅ |
| `buildTrajectory` | `[]` | state `first-run`, headline `Baseline set`, no `−0` rendered | state `first-run`, headline `Baseline set` (template renders no delta at all in first-run) | ✅ |
| `sidesRead` | a=8, b=6 | `uneven`, metric 25, amber | `uneven`, metric 25, amber | ✅ |
| `sidesRead` | a=10, b=10 | `even`, metric 0, green | `even`, metric 0, green | ✅ |
| `sidesRead` | a=0, b=0 | `unknown`, metric null | `unknown`, metric null | ✅ |
| `phasesRead` | first 10, second 9 | `steady`, metric 90, blue | `steady`, metric 90, blue | ✅ |
| `phasesRead` | first 8, second 10 | `warmed-up`, metric 125, green | `warmed-up`, metric 125, green | ✅ |
| `phasesRead` | first 10, second 7 | `faded`, metric 70, amber | `faded`, metric 70, amber | ✅ |
| `phasesRead` | first 0, second 4 | `unknown`, metric null | `unknown`, metric null | ✅ |

## cat-stance pilot adapter (`src/components/games/cat-stance/report-adapter.ts`)

Hand-traced with `totalCleanTaps=12, totalCompHits=0, sets=[{cleanTaps:6},{cleanTaps:6}], legAsymmetry=0.05, age=43`:

- Beat 1: `score = 100` (real, from `computeCDE`), hero `musculage = 48` (dummy, `age+5`), pill `+5 to reclaim` (amber, never red).
- Beat 2: `dummyTrend(43) = [51,50,48]` → `Getting younger`, `−3` muscle-age yrs, streak 2.
- Beat 3: `sidesRead(6,6)` → `even`, sentence "Both sides worked evenly...", bars `Set 1 · right foot back` / `Set 2 · left foot back`, stats `12/12` clean taps (green) · `0` compensations (amber) · `5%` imbalance (green).
- Beat 4: lens `perform` (age 43 < 55), Balance copy.
- Beat 5: celebrate "Both sides worked evenly", focus "Steadier control on your weaker side" (lens fallback, since pattern is `even` not `uneven`/`faded`/`unknown` and score ≥ 50), CTA "Run it again" (delta 5 > 3, no harder sibling registered for cat-stance).

## Not verified live in-browser

This game requires webcam-driven pose detection to reach the report screen
(no dev bypass exists in `game-shell.tsx`/`use-game-store.ts`, and neither
file may be touched per the rollout rules). `tsc --noEmit`, `next lint`, and
`next build` are clean, and the adapter's math is hand-traced against the
same vectors above — but an actual camera playthrough was not performed
headlessly.
