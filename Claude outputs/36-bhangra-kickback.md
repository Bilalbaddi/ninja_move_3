# Claude Code Build Prompt — Game 36: The Bhangra Kickback

**Series position:** Volume 4 ("Ten Games Once More, Ten Worlds Once More"), Game 6 of 10 → overall Kriya game #36.
**Category:** Range of Motion · **Source game:** NG32 — Bent-Leg Kickback (Kriya New Games proposal) · **Collects:** Dhol beats · **Earns:** The Bhangra Turban Pin
**Repo:** `Kriya_ninja_move` (the Next.js movement-games app — NOT the `kriya-v3` marketing/app repo. Ignore the standalone HTML game folders at the repo root such as `cat_stance/`, `snake_coil/`, etc. — those are a separate, older prototype format and are out of scope.)

---

## 0. Read this whole section before writing any code

This document is the **only** source of truth for this game's numbers, wording and rules. Every figure below is copied verbatim from the approved build spec (`Kriya_Ten_Games_Once_More_Ten_Worlds_Once_More.docx`, Section 6). Do not round, rebalance, "improve," or invent any number, cue, muscle name, or line of copy that isn't written here. If something you need isn't specified here, stop and ask instead of guessing.

**This repo's confirmed structure** (verified directly in the codebase, not assumed — use it as-is):

- Each game lives in its own folder at `src/games/<slug>/`, containing exactly six files: `activity.ts` (scheduler, movement detection, scoring bookkeeping — PURE, no DOM), `audio.ts` (sfx/voice), `calibration.ts`, `scoring.ts` (thin wrapper around the shared spine), `types.ts`, `ui.ts` (canvas drawing helpers).
- Each game has a matching config at `src/config/games/<slug>.config.ts`, exporting a `GameConfig` object (see `src/config/games/types.ts` for the exact shape).
- Every game config is imported and added to the `ALL_GAME_CONFIGS` array in `src/config/games/index.ts` — the single registry. Add your new game's import and array entry there. Give it the next unused `sortOrder` — check `index.ts` yourself for the current highest assigned value before picking one (as of this document, the highest is 41 for `kumbhars-kick-wheel`, but Game 35/Kalbelia Knee Open may already have claimed the next one by the time you do this — check first).
- The shared scoring module is `src/lib/scoring/ten-worlds-spine.ts`, exporting `computeTenWorldsScore()` and `computeMuscleMood()`, plus `TEN_WORLDS_BASE_CEILING = 120`. **Reuse this module exactly as the already-shipped Volume 4 games do** (read `pung-cholom-drummers/scoring.ts`, `kalari-cat-and-cow/scoring.ts` etc. as your template). Do **not** duplicate it, and do **not** use the older `computeMusculage()` / `computeCDE()` helpers — those cap the bonus layer at 30, and this series' bonus is deliberately uncapped.

**Mandatory pre-work, in order:**

1. Read `src/config/games/types.ts` and `src/lib/scoring/ten-worlds-spine.ts` in full.
2. Read one already-shipped standing, alternating-side ROM or Mobility game end to end — its `activity.ts`, `scoring.ts`, `types.ts`, `ui.ts`, and `.config.ts` — as your structural template. This game (Bhangra Kickback) is standing, alternating left/right leg, hip-extension movement, gated by a rising-density three-phase cadence with a named rush window at 0:20 for 8 seconds — structurally almost identical to Game 35 (The Kalbelia Knee Open) in this same volume, just a different joint/plane. If Game 35 has already been built by the time you do this, use it directly as your template rather than searching further. Otherwise, find a standing, alternating-leg game elsewhere in `src/games/` and pattern-match its structure, in particular how the three-phase-cadence-vs-hard-counter ambiguity is resolved — see the header comments in the four already-shipped Volume 4 games' `activity.ts` files for the documented resolution and reasoning; follow the same resolution, don't re-derive it.
3. If no earlier standing/alternating-leg game can be found to pattern-match against, stop and report this instead of designing the five-file game engine from scratch.

Do not touch any other game's files, `ten-worlds-spine.ts`'s public API, or the standalone HTML prototype folders at the repo root.

---

## 1. Ground truth (verbatim from the build spec)

### Game cohort (unchanged from the Kriya New Games proposal — do not alter)

| Field | Value |
|---|---|
| New category name | Range of Motion |
| Source game | NG32 — Bent-Leg Kickback |
| Story world | Punjab — a village bhangra akhara before the harvest festival |
| New game name | The Bhangra Kickback |
| Primary muscle groups | butt muscles; back thigh muscles; hip muscles; belly muscles |
| Movement direction | One bent leg moves backward and up, then returns down. |
| Symmetry | Alternating left and right legs. |
| Movement type | Hip movement; leg control. |

### Story and collectible copy (use verbatim; do not rewrite)

**About the game:** "In a Punjab village akhara, bhangra dancers drill a sharp backward leg-kick to the beat of the dhol long before Baisakhi, the harvest festival the dance is built to celebrate — a clean kickback that snaps the leg up and back in time with the drum. You are new to the akhara, matching the kick to the beat before you're allowed to dance in the front row."

**What you collect — Dhol beats:** "a beat sounds in time only on a full, controlled kickback. One is caught for every five clean kicks in a row on the same leg."

**What it earns — The Bhangra Turban Pin:** "given to a dancer whose kickback finally lands square on the beat."

### Game details

- **Clinical relevance:** Hip extension and gluteal strength through a bent-knee kickback pattern; core stability sustained at rising tempo.
- **What the user gets out of it:** Stronger hips and glutes, and a more controlled backward leg movement.
- **Prompt for the game (calibration + play, verbatim):** The user calibrates standing with support, hips, knees and belly tracked. A glowing marker lights up behind one heel; kicking that bent leg back and up to meet it, then lowering with control, scores the kick, then a marker lights behind the other heel.
  - Phase 1 (0:00–0:10): a kick is called every 2.1 seconds.
  - Phase 2 (0:10–0:20): every 1.7 seconds.
  - Phase 3 (0:20–0:30): every 1.3 seconds.
  - This gives roughly 20 kicks across the 30 seconds.
  - At 0:20, the dhol builds to the **Baisakhi Beat**: for 8 seconds, kicks are called every 1 second — up to 8 rapid, still-controlled kicks, each worth extra as the festival's opening call. (Resolve this exactly the way the four already-shipped Volume 4 games resolve their equivalent rush windows — see Section 0, step 2.)
  - A small dhol-beat tally sits top right throughout.
- **Game duration:** 30 seconds.

### Scoring (verbatim — the arithmetic below must hold exactly)

- Each clean kickback **outside** the Baisakhi Beat is worth **6 points**.
- Base ceiling: 20 kicks × 6 = **120**.
- Bonus layer:
  - Dhol beats from the standard 5-clean-streak rule: up to 4 × 5 = **20**.
  - Plus the Baisakhi Beat: up to 8 kicks × 8 = **64**.
- Bonus ceiling: **84**.
- Total ceiling (base + bonus): **204**. If your implementation's maximum achievable score doesn't reduce to 204, you have a bug — find it, don't adjust the numbers above.

### Score → Musculage conversion (shared method — via `ten-worlds-spine.ts`, do not reimplement)

1. Pre-conditioned score = base + bonus (base capped at exactly 120, bonus uncapped).
2. Standard age normalisation → conditioned score, via `computeTenWorldsScore()`.
3. Musculage = chronological age ÷ conditioned score (module's existing safety clamp applies).
4. Report as this game's **Range of Motion Musculage** (`category: 'rom'`).
5. Muscle mood via `computeMuscleMood()` — the shared 8-rule cascade, not reimplemented per game. Pass this game's `BONUS_CEILING` (84) and its tracked `consecutiveMissedCollectibleWindows`.
   - An unplayed game is scored as 0 and evaluated as such by this cascade.

### Safety and setup (Section 0.4 of the build spec)

- Non-dismissable banner, shown before every game, verbatim: **"Avoid if you have active pain. Consult a physician first."**
- The Bhangra Kickback is explicitly named in the build spec's **standing games** group: "clear a two-metre space; keep a wall or a chair within reach." Reflect this in the config's `detailedInstructions.safetyNotice` and calibration instruction copy, following the pattern of `pung-cholom-drummers.config.ts`.
- Note the kickback is a backward movement performed while standing on one leg momentarily — make the balance/support guidance (wall or chair within reach) especially clear in the instructions, since this is more balance-demanding than a simple standing ROM movement even though it is categorised as Range of Motion, not Balance.
- This is a wellness assessment and a movement habit, not a diagnostic tool or a substitute for physiotherapy. Do not add or imply any clinical diagnosis in the UI copy.

---

## 2. What to build

Follow the exact six-file-per-game + one-config-file pattern used by the four already-shipped Volume 4 games:

1. `src/games/bhangra-kickback/types.ts` — raw data shape, landmark roles, HUD state.
2. `src/games/bhangra-kickback/calibration.ts` — standing with support, hips, knees and belly tracked.
3. `src/games/bhangra-kickback/activity.ts` — scheduler and detection: alternating-side glowing marker behind the heel, kickback scored per Section 1's cadence/points, Baisakhi Beat rush window at 0:20 for 8 seconds, unconditional (no streak gate).
4. `src/games/bhangra-kickback/scoring.ts` — thin wrapper around `computeTenWorldsScore()` / `computeMuscleMood()`, exporting `BONUS_CEILING = 84`.
5. `src/games/bhangra-kickback/audio.ts` — sfx/voice cues.
6. `src/games/bhangra-kickback/ui.ts` — canvas drawing: skeleton, heel-side marker, dhol-beat tally, Baisakhi Beat overlay, progress label.
7. `src/config/games/bhangra-kickback.config.ts` — `id: 'bhangra-kickback'`, `name: 'The Bhangra Kickback'`, `category: 'rom'`, `durationSeconds: 30`, story/collectible copy verbatim from Section 1, calibration/safety copy per Section 1's safety group.
8. Register it in `src/config/games/index.ts` (import + `ALL_GAME_CONFIGS` array entry, next free `sortOrder`).

---

## 3. Hard constraints

- Base ceiling is exactly 120. Bonus ceiling is exactly 84. Total is exactly 204.
- Game duration is exactly 30 seconds.
- Do not invent a muscle group, movement cue, or camera landmark not listed in Section 1. If MediaPipe tracking needs something beyond hips/knees/belly, ask rather than guess.
- Do not give this game a shared story, character, collectible name, or treasure with any other Kriya game, in this volume or any other. "Dhol beats" and "The Bhangra Turban Pin" belong to this game alone.
- Do not touch `ten-worlds-spine.ts`'s public API, any other game's files, or the standalone HTML prototype folders at the repo root.

## 4. After you build

1. Confirm the project's TypeScript check (check `package.json` for the actual script name; don't assume) reports zero new errors.
2. Recompute this game's total ceiling from your own implementation (simulate a perfect run) and confirm it equals 204.
3. Confirm the game appears in `ALL_GAME_CONFIGS` and is reachable from the existing launcher/catalog UI the same way the other Volume 4 games are.
4. Report back: which existing standing/alternating-leg game you pattern-matched against, the `sortOrder` you assigned, and any assumption you had to make that wasn't explicit in this document.
