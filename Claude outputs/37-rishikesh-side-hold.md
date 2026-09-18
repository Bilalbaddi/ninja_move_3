# Claude Code Build Prompt — Game 37: The Rishikesh Side Hold

**Series position:** Volume 4 ("Ten Games Once More, Ten Worlds Once More"), Game 7 of 10 → overall Kriya game #37.
**Category:** Balance · **Source game:** NG41 — Side Leg Lift Hold (Kriya New Games proposal) · **Collects:** Ganga ripples · **Earns:** The Yogi's Mala
**Repo:** `Kriya_ninja_move` (the Next.js movement-games app — NOT the `kriya-v3` marketing/app repo. Ignore the standalone HTML game folders at the repo root such as `cat_stance/`, `snake_coil/`, etc. — those are a separate, older prototype format and are out of scope.)

---

## 0. Read this whole section before writing any code

This document is the **only** source of truth for this game's numbers, wording and rules. Every figure below is copied verbatim from the approved build spec (`Kriya_Ten_Games_Once_More_Ten_Worlds_Once_More.docx`, Section 7). Do not round, rebalance, "improve," or invent any number, cue, muscle name, or line of copy that isn't written here. If something you need isn't specified here, stop and ask instead of guessing.

**Read the Design Note in Section 1 before you touch the rush window.** This is one of only two Balance-category games in this volume, and unlike Volume 1's standing/quadruped Balance games (which deliberately carry no bonus rush, for fall-risk reasons), this game — performed lying on one side throughout — DOES carry a rush. Do not remove it by analogy to a different Balance game elsewhere in the codebase without first checking whether that other game is floor-based or standing.

**This repo's confirmed structure** (verified directly in the codebase, not assumed — use it as-is):

- Each game lives in its own folder at `src/games/<slug>/`, containing exactly six files: `activity.ts` (scheduler, movement detection, scoring bookkeeping — PURE, no DOM), `audio.ts`, `calibration.ts`, `scoring.ts` (thin wrapper around the shared spine), `types.ts`, `ui.ts`.
- Each game has a matching config at `src/config/games/<slug>.config.ts`, exporting a `GameConfig` object (see `src/config/games/types.ts`).
- Every game config is imported and added to `ALL_GAME_CONFIGS` in `src/config/games/index.ts` — the single registry. Add your new game's import and array entry there, with the next unused `sortOrder` (check `index.ts` yourself for the current highest value — don't assume a specific number is still free, since Games 35 and 36 in this same volume may already have claimed some).
- The shared scoring module is `src/lib/scoring/ten-worlds-spine.ts` (`computeTenWorldsScore()`, `computeMuscleMood()`, `TEN_WORLDS_BASE_CEILING = 120`). **Reuse this module exactly as the already-shipped Volume 4 games do.** Do not duplicate it, and do not use the older `computeMusculage()` / `computeCDE()` helpers — those cap the bonus layer at 30, and this series' bonus is deliberately uncapped, including for this Balance game.

**Mandatory pre-work, in order:**

1. Read `src/config/games/types.ts` and `src/lib/scoring/ten-worlds-spine.ts` in full.
2. Find and read an already-shipped **floor-based, side-lying Balance game with a bonus rush** from an earlier volume — the build spec (Section 0.4 of this volume) says the equivalent floor-based Balance games in Volumes 2 and 3 already established this "floor-based Balance games DO get a rush" pattern; search `src/config/games/` for configs with `category: 'balance'` and check each one's story/movement to find one performed lying down or forearm-supported (not standing or on hands-and-knees) — read that game's `activity.ts`, `scoring.ts`, `types.ts`, `ui.ts`, `.config.ts` end to end as your structural template, in particular how it schedules a single-side (one side per session) hold-based rep with a timed rush window, and how the "held steady for its full moment" isometric check is implemented (this is different from the earlier Volume 4 games, which are all rep-counting, dynamic movements, not holds).
3. If no earlier floor-based Balance game with a rush can be found to pattern-match against, stop and report this instead of designing the hold-detection and rush logic from scratch.

Do not touch any other game's files, `ten-worlds-spine.ts`'s public API, or the standalone HTML prototype folders at the repo root.

---

## 1. Ground truth (verbatim from the build spec)

### Game cohort (unchanged from the Kriya New Games proposal — do not alter)

| Field | Value |
|---|---|
| New category name | Balance |
| Source game | NG41 — Side Leg Lift Hold |
| Story world | Rishikesh, Uttarakhand — a riverside yoga school on the banks of the Ganga |
| New game name | The Rishikesh Side Hold |
| Primary muscle groups | side butt muscles; outer hip muscles |
| Movement direction | Top leg lifts up, stays still for a moment, then lowers. |
| Symmetry | One side at a time. |
| Movement type | Leg hold; side-hip control. |

### Story and collectible copy (use verbatim; do not rewrite)

**About the game:** "At a riverside yoga school in Rishikesh, students spend a whole morning practising stillness on a mat before they're taught anything that looks like a pose — one of the first is a simple side-lying leg lift, held for a breath, that teaches the hip to hold rather than swing. You are new to the school, lying on your mat by the Ganga, learning to hold before you learn to move."

**What you collect — Ganga ripples:** "a faint ripple of light spreads from the hip only on a lift held steady for its full moment. One ripple is earned for every five clean holds in a row on the same side."

**What it earns — The Yogi's Mala:** "a simple strand given to a student whose stillness is finally steady enough to build on."

### Game details

- **Clinical relevance:** Hip abductor strength and isometric control in a side-lying position; sustained stability at rising tempo.
- **What the user gets out of it:** A stronger, steadier hip and better control holding a position still.
- **Prompt for the game (calibration + play, verbatim):** The user calibrates lying on one side, hips and legs tracked. A glowing mark lights up above the top leg; lifting the leg to meet it, holding briefly, then lowering with control, scores the hold.
  - Phase 1 (0:00–0:10): a hold is called every 2.8 seconds.
  - Phase 2 (0:10–0:20): every 2.3 seconds.
  - Phase 3 (0:20–0:30): every 1.9 seconds.
  - This gives roughly 12 holds on **one side only** — the other side is taken on a future play (implement single-side play for this session; do not attempt to fit both sides into one 30-second round).
  - At 0:20, the morning bell rings for the **Riverside Bell**: for 8 seconds, holds are called every 1.7 seconds — up to 6 rapid, still-steady holds, each worth extra as the school's closing stretch. (Resolve the cadence-vs-hard-counter ambiguity exactly the way the already-shipped Volume 4 games resolve their equivalent rush windows — see Section 0, step 2 — adapted here for holds rather than reps.)
  - A small ripple tally sits top right throughout.
- **Game duration:** 30 seconds.

### Scoring (verbatim — the arithmetic below must hold exactly)

- Each clean hold **outside** the Riverside Bell is worth **10 points**.
- Base ceiling: 12 holds × 10 = **120**.
- Bonus layer:
  - Ganga ripples from the standard 5-clean-streak rule: up to 2 × 5 = **10**.
  - Plus the Riverside Bell: up to 6 holds × 10 = **60**.
- Bonus ceiling: **70**.
- Total ceiling (base + bonus): **190**. If your implementation's maximum achievable score doesn't reduce to 190, you have a bug — find it, don't adjust the numbers above.

### Design Note (verbatim from the build spec — this governs whether the rush exists at all)

"Design note. Side Leg Lift Hold is performed lying on one side throughout, including through its special moment, with no standing balance involved — the fall-risk reasoning that keeps Volume 1's standing and quadruped Balance games rush-free does not apply here, so a rush is included, as with the other floor-based Balance games in this series."

### Score → Musculage conversion (shared method — via `ten-worlds-spine.ts`, do not reimplement)

1. Pre-conditioned score = base + bonus (base capped at exactly 120, bonus uncapped).
2. Standard age normalisation → conditioned score, via `computeTenWorldsScore()`.
3. Musculage = chronological age ÷ conditioned score (module's existing safety clamp applies).
4. Report as this game's **Balance Musculage** (`category: 'balance'`).
5. Muscle mood via `computeMuscleMood()` — the shared 8-rule cascade. Pass this game's `BONUS_CEILING` (70) and its tracked `consecutiveMissedCollectibleWindows`.
   - An unplayed game is scored as 0 and evaluated as such by this cascade.

### Safety and setup (Section 0.4 of the build spec)

- Non-dismissable banner, shown before every game, verbatim: **"Avoid if you have active pain. Consult a physician first."**
- The Rishikesh Side Hold is explicitly named in the build spec's **floor-based, seated or supported games** group: "a mat or chair is recommended; no standing balance is required for these." Reflect this in the config's `detailedInstructions.safetyNotice`, following the pattern of `pearl-divers-tuticorin.config.ts` or `kalari-cat-and-cow.config.ts`.
- This is a wellness assessment and a movement habit, not a diagnostic tool or a substitute for physiotherapy. Do not add or imply any clinical diagnosis in the UI copy.

---

## 2. What to build

Follow the exact six-file-per-game + one-config-file pattern used by the four already-shipped Volume 4 games, adapted for a hold/isometric rep instead of a dynamic rep:

1. `src/games/rishikesh-side-hold/types.ts` — raw data shape, landmark roles, HUD state.
2. `src/games/rishikesh-side-hold/calibration.ts` — lying on one side, hips and legs tracked, camera positioned to see the player from the side (consistent with this series' other side-lying/prone games).
3. `src/games/rishikesh-side-hold/activity.ts` — scheduler and hold-detection: glowing mark above the top leg, lift-hold-lower scored per Section 1's cadence/points, single side only this session, Riverside Bell rush window at 0:20 for 8 seconds, unconditional (no streak gate).
4. `src/games/rishikesh-side-hold/scoring.ts` — thin wrapper around `computeTenWorldsScore()` / `computeMuscleMood()`, exporting `BONUS_CEILING = 70`.
5. `src/games/rishikesh-side-hold/audio.ts` — sfx/voice cues.
6. `src/games/rishikesh-side-hold/ui.ts` — canvas drawing: skeleton, top-leg mark, ripple tally, Riverside Bell overlay, progress label.
7. `src/config/games/rishikesh-side-hold.config.ts` — `id: 'rishikesh-side-hold'`, `name: 'The Rishikesh Side Hold'`, `category: 'balance'`, `durationSeconds: 30`, story/collectible copy verbatim from Section 1, calibration/safety copy per Section 1's safety group, `posture` set consistently with the config type's options.
8. Register it in `src/config/games/index.ts` (import + `ALL_GAME_CONFIGS` array entry, next free `sortOrder`).

---

## 3. Hard constraints

- Base ceiling is exactly 120. Bonus ceiling is exactly 70. Total is exactly 190.
- Game duration is exactly 30 seconds. The rush window exists — do not remove it under the assumption that Balance games in this series never have one; the Design Note above explicitly overrides that for floor-based Balance games.
- Do not invent a muscle group, movement cue, or camera landmark not listed in Section 1. If MediaPipe tracking needs something beyond hips/legs, ask rather than guess.
- Do not give this game a shared story, character, collectible name, or treasure with any other Kriya game, in this volume or any other. "Ganga ripples" and "The Yogi's Mala" belong to this game alone.
- Do not touch `ten-worlds-spine.ts`'s public API, any other game's files, or the standalone HTML prototype folders at the repo root.

## 4. After you build

1. Confirm the project's TypeScript check (check `package.json` for the actual script name) reports zero new errors.
2. Recompute this game's total ceiling from your own implementation (simulate a perfect run) and confirm it equals 190.
3. Confirm the game appears in `ALL_GAME_CONFIGS` and is reachable from the existing launcher/catalog UI the same way the other Volume 4 games are.
4. Report back: which existing floor-based Balance game you pattern-matched against for the hold-detection and rush logic, the `sortOrder` you assigned, and any assumption you had to make that wasn't explicit in this document.
