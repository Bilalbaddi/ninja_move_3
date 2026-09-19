# Prompt D — rep counting and rep budget (Bhangra Kickback, Kabaddi Raiders)

Evidence for the fixes D1–D6. The harness that produced the "performed vs credited"
tables is `src/games/<slug>/performed-vs-credited.test.ts` (both games); run it with
`PVC_OUT=<file> npx vitest run <that file>` to regenerate.

| file | what |
|---|---|
| `*-performed-vs-credited-before.txt` | 192 rows per game against the unmodified engines (tag `pre-repfix-d`) |
| `*-performed-vs-credited-after.txt` | the same 192 rows at the final commit |
| `headline-summary.txt` | condensed before → after |
| `*-robustness-before/after.txt`, `robustness-summary.txt` | the existing profile × noise robustness matrices, before and after |

Columns: `mv` movements physically performed in the 30 s trace, `rch` of those reaching the
target height, `cred` reps credited (base + special moment), `cued` rep opportunities
offered, `lto(b/s)` lower-timeouts in the base round / the special moment, then the fault
histogram from the per-rep log. The patient is self-paced (20 / 30 / 40 reps a minute),
kicks whichever leg is marked when a rep starts, and never follows the cue schedule.

> Prompt D-bis reversed D3 (20 cues) — see `docs/rebalance/README.md`.

Interpretations to know about:

- **Cadence.** The spec's "2.1 / 1.7 / 1.3 s" cannot be literal for 20 base cues before
  0:20 (19 gaps ≥ 1.3 s > the 18 s available). They are used as the *relative* gap of each
  phase and scaled to fill 0.5 s – 18.5 s (real gaps ≈ 1.15 / 0.94 / 0.72 s).
- **Rest offsets.** Bhangra 0.08 / 0.18 / 0.30 thigh-lengths = 23 % / 51 % / 86 % of the
  0.35 target; Kabaddi uses the same fractions of the marker's reach.
- **"Return to rest".** A relative return is applied only when the patient's own resting
  level is outside the absolute tolerance (so a normal patient, and the clean perfect
  trace, are byte-identical to before).
- **Lower clock.** It starts when the descent begins, not at first crossing; otherwise a
  1600 ms lowering plus the rest of the rise can never fit a 1600 ms window.
