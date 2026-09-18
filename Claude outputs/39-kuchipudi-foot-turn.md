# Claude Code Build Prompt — Game 39: The Kuchipudi Foot Turn

**Series position:** Volume 4 ("Ten Games Once More, Ten Worlds Once More"), Game 9 of 10 → overall Kriya game #39.
**Category:** Range of Motion · **Source game:** NG44 — Ankle Turn In (Kriya New Games proposal) · **Collects:** Anklet chimes · **Earns:** The Kuchipudi Anklets
**Repo:** `Kriya_ninja_move` (the Next.js movement-games app — NOT the `kriya-v3` marketing/app repo. Ignore the standalone HTML game folders at the repo root such as `cat_stance/`, `snake_coil/`, etc. — those are a separate, older prototype format and are out of scope.)

---

## 0. Read this whole section before writing any code

This document is the **only** source of truth for this game's numbers, wording and rules. Every figure below is copied verbatim from the approved build spec (`Kriya_Ten_Games_Once_More_Ten_Worlds_Once_More.docx`, Section 9). Do not round, rebalance, "improve," or invent any number, cue, muscle name, or line of copy that isn't written here. If something you need isn't specified here, stop and ask instead of guessing.

**This repo's confirmed structure** (verified directly in the codebase, not assumed — use it as-is):

- Each game lives in its own folder at `src/games/<slug>/`, containing exactly six files: `activity.ts` (scheduler, movement detection, scoring bookkeeping — PURE, no DOM), `audio.ts`, `calibration.ts`, `scoring.ts` (thin wrapper around the shared spine), `types.ts`, `ui.ts`.
- Each game has a matching config at `src/config/games/<slug>.config.ts`, exporting a `GameConfig` object (see `src/config/games/types.ts` for the exact shape).
- Every game config is imported and added to `ALL_GAME_CONFIGS` in `src/config/games/index.ts` — the single registry. Add your new game's import and array entry there, with the next unused `sortOrder` — check `index.ts` yourself for the current highest assigned value before picking one; do not assume any specific number is still free, since Games 35–38 of this same volume may have already claimed several.
- The shared scoring module is `src/lib/scoring/ten-worlds-spine.ts`, exporting `computeTenWorldsScore()` and `computeMuscleMood()`, plus `TEN_WORLDS_BASE_CEILING = 120`. **Reuse this module exactly as the already-shipped Volume 4 games do** (read `pung-cholom-drummers/scoring.ts`, `kalbelia-knee-open/scoring.ts` etc. — whichever of this volume's games are already built — as your template). Do **not** duplicate it, and do **not** use the older `computeMusculage()` / `computeCDE()` helpers from `src/config/scoring/musculage-bonus.ts` — those cap the bonus layer at 30 points, and this series' bonus layer is deliberately uncapped.

**Mandatory pre-work, in order:**

1. Read `src/config/games/types.ts` and `src/lib/scoring/ten-worlds-spine.ts` in full.
2. This game is a **single-joint, alternating-side, one-side-per-session** movement — most structurally similar to Games 37/38 in this volume (single side per 30-second round, other side "on a future play") but a dynamic rep, not a hold. Read whichever already-built game in `src/games/` most closely matches this shape and pattern-match its structure: look specifically for how a game handles "one side per session, alternate side on a future play" (rather than alternating every rep within one session, which is how Games 31/32/35/36 work) — this is a different resolution and you should find precedent for it specifically rather than defaulting to every-rep alternation. If no exact precedent for single-side-per-session dynamic reps exists yet, use the closest available (e.g. a hold-based single-side game, adapted for a dynamic rep) and document your reasoning in the code comments the way this codebase's existing `activity.ts` files already do.
3. Read the four already-shipped Volume 4 games' `activity.ts` header comments (in particular `pung-cholom-drummers` and `kalari-cat-and-cow`) for the documented, already-established resolution of the "three-phase cadence text is pacing flavour, not a formula — a hard rep counter is what the point math is built on" ambiguity, and follow the same resolution here.
4. If no earlier game can be found to pattern-match against at all, stop and report this instead of designing the five-file game engine from scratch.

Do not touch any other game's files, `ten-worlds-spine.ts`'s public API, or the standalone HTML prototype folders at the repo root.

---

## 1. Ground truth (verbatim from the build spec)

### Game cohort (unchanged from the Kriya New Games proposal — do not alter)

| Field | Value |
|---|---|
| New category name | Range of Motion |
| Source game | NG44 — Ankle Turn In |
| Story world | Andhra Pradesh — a Kuchipudi dance school |
| New game name | The Kuchipudi Foot Turn |
| Primary muscle groups | inner ankle muscles; foot muscles |
| Movement direction | Foot turns inward, then comes back to the middle. |
| Symmetry | One side at a time. |
| Movement type | Foot turning; ankle movement. |

### Story and collectible copy (use verbatim; do not rewrite)

**About the game:** "Kuchipudi footwork, taught in dance schools across Andhra Pradesh, builds from a set of precise foot-turns long before a student is given the small brass anklet bells that ring out every step — an inward turn of the foot, controlled and exact, is one of the first the syllabus demands. You are a beginner in the school, turning the bare foot before it ever wears a bell."

**What you collect — Anklet chimes:** "a faint chime sounds only on a full, controlled inward turn. One chime rings for every five clean turns in a row on the same foot."

**What it earns — The Kuchipudi Anklets:** "the small bells given to a student whose footwork is finally exact enough to wear them."

### Game details

- **Clinical relevance:** Ankle inversion range of motion and foot control, one side at a time; precision sustained at rising tempo.
- **What the user gets out of it:** A freer, more controlled ankle turn and steadier footwork on both feet.
- **Prompt for the game (calibration + play, verbatim):** The user calibrates seated or standing with support, tracked at the ankle and foot. A glowing marker lights up to the inside of one foot; turning the foot inward to meet it, then back to the middle, scores the turn.
  - Phase 1 (0:00–0:10): a turn is called every 1.1 seconds.
  - Phase 2 (0:10–0:20): every 0.9 seconds.
  - Phase 3 (0:20–0:30): every 0.7 seconds.
  - This gives roughly 30 turns on **one foot only** — the other foot is taken on a future play (implement single-side play for this session; do not attempt to fit both feet into one 30-second round).
  - At 0:20, the teacher calls the tempo up for the **Tala Rush**: for 8 seconds, turns are called every 0.5 seconds — up to 14 rapid, still-controlled turns, each worth extra as the syllabus's fastest count. (Resolve the cadence-vs-hard-counter ambiguity exactly the way the already-shipped Volume 4 games resolve their equivalent rush windows — see Section 0, steps 2–3.)
  - A small anklet-chime tally sits top right throughout.
- **Game duration:** 30 seconds.

### Scoring (verbatim — the arithmetic below must hold exactly)

- Each clean inward turn **outside** the Tala Rush is worth **4 points**.
- Base ceiling: 30 turns × 4 = **120**.
- Bonus layer:
  - Anklet chimes from the standard 5-clean-streak rule: up to 6 × 5 = **30**.
  - Plus the Tala Rush: up to 14 turns × 6 = **84**.
- Bonus ceiling: **114**.
- Total ceiling (base + bonus): **234**. If your implementation's maximum achievable score doesn't reduce to 234, you have a bug — find it, don't adjust the numbers above.

### Score → Musculage conversion (shared method — via `ten-worlds-spine.ts`, do not reimplement)

1. Pre-conditioned score = base + bonus (base capped at exactly 120, bonus uncapped).
2. Standard age normalisation → conditioned score, via `computeTenWorldsScore()`.
3. Musculage = chronological age ÷ conditioned score (module's existing safety clamp applies).
4. Report as this game's **Range of Motion Musculage** (`category: 'rom'`).
5. Muscle mood via `computeMuscleMood()` — the shared 8-rule cascade, not reimplemented per game. Pass this game's own `BONUS_CEILING` (114) and its tracked `consecutiveMissedCollectibleWindows`.
   - An unplayed game is scored as 0 and evaluated as such by this cascade.

### Safety and setup (Section 0.4 of the build spec)

- Non-dismissable banner, shown before every game, verbatim: **"Avoid if you have active pain. Consult a physician first."**
- The Kuchipudi Foot Turn is explicitly named in the build spec's **standing games** group: "clear a two-metre space; keep a wall or a chair within reach." Note the per-game prompt text above also allows a seated calibration ("The user calibrates seated or standing with support") — implement both calibration options as stated in the "Prompt for the Game" text, but show the standing-game space/support guidance from Section 0.4 regardless of which the user picks, exactly as `pung-cholom-drummers.config.ts` (the other game in this volume with the same standing-or-seated allowance) already does.
- This is a wellness assessment and a movement habit, not a diagnostic tool or a substitute for physiotherapy. Do not add or imply any clinical diagnosis in the UI copy.

---

## 2. What to build

Follow the exact six-file-per-game + one-config-file pattern used by the already-shipped Volume 4 games:

1. `src/games/kuchipudi-foot-turn/types.ts` — raw data shape, landmark roles, HUD state.
2. `src/games/kuchipudi-foot-turn/calibration.ts` — seated or standing with support, ankle and foot tracked.
3. `src/games/kuchipudi-foot-turn/activity.ts` — scheduler and detection: glowing marker to the inside of one foot, inward-turn-then-centre scored per Section 1's cadence/points, single foot only this session, Tala Rush window at 0:20 for 8 seconds, unconditional (no streak gate).
4. `src/games/kuchipudi-foot-turn/scoring.ts` — thin wrapper around `computeTenWorldsScore()` / `computeMuscleMood()`, exporting `BONUS_CEILING = 114`.
5. `src/games/kuchipudi-foot-turn/audio.ts` — sfx/voice cues.
6. `src/games/kuchipudi-foot-turn/ui.ts` — canvas drawing: skeleton, foot-inside marker, anklet-chime tally, Tala Rush overlay, progress label.
7. `src/config/games/kuchipudi-foot-turn.config.ts` — `id: 'kuchipudi-foot-turn'`, `name: 'The Kuchipudi Foot Turn'`, `category: 'rom'`, `durationSeconds: 30`, story/collectible copy verbatim from Section 1, calibration/safety copy per Section 1's safety group.
8. Register it in `src/config/games/index.ts` (import + `ALL_GAME_CONFIGS` array entry, next free `sortOrder`).

---

## 3. Hard constraints

- Base ceiling is exactly 120. Bonus ceiling is exactly 114. Total is exactly 234.
- Game duration is exactly 30 seconds. Only one foot is played per session — do not invent a two-foot round to "complete" the movement; the docx explicitly defers the other foot to a future play.
- Do not invent a muscle group, movement cue, or camera landmark not listed in Section 1. If MediaPipe tracking needs something beyond ankle/foot, ask rather than guess — note MediaPipe's foot landmarks are coarse (heel, foot index, ankle only), so flag to the user if finer inward-turn detection than the available landmarks support is implied.
- Do not give this game a shared story, character, collectible name, or treasure with any other Kriya game, in this volume or any other. "Anklet chimes" and "The Kuchipudi Anklets" belong to this game alone.
- Do not touch `ten-worlds-spine.ts`'s public API, any other game's files, or the standalone HTML prototype folders at the repo root.

## 4. After you build

1. Confirm the project's TypeScript check (check `package.json` for the actual script name; don't assume) reports zero new errors.
2. Recompute this game's total ceiling from your own implementation (simulate a perfect run) and confirm it equals 234.
3. Confirm the game appears in `ALL_GAME_CONFIGS` and is reachable from the existing launcher/catalog UI the same way the other Volume 4 games are.
4. Report back: which existing game you pattern-matched against for the single-side-per-session structure and the rush-window timing, the `sortOrder` you assigned, and any assumption you had to make that wasn't explicit in this document.
