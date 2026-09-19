# Prompt D-bis — rebalance of The Bhangra Kickback and The Kabaddi Raiders

Rollback: tag `pre-rebalance` (before anything), `rebalance-bhangra`, `rebalance-kabaddi` (final).
One commit per change: R1 `b4355a8`, R2 `77df07e`, R3 `747677d`, R4 `65c6068`, R5 `809bf20`,
Kabaddi adaptive-confirm removal `8e2f06e` (each revertible on its own).

| file | what |
|---|---|
| `headline-summary.txt` | performed-vs-credited, D's numbers → these (parsed from the 192-row grids) |
| `*-performed-vs-credited-after.txt` | the 192 rows at the final commit (`PVC_OUT=<file> npx vitest run src/games/<slug>/performed-vs-credited.test.ts`); "before" is `docs/repfix-d/*-performed-vs-credited-after.txt` |
| `*-robustness-r1-baseline.txt` / `*-robustness-after.txt` | profile × noise matrix at R1 (before the range / confirm work) and at the end |
| `kabaddi-audit-cases-K0.45.txt` / `K0.35.txt` | every audit case (200 seeds where jitter is involved) at the old and new reach |
| `r4-score-bands.txt` | simulated displayScore per patient type and age |

## R1 — cadence (both games)

| | D | now |
|---|---|---|
| base cues | 20 | 10 |
| gap by phase | 1.15 / 0.94 / 0.72 s (scaled) | 2.4 s (cue < 0:10) / 2.0 s (0:10 ≤ cue < 0:12) / 1.7 s (cue ≥ 0:12), real seconds |
| cue times | | 0.5 2.9 5.3 7.7 10.1 12.1 13.8 15.5 17.2 18.9 s |
| PTS_BASE | 6 | 12 |
| special moment | 8 over 8 s | 6 over 8 s (1.33 s apart) |

The three phases cannot be equal thirds: the walk (start 0.5 s, stop at 10 cues) puts the last cue at
18.9 s, so the 2.0 s phase is one gap. That cue's window is 1.1 s (it closes at 0:20); a comfortable
1.6 s rep on it finishes ~0.3 s after 0:20 and is credited through the trailing-rep rule. Every
other rep of a 400 ms rise / 100 ms hold / 1100 ms lower finishes before the next cue lands
(`cadence.test.ts`, both games).

## R2 — range

* **Kabaddi: shipped.** `TUCK_REACH_K` 0.45 → 0.35, return tolerance 0.15 → 0.115 (the same share of the
  target, asin ratio 0.323 vs 0.322), marker-reach clamp 0.04 → 0.03 (binds for the same body sizes),
  the bent-knee *setup* gate kept at 0.15 (it is a calibration acceptance number, not a rep tolerance).
  Every cheat/no-movement case scores 0 at none/light/medium/heavy jitter (200 seeds each, see
  `kabaddi-audit-cases-K0.35.txt`); robustness matrix clean counts identical to before.
* **Bhangra: reverted to 0.35 / 0.12.** At 0.25 the smaller target sits 1.5σ above heavy jitter:

  | 0.25 | no-movement + heavy | hip-forward lean + heavy | genuine cost |
  |---|---|---|---|
  | adaptive 60→140 ms (as shipped) | 8 / 200 seeds credit a rep | 12 / 200 | none at medium |
  | flat 60 ms | 52 / 200 | 111 / 200 | none |
  | noisy trigger scaled to the target (0.114) + 200 ms | 1 / 500 | 2 / 500 | medium: slow kicker 9.91 → 9.50 of 10, genuine 16 → 15.84 |
  | + a 1.5 s noisy latch, 200 ms | 0 / 400 | 0 / 400 | medium: slow kicker 9.91 → 8.24, genuine 16 → 15.69 |

  Tightening the lean allowance (0.15 → 0.08) changed nothing: the leak is the no-movement noise floor
  (no-movement leaks as often as lean), not the lean gate. The only variant that closed it made genuine
  reps fail at medium jitter, so per the brief the easier target does not ship. At 0.35 (current):
  0 / 400 no-movement, 0–1 / 400 lean at heavy.

## R3 — collectibles and ceilings (derived, never typed)

| | before (D) | now |
|---|---|---|
| STREAK_WINDOW | 5 | 3 |
| reachable dhol beats / raid points | 4 | 3 |
| base ceiling | 120 | 120 (10 × 12) |
| bonus ceiling | 84 | 63 (3 × 5 + 6 × 8) |
| total ceiling | 204 | 183 |

## R4 — see `r4-score-bands.txt`. Nothing changed.

## R5 — noise-adaptive confirm

* **Kabaddi: removed.** Flat 60 ms: no-movement and crunch-with-still-knees credit 0 on 400 seeds at
  light/medium/heavy; genuine at heavy 15.11 → 15.94 of 16; robustness clean counts unchanged.
* **Bhangra: kept.** Flat 60 ms leaks 3 / 400 (no-movement) and 10 / 400 (lean) at heavy jitter and lets
  the half-range cheat credit 1 rep at heavy. Cost of keeping it, seed-1234 robustness trace at medium
  jitter (base / special): perfect 9/10 + 3/6 (adaptive) vs 10/10 + 6/6 (flat); realistic-special-moment
  9/10 + 4/6 vs 10/10 + 5/6; natural-small-compensation 9/10 + 3/6 vs 10/10 + 6/6. Raising `NOISY_SIGMA_K`
  0.16 → 0.20 recovers all of the medium cost (10/10 + 6/6) while leaking 2 / 800 (no-movement) and
  6 / 800 (lean) at heavy instead of 0 / 800 and 3 / 800. That is a trade between a real-phone cost and a
  stress-level leak; it is left for a decision.

## Performed vs credited

See `headline-summary.txt`. The harness patient is *self-paced and ignores the cue schedule*. Its credited
share did **not** rise to 85 %: a patient who starts a rep at an arbitrary moment loses reps when the cue
(and, in Bhangra, the called leg) changes mid-rise, and a patient faster than the cues (30 rpm against
1.7–2.4 s gaps) has surplus reps that find no open cue. A patient who follows the cues at a comfortable
pace credits 16 / 16 (`middle of window`, `genuine + light/medium jitter`), and 10 / 10 base on the
cadence test.
