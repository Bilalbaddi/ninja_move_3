# Claude Code Build Prompt — Game 35: The Kalbelia Knee Open

**Series position:** Volume 4 ("Ten Games Once More, Ten Worlds Once More"), Game 5 of 10 → overall Kriya game #35.
**Category:** Range of Motion · **Source game:** NG27 — Knee Open (Kriya New Games proposal) · **Collects:** Serpent coils · **Earns:** The Kalbelia Anklet
**Repo:** `Kriya_ninja_move` (the Next.js movement-games app — NOT the `kriya-v3` marketing/app repo. Ignore the standalone HTML game folders at the repo root such as `cat_stance/`, `snake_coil/`, etc. — those are a separate, older prototype format and are out of scope.)

---

## 0. Read this whole section before writing any code

This document is the **only** source of truth for this game's numbers, wording and rules. Every figure below is copied verbatim from the approved build spec (`Kriya_Ten_Games_Once_More_Ten_Worlds_Once_More.docx`, Section 5). Do not round, rebalance, "improve," or invent any number, cue, muscle name, or line of copy that isn't written here. If something you need isn't specified here, stop and ask instead of guessing.

**This repo's confirmed structure** (verified directly in the codebase, not assumed — use it as-is):

- Each game lives in its own folder at `src/games/<slug>/`, containing exactly six files: `activity.ts` (scheduler, movement detection, scoring bookkeeping — PURE, no DOM), `audio.ts` (sfx/voice), `calibration.ts`, `scoring.ts` (thin wrapper around the shared spine), `types.ts`, `ui.ts` (canvas drawing helpers).
- Each game has a matching config at `src/config/games/<slug>.config.ts`, exporting a `GameConfig` object (see `src/config/games/types.ts` for the exact shape: `basicInfo`, `swipeSlides`, `detailedInstructions`, `instructions`, `calibration`, `scoring`).
- Every game config is imported and added to the `ALL_GAME_CONFIGS` array in `src/config/games/index.ts`. This is the single registry — add your new game's import and array entry there, following the existing alphabetical-by-addition-order pattern. Give it the next unused `sortOrder` (as of this document, the highest assigned is 41, for `kumbhars-kick-wheel`; check `index.ts` yourself for the current highest value before picking one — don't assume 42 is still free).
- The shared scoring module is `src/lib/scoring/ten-worlds-spine.ts`, exporting `computeTenWorldsScore()` and `computeMuscleMood()`, plus the `TEN_WORLDS_BASE_CEILING = 120` constant. **Import and reuse this module exactly as the four already-shipped Volume 4 games do** (`pung-cholom-drummers`, `pearl-divers-tuticorin`, `kalari-cat-and-cow`, `kumbhars-kick-wheel` — read their `scoring.ts` files as your template). Do **not** create a second copy of it, and do **not** use the older `computeMusculage()` / `computeCDE()` helpers from `src/config/scoring/musculage-bonus.ts` — those cap the bonus layer at 30 points, and this series' bonus layer is deliberately uncapped.
- This game's own `scoring.ts` should export a `BONUS_CEILING` constant and a `compute<GameName>Score()` function, exactly mirroring the shape of the four shipped Volume 4 games' `scoring.ts` files.

**Mandatory pre-work, in order:**

1. Read `src/config/games/types.ts` (the `GameConfig` shape) and `src/lib/scoring/ten-worlds-spine.ts` (the shared spine) in full.
2. Read one already-shipped standing, alternating-side ROM game end to end — its `activity.ts`, `scoring.ts`, `types.ts`, `ui.ts`, and its `.config.ts` — as your structural template. This game (Kalbelia Knee Open) is standing, alternating left/right, single-joint (hip), gated by a rising-density three-phase cadence with a named rush window starting at 0:20 for 8 seconds. Find a game in `src/games/` and `src/config/games/` whose `.config.ts` has `category: 'rom'` and whose movement is standing and alternating-sided, and pattern-match its structure — in particular how it resolves the same ambiguity the four shipped Volume 4 games already resolved and documented in their own `activity.ts` header comments: the three-phase cadence text is pacing flavour, and a hard total-rep counter is what the point math is built on (verify this by reading those four games' comments directly, since they explain the reasoning in detail and you should follow the same resolution, not re-derive it).
3. Load the Kriya skills available in this session that cover computer vision/pose scoring and UI, if any are configured for this repo.
4. If no earlier standing/alternating ROM game can be found to pattern-match against, stop and report this instead of designing the five-file game engine from scratch.

Do not touch any other game's files, `ten-worlds-spine.ts`'s public API, or the standalone HTML prototype folders at the repo root.

---

## 1. Ground truth (verbatim from the build spec)

### Game cohort (unchanged from the Kriya New Games proposal — do not alter)

| Field | Value |
|---|---|
| New category name | Range of Motion |
| Source game | NG27 — Knee Open |
| Story world | Rajasthan — a Kalbelia dance troupe |
| New game name | The Kalbelia Knee Open |
| Primary muscle groups | outer hip muscles; side butt muscles; deep hip muscles |
| Movement direction | One bent knee opens outward, then comes back in. |
| Symmetry | Alternating left and right sides. |
| Movement type | Hip opening; controlled joint movement. |

### Story and collectible copy (use verbatim; do not rewrite)

**About the game:** "Kalbelia, the swirling snake-charmer's dance of Rajasthan, weaves a serpentine knee-opening step through its footwork — a repeated outward-and-in motion of the hip that gives the dance its coiling, sinuous look. You are learning the step from an elder of the troupe, one knee-open at a time, long before the black skirt spins fast enough to hide any mistake."

**What you collect — Serpent coils:** "a faint spiral of light traces the hip only on a full, clean knee-open. One coil is drawn for every five clean openings in a row on the same side."

**What it earns — The Kalbelia Anklet:** "worn by a dancer whose knee-open is finally trusted for the fast turns of a real performance."

### Game details

- **Clinical relevance:** Hip abduction and external rotation range of motion, alternating sides; controlled joint movement at rising tempo.
- **What the user gets out of it:** A freer hip opening and better control moving into and out of the movement.
- **Prompt for the game (calibration + play, verbatim):** The user calibrates standing with support, hips and knees tracked. A glowing marker lights up beside one knee; opening that bent knee outward to meet it, then bringing it back in, scores the movement, then a marker lights beside the other knee.
  - Phase 1 (0:00–0:10): an opening is called every 2.1 seconds.
  - Phase 2 (0:10–0:20): every 1.7 seconds.
  - Phase 3 (0:20–0:30): every 1.3 seconds.
  - This gives roughly 20 openings across the 30 seconds.
  - At 0:20, the dhol quickens for the **Serpent Turn**: for 8 seconds, openings are called every 1 second — up to 8 rapid, still-clean openings, each worth extra as the dance's signature spin. (Resolve this exactly the way the four already-shipped Volume 4 games resolve their equivalent rush windows — see Section 0, step 2.)
  - A small serpent-coil tally sits top right throughout.
- **Game duration:** 30 seconds.

### Scoring (verbatim — the arithmetic below must hold exactly)

- Each clean knee-open **outside** the Serpent Turn is worth **6 points**.
- Base ceiling: 20 openings × 6 = **120**.
- Bonus layer:
  - Serpent coils from the standard 5-clean-streak rule: up to 4 × 5 = **20**.
  - Plus the Serpent Turn: up to 8 openings × 8 = **64**.
- Bonus ceiling: **84**.
- Total ceiling (base + bonus): **204**. If your implementation's maximum achievable score doesn't reduce to 204, you have a bug — find it, don't adjust the numbers above.

### Score → Musculage conversion (shared method — via `ten-worlds-spine.ts`, do not reimplement)

1. Pre-conditioned score = base + bonus (base capped at exactly 120, bonus uncapped).
2. Standard age normalisation → conditioned score, via `computeTenWorldsScore()`.
3. Musculage = chronological age ÷ conditioned score (the module's existing safety clamp applies, same as the four shipped Volume 4 games).
4. Report the result as this game's **Range of Motion Musculage** (this is a ROM-category game — set `category: 'rom'` in the config).
5. Muscle mood via `computeMuscleMood()` — the same 8-rule cascade already implemented in the shared spine; do not reimplement it per game. Pass this game's own `BONUS_CEILING` (84) and its own tracked `consecutiveMissedCollectibleWindows`.
   - An unplayed game is scored as 0 and evaluated as such by this cascade.

### Safety and setup (Section 0.4 of the build spec)

- Non-dismissable banner, shown before every game, verbatim: **"Avoid if you have active pain. Consult a physician first."**
- The Kalbelia Knee Open is explicitly named in the build spec's **standing games** group: "clear a two-metre space; keep a wall or a chair within reach." Reflect this in the config's `detailedInstructions.safetyNotice` and calibration instruction copy, following the pattern of `pung-cholom-drummers.config.ts` (the one other standing game in this volume so far).
- This is a wellness assessment and a movement habit, not a diagnostic tool or a substitute for physiotherapy. Do not add or imply any clinical diagnosis in the UI copy.

---

## 2. What to build

Follow the exact six-file-per-game + one-config-file pattern used by the four already-shipped Volume 4 games:

1. `src/games/kalbelia-knee-open/types.ts` — raw data shape, landmark roles, HUD state (mirror an existing standing ROM game's `types.ts`).
2. `src/games/kalbelia-knee-open/calibration.ts` — standing with support, hips and knees tracked.
3. `src/games/kalbelia-knee-open/activity.ts` — the scheduler and detection engine: alternating-side glowing marker beside the knee, opening scored per Section 1's cadence/points, Serpent Turn rush window at 0:20 for 8 seconds, unconditional (no streak gate), same as the pattern documented in the four shipped Volume 4 games' `activity.ts` header comments.
4. `src/games/kalbelia-knee-open/scoring.ts` — thin wrapper around `computeTenWorldsScore()` / `computeMuscleMood()`, exporting `BONUS_CEILING = 84`.
5. `src/games/kalbelia-knee-open/audio.ts` — sfx/voice cues, mirroring an existing game's audio.ts shape.
6. `src/games/kalbelia-knee-open/ui.ts` — canvas drawing: skeleton, knee-side marker, serpent-coil tally, Serpent Turn overlay, progress label.
7. `src/config/games/kalbelia-knee-open.config.ts` — `id: 'kalbelia-knee-open'`, `name: 'The Kalbelia Knee Open'`, `category: 'rom'`, `durationSeconds: 30`, story/collectible copy verbatim from Section 1, calibration/safety copy per Section 1's safety group.
8. Register it in `src/config/games/index.ts` (import + `ALL_GAME_CONFIGS` array entry, next free `sortOrder`).

---

## 3. Hard constraints

- Base ceiling is exactly 120. Bonus ceiling is exactly 84. Total is exactly 204.
- Game duration is exactly 30 seconds.
- Do not invent a muscle group, movement cue, or camera landmark not listed in Section 1. If MediaPipe tracking needs something beyond hips/knees, ask rather than guess.
- Do not give this game a shared story, character, collectible name, or treasure with any other Kriya game, in this volume or any other. "Serpent coils" and "The Kalbelia Anklet" belong to this game alone.
- Do not touch `ten-worlds-spine.ts`'s public API, any other game's files, or the standalone HTML prototype folders at the repo root.

## 4. After you build

1. Confirm the project's TypeScript check (whatever script this repo uses — check `package.json`; don't assume `tsc --noEmit` runs cleanly without checking) reports zero new errors.
2. Recompute this game's total ceiling from your own implementation (simulate a perfect run) and confirm it equals 204.
3. Confirm the game appears in `ALL_GAME_CONFIGS` and is reachable from the existing launcher/catalog UI the same way the other Volume 4 games are.
4. Report back: which existing standing/alternating ROM game you pattern-matched against, the `sortOrder` you assigned, and any assumption you had to make that wasn't explicit in this document.
