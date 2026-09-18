# Claude Code Build Prompt — Game 38: The Mysore Side Plank

**Series position:** Volume 4 ("Ten Games Once More, Ten Worlds Once More"), Game 8 of 10 → overall Kriya game #38.
**Category:** Balance · **Source game:** NG50 — Side Plank Leg Lift (Kriya New Games proposal) · **Collects:** Practice marks · **Earns:** The Shala Cord
**Repo:** `Kriya_ninja_move` (the Next.js movement-games app — NOT the `kriya-v3` marketing/app repo. Ignore the standalone HTML game folders at the repo root such as `cat_stance/`, `snake_coil/`, etc. — those are a separate, older prototype format and are out of scope.)

---

## 0. Read this whole section before writing any code

This document is the **only** source of truth for this game's numbers, wording and rules. Every figure below is copied verbatim from the approved build spec (`Kriya_Ten_Games_Once_More_Ten_Worlds_Once_More.docx`, Section 8). Do not round, rebalance, "improve," or invent any number, cue, muscle name, or line of copy that isn't written here. If something you need isn't specified here, stop and ask instead of guessing.

**Read the Design Note in Section 1 before you touch the rush window.** This is the second of two Balance-category games in this volume (alongside Game 37, The Rishikesh Side Hold). Unlike Volume 1's standing/quadruped Balance games (deliberately rush-free for fall-risk reasons), this game — forearm-supported and low to the ground throughout — DOES carry a rush.

**This repo's confirmed structure** (verified directly in the codebase, not assumed — use it as-is):

- Each game lives in its own folder at `src/games/<slug>/`, containing exactly six files: `activity.ts` (scheduler, movement detection, scoring bookkeeping — PURE, no DOM), `audio.ts`, `calibration.ts`, `scoring.ts` (thin wrapper around the shared spine), `types.ts`, `ui.ts`.
- Each game has a matching config at `src/config/games/<slug>.config.ts`, exporting a `GameConfig` object (see `src/config/games/types.ts`).
- Every game config is imported and added to `ALL_GAME_CONFIGS` in `src/config/games/index.ts` — the single registry. Add your new game's import and array entry there, with the next unused `sortOrder` (check `index.ts` yourself for the current highest value — Games 35, 36 and 37 in this same volume may already have claimed some by the time you do this).
- The shared scoring module is `src/lib/scoring/ten-worlds-spine.ts` (`computeTenWorldsScore()`, `computeMuscleMood()`, `TEN_WORLDS_BASE_CEILING = 120`). **Reuse this module exactly as the already-shipped Volume 4 games do.** Do not duplicate it, and do not use the older `computeMusculage()` / `computeCDE()` helpers — those cap the bonus layer at 30, and this series' bonus is deliberately uncapped, including for this Balance game.

**Mandatory pre-work, in order:**

1. Read `src/config/games/types.ts` and `src/lib/scoring/ten-worlds-spine.ts` in full.
2. Read Game 37 (The Rishikesh Side Hold) end to end if it has already been built by the time you do this — it is the closest possible structural template: same volume, same Balance category, same "one side per session," same hold-based (not rep-counting) mechanic, same rush-window shape. If it hasn't been built yet, find another already-shipped floor- or forearm-supported Balance game with a bonus rush elsewhere in the codebase (search `src/config/games/` for `category: 'balance'` configs whose story/movement is not standing or quadruped) and pattern-match its structure instead.
3. This game specifically requires detecting a **level hip** during the hold (the spec's "held with a level hip" / "still-level lifts" language) — check how the template game you chose validates postural quality during a hold (e.g. an isolation/stillness gate on a reference body segment), and reuse the same approach rather than inventing a new one, consistent with how `kumbhars-kick-wheel/activity.ts` gates its rock on the shoulders staying still.
4. If no earlier hold-based Balance game can be found to pattern-match against, stop and report this instead of designing the hold-detection and rush logic from scratch.

Do not touch any other game's files, `ten-worlds-spine.ts`'s public API, or the standalone HTML prototype folders at the repo root.

---

## 1. Ground truth (verbatim from the build spec)

### Game cohort (unchanged from the Kriya New Games proposal — do not alter)

| Field | Value |
|---|---|
| New category name | Balance |
| Source game | NG50 — Side Plank Leg Lift |
| Story world | Mysuru, Karnataka — an Ashtanga yoga shala |
| New game name | The Mysore Side Plank |
| Primary muscle groups | side butt muscles; outer hip muscles; side waist muscles |
| Movement direction | Top leg lifts up while the body stays on its side, then lowers. |
| Symmetry | One side at a time. |
| Movement type | Side-supported balance; leg control. |

### Story and collectible copy (use verbatim; do not rewrite)

**About the game:** "Mysuru's Ashtanga yoga shalas teach a demanding side-plank posture with the top leg lifted and held, propped the whole time on one forearm close to the mat — students spend weeks building the strength before the pose is asked to look effortless. You are practising in the early-morning class, propped on your forearm, learning the lift one controlled rep at a time."

**What you collect — Practice marks:** "a small chalk-like mark appears on the mat only on a full lift held with a level hip. One mark is earned for every five clean lifts in a row on the same side."

**What it earns — The Shala Cord:** "tied around the wrist of a student whose side plank finally holds its line under load."

### Game details

- **Clinical relevance:** Lateral core and hip abductor strength in a side-plank position; sustained postural control at rising tempo.
- **What the user gets out of it:** A stronger waist and hip, and a more stable side-supported position.
- **Prompt for the game (calibration + play, verbatim):** The user calibrates propped on one forearm in a side-plank position, hips and top leg tracked. A glowing mark lights up above the top leg; lifting it to meet the mark, holding briefly with a level hip, then lowering with control, scores the lift.
  - Phase 1 (0:00–0:10): a lift is called every 3.8 seconds.
  - Phase 2 (0:10–0:20): every 3.3 seconds.
  - Phase 3 (0:20–0:30): every 2.8 seconds.
  - This gives roughly 10 lifts on **one side only** — the other side is taken on a future play (implement single-side play for this session).
  - At 0:20, the teacher calls the closing count for the **Mysore Count**: for 8 seconds, lifts are called every 2.3 seconds — up to 4 rapid, still-level lifts, each worth extra as the practice's final held count. (Resolve the cadence-vs-hard-counter ambiguity exactly as the already-shipped Volume 4 games and Game 37 resolve their equivalent rush windows.)
  - A small practice-mark tally sits top right throughout.
- **Game duration:** 30 seconds.

### Scoring (verbatim — the arithmetic below must hold exactly)

- Each clean lift **outside** the Mysore Count is worth **12 points**.
- Base ceiling: 10 lifts × 12 = **120**.
- Bonus layer:
  - Practice marks from the standard 5-clean-streak rule: up to 2 × 5 = **10**.
  - Plus the Mysore Count: up to 4 lifts × 12 = **48**.
- Bonus ceiling: **58**.
- Total ceiling (base + bonus): **178**. If your implementation's maximum achievable score doesn't reduce to 178, you have a bug — find it, don't adjust the numbers above.

### Design Note (verbatim from the build spec — this governs whether the rush exists at all)

"Design note. Side Plank Leg Lift keeps the body low and forearm-supported throughout, including through its special moment, with no elevated standing balance at any point — the same reasoning that allows a rush in this series' other floor- and forearm-supported Balance games applies here, so a rush is included."

### Score → Musculage conversion (shared method — via `ten-worlds-spine.ts`, do not reimplement)

1. Pre-conditioned score = base + bonus (base capped at exactly 120, bonus uncapped).
2. Standard age normalisation → conditioned score, via `computeTenWorldsScore()`.
3. Musculage = chronological age ÷ conditioned score (module's existing safety clamp applies).
4. Report as this game's **Balance Musculage** (`category: 'balance'`).
5. Muscle mood via `computeMuscleMood()` — the shared 8-rule cascade. Pass this game's `BONUS_CEILING` (58) and its tracked `consecutiveMissedCollectibleWindows`.
   - An unplayed game is scored as 0 and evaluated as such by this cascade.

### Safety and setup (Section 0.4 of the build spec)

- Non-dismissable banner, shown before every game, verbatim: **"Avoid if you have active pain. Consult a physician first."**
- The Mysore Side Plank is explicitly named in the build spec's **floor-based, seated or supported games** group: "a mat or chair is recommended; no standing balance is required for these." Reflect this in the config's `detailedInstructions.safetyNotice`, following the pattern of `pearl-divers-tuticorin.config.ts` or `kalari-cat-and-cow.config.ts`. Make clear in the instructions that the forearm (not the palm) is the support point, and that this is a more demanding hold than Game 37 — the source proposal treats it as harder (note the longer scheduled interval between lifts — 3.8s/3.3s/2.8s vs. Game 37's 2.8s/2.3s/1.9s — reflecting the greater difficulty of the posture itself).
- This is a wellness assessment and a movement habit, not a diagnostic tool or a substitute for physiotherapy. Do not add or imply any clinical diagnosis in the UI copy.

---

## 2. What to build

Follow the exact six-file-per-game + one-config-file pattern used by the four already-shipped Volume 4 games (and Game 37, if built), adapted for a forearm-supported hold rep:

1. `src/games/mysore-side-plank/types.ts` — raw data shape, landmark roles, HUD state.
2. `src/games/mysore-side-plank/calibration.ts` — propped on one forearm in a side-plank position, hips and top leg tracked, camera positioned to see the player from the side.
3. `src/games/mysore-side-plank/activity.ts` — scheduler and hold-detection: glowing mark above the top leg, lift-hold-level-hip-lower scored per Section 1's cadence/points, single side only this session, level-hip isolation gate during the hold, Mysore Count rush window at 0:20 for 8 seconds, unconditional (no streak gate).
4. `src/games/mysore-side-plank/scoring.ts` — thin wrapper around `computeTenWorldsScore()` / `computeMuscleMood()`, exporting `BONUS_CEILING = 58`.
5. `src/games/mysore-side-plank/audio.ts` — sfx/voice cues.
6. `src/games/mysore-side-plank/ui.ts` — canvas drawing: skeleton, top-leg mark, practice-mark tally, Mysore Count overlay, progress label.
7. `src/config/games/mysore-side-plank.config.ts` — `id: 'mysore-side-plank'`, `name: 'The Mysore Side Plank'`, `category: 'balance'`, `durationSeconds: 30`, story/collectible copy verbatim from Section 1, calibration/safety copy per Section 1's safety group.
8. Register it in `src/config/games/index.ts` (import + `ALL_GAME_CONFIGS` array entry, next free `sortOrder`).

---

## 3. Hard constraints

- Base ceiling is exactly 120. Bonus ceiling is exactly 58. Total is exactly 178.
- Game duration is exactly 30 seconds. The rush window exists — do not remove it; the Design Note above explicitly requires it.
- Do not invent a muscle group, movement cue, or camera landmark not listed in Section 1. If MediaPipe tracking needs something beyond hips/top leg, ask rather than guess.
- Do not give this game a shared story, character, collectible name, or treasure with any other Kriya game, in this volume or any other. "Practice marks" and "The Shala Cord" belong to this game alone.
- Do not touch `ten-worlds-spine.ts`'s public API, any other game's files, or the standalone HTML prototype folders at the repo root.

## 4. After you build

1. Confirm the project's TypeScript check (check `package.json` for the actual script name) reports zero new errors.
2. Recompute this game's total ceiling from your own implementation (simulate a perfect run) and confirm it equals 178.
3. Confirm the game appears in `ALL_GAME_CONFIGS` and is reachable from the existing launcher/catalog UI the same way the other Volume 4 games are.
4. Report back: which existing hold-based Balance game you pattern-matched against, the `sortOrder` you assigned, and any assumption you had to make that wasn't explicit in this document.
