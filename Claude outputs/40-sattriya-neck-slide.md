# Claude Code Build Prompt — Game 40: The Sattriya Neck Slide

**Series position:** Volume 4 ("Ten Games Once More, Ten Worlds Once More"), Game 10 of 10 → overall Kriya game #40 — the final game of this volume.
**Category:** Range of Motion · **Source game:** NG48 — Neck Side Slide (Kriya New Games proposal) · **Collects:** Mirror glints · **Earns:** The Sattriya Scarf
**Repo:** `Kriya_ninja_move` (the Next.js movement-games app — NOT the `kriya-v3` marketing/app repo. Ignore the standalone HTML game folders at the repo root such as `cat_stance/`, `snake_coil/`, etc. — those are a separate, older prototype format and are out of scope.)

---

## 0. Read this whole section before writing any code

This document is the **only** source of truth for this game's numbers, wording and rules. Every figure below is copied verbatim from the approved build spec (`Kriya_Ten_Games_Once_More_Ten_Worlds_Once_More.docx`, Section 10). Do not round, rebalance, "improve," or invent any number, cue, muscle name, or line of copy that isn't written here. If something you need isn't specified here, stop and ask instead of guessing.

**This repo's confirmed structure** (verified directly in the codebase, not assumed — use it as-is):

- Each game lives in its own folder at `src/games/<slug>/`, containing exactly six files: `activity.ts` (scheduler, movement detection, scoring bookkeeping — PURE, no DOM), `audio.ts`, `calibration.ts`, `scoring.ts` (thin wrapper around the shared spine), `types.ts`, `ui.ts`.
- Each game has a matching config at `src/config/games/<slug>.config.ts`, exporting a `GameConfig` object (see `src/config/games/types.ts` for the exact shape).
- Every game config is imported and added to `ALL_GAME_CONFIGS` in `src/config/games/index.ts` — the single registry. Add your new game's import and array entry there, with the next unused `sortOrder` — check `index.ts` yourself for the current highest assigned value; do not assume a specific number is still free, since the other nine games of this volume may already have claimed several by the time you do this.
- The shared scoring module is `src/lib/scoring/ten-worlds-spine.ts`, exporting `computeTenWorldsScore()` and `computeMuscleMood()`, plus `TEN_WORLDS_BASE_CEILING = 120`. **Reuse this module exactly as the already-shipped Volume 4 games do.** Do **not** duplicate it, and do **not** use the older `computeMusculage()` / `computeCDE()` helpers — those cap the bonus layer at 30 points, and this series' bonus layer is deliberately uncapped.

**Mandatory pre-work, in order:**

1. Read `src/config/games/types.ts` and `src/lib/scoring/ten-worlds-spine.ts` in full.
2. This game is a standing-or-seated, alternating-EVERY-rep (not one-side-per-session), single-joint ROM movement — structurally closest to Game 31 (The Pung Cholom Drummers, which also allows standing or seated) for the calibration/posture handling, and closest to Games 35/36 (The Kalbelia Knee Open, The Bhangra Kickback — both alternate every rep) for the alternating-side scheduling pattern. Read whichever of these is already built in `src/games/` end to end — `activity.ts`, `scoring.ts`, `types.ts`, `ui.ts`, `.config.ts` — as your structural template. If none of them are built yet, find another already-shipped alternating-every-rep game elsewhere in the codebase and pattern-match against that instead.
3. This game tracks the **head/chin and shoulders**, not a limb — read how this codebase's other head/neck-tracking game(s), if any exist among the 30 already-shipped Volumes 1–3 games (search `src/config/games/` configs for neck/head-related movement descriptions), detect a head position relative to a fixed shoulder/torso reference, since MediaPipe's face/head landmarks behave differently from limb landmarks (no elbow-angle-style joint geometry). Adapt that approach; do not invent a new head-tracking method from scratch if precedent exists.
4. Read the four already-shipped Volume 4 games' `activity.ts` header comments for the documented resolution of the "three-phase cadence text is pacing flavour, not a formula — a hard rep counter is what the point math is built on" ambiguity, and follow the same resolution here.
5. If no earlier game can be found to pattern-match against at all, stop and report this instead of designing the five-file game engine from scratch.

Do not touch any other game's files, `ten-worlds-spine.ts`'s public API, or the standalone HTML prototype folders at the repo root.

---

## 1. Ground truth (verbatim from the build spec)

### Game cohort (unchanged from the Kriya New Games proposal — do not alter)

| Field | Value |
|---|---|
| New category name | Range of Motion |
| Source game | NG48 — Neck Side Slide |
| Story world | Majuli, Assam — a Sattriya dance school |
| New game name | The Sattriya Neck Slide |
| Primary muscle groups | side neck muscles; deep neck muscles |
| Movement direction | Head slides to one side, then to the other while the face stays forward. |
| Symmetry | Alternating left and right sides. |
| Movement type | Side head movement; neck control. |

### Story and collectible copy (use verbatim; do not rewrite)

**About the game:** "Sattriya, the classical dance tradition preserved on Majuli island, teaches a precise sideways neck-slide as one of its earliest facial and head exercises — the chin stays level and forward while the head glides side to side, a small isolation that has to look effortless long before it's asked to carry any expression. You are a new student at the school, sliding the neck alone in front of a mirror before it is asked to do anything more."

**What you collect — Mirror glints:** "a faint glint of light catches only on a slide kept level and centred. One glint is caught for every five clean slides in a row."

**What it earns — The Sattriya Scarf:** "given to a student whose neck-slide is finally steady enough to join the full exercise sequence."

### Game details

- **Clinical relevance:** Cervical lateral translation, isolated from rotation or tilt; symmetric neck control at rising tempo.
- **What the user gets out of it:** Better neck control and a freer, more isolated side-to-side movement.
- **Prompt for the game (calibration + play, verbatim):** The user is seated or standing facing the camera, chin and shoulders tracked against a fixed centre reference. A glowing marker lights up to one side of the face; sliding the head sideways to meet it, level and without tilting, then returning to centre, scores the slide, then a marker lights on the other side.
  - Phase 1 (0:00–0:10): a slide is called every 1.3 seconds.
  - Phase 2 (0:10–0:20): every 1 second.
  - Phase 3 (0:20–0:30): every 0.8 seconds.
  - This gives roughly 24 slides across the 30 seconds, alternating sides every rep.
  - At 0:20, the mirror drill quickens for the **Mirror Rush**: for 8 seconds, slides are called every 0.6 seconds — up to 11 rapid, still-level slides, each worth extra as the drill's final, fastest count. (Resolve the cadence-vs-hard-counter ambiguity exactly the way the already-shipped Volume 4 games resolve their equivalent rush windows — see Section 0, step 4.)
  - A small mirror-glint tally sits top right throughout.
- **Game duration:** 30 seconds.

### Scoring (verbatim — the arithmetic below must hold exactly)

- Each clean slide **outside** the Mirror Rush is worth **5 points**.
- Base ceiling: 24 slides × 5 = **120**.
- Bonus layer:
  - Mirror glints from the standard 5-clean-streak rule: up to 4 × 5 = **20**.
  - Plus the Mirror Rush: up to 11 slides × 8 = **88**.
- Bonus ceiling: **108**.
- Total ceiling (base + bonus): **228**. If your implementation's maximum achievable score doesn't reduce to 228, you have a bug — find it, don't adjust the numbers above.

### Score → Musculage conversion (shared method — via `ten-worlds-spine.ts`, do not reimplement)

1. Pre-conditioned score = base + bonus (base capped at exactly 120, bonus uncapped).
2. Standard age normalisation → conditioned score, via `computeTenWorldsScore()`.
3. Musculage = chronological age ÷ conditioned score (module's existing safety clamp applies).
4. Report as this game's **Range of Motion Musculage** (`category: 'rom'`).
5. Muscle mood via `computeMuscleMood()` — the shared 8-rule cascade, not reimplemented per game. Pass this game's own `BONUS_CEILING` (108) and its tracked `consecutiveMissedCollectibleWindows`.
   - An unplayed game is scored as 0 and evaluated as such by this cascade.

### Critical isolation requirement — do not skip this

The movement is explicitly **cervical lateral translation, isolated from rotation or tilt**: "sliding the head sideways... level and without tilting." A slide must not score if it's actually a head turn (rotation) or a head tilt (ear-to-shoulder) — only a level, forward-facing sideways glide counts. Build a rejection/isolation gate for rotation and tilt the same way `kumbhars-kick-wheel/activity.ts` gates its pelvis rock on the shoulders staying still, and the same way `kalari-cat-and-cow/activity.ts` requires both tracked endpoints to move together — read those two files for the pattern, and apply the same discipline here, since "the face stays forward" and "level and without tilting" are both explicit constraints in the docx, not incidental description.

### Safety and setup (Section 0.4 of the build spec)

- Non-dismissable banner, shown before every game, verbatim: **"Avoid if you have active pain. Consult a physician first."**
- The Sattriya Neck Slide is explicitly named in the build spec's **standing games** group: "clear a two-metre space; keep a wall or a chair within reach." Note the per-game prompt text above also allows a seated calibration ("seated or standing facing the camera") — implement both calibration options as stated, but show the standing-game space/support guidance regardless of which the user picks, following the pattern already used for `pung-cholom-drummers.config.ts` and (if already built) `kuchipudi-foot-turn.config.ts`.
- This is a wellness assessment and a movement habit, not a diagnostic tool or a substitute for physiotherapy. Do not add or imply any clinical diagnosis in the UI copy.

---

## 2. What to build

Follow the exact six-file-per-game + one-config-file pattern used by the already-shipped Volume 4 games:

1. `src/games/sattriya-neck-slide/types.ts` — raw data shape, landmark roles, HUD state.
2. `src/games/sattriya-neck-slide/calibration.ts` — seated or standing facing the camera, chin and shoulders tracked against a fixed centre reference.
3. `src/games/sattriya-neck-slide/activity.ts` — scheduler and detection: alternating-side glowing marker beside the face, level-and-centred slide scored per Section 1's cadence/points, rotation/tilt rejection gate (see Section 1's "Critical isolation requirement"), Mirror Rush window at 0:20 for 8 seconds, unconditional (no streak gate).
4. `src/games/sattriya-neck-slide/scoring.ts` — thin wrapper around `computeTenWorldsScore()` / `computeMuscleMood()`, exporting `BONUS_CEILING = 108`.
5. `src/games/sattriya-neck-slide/audio.ts` — sfx/voice cues.
6. `src/games/sattriya-neck-slide/ui.ts` — canvas drawing: skeleton/face reference, side marker, mirror-glint tally, Mirror Rush overlay, progress label.
7. `src/config/games/sattriya-neck-slide.config.ts` — `id: 'sattriya-neck-slide'`, `name: 'The Sattriya Neck Slide'`, `category: 'rom'`, `durationSeconds: 30`, story/collectible copy verbatim from Section 1, calibration/safety copy per Section 1's safety group.
8. Register it in `src/config/games/index.ts` (import + `ALL_GAME_CONFIGS` array entry, next free `sortOrder`).

---

## 3. Hard constraints

- Base ceiling is exactly 120. Bonus ceiling is exactly 108. Total is exactly 228.
- Game duration is exactly 30 seconds.
- Do not invent a muscle group, movement cue, or camera landmark not listed in Section 1. If MediaPipe's available landmarks (face mesh vs. pose landmarks — check what this codebase already uses for head tracking, if anything) can't reliably distinguish a lateral slide from a rotation or tilt, flag this rather than shipping a gate that doesn't actually isolate the movement.
- Do not give this game a shared story, character, collectible name, or treasure with any other Kriya game, in this volume or any other. "Mirror glints" and "The Sattriya Scarf" belong to this game alone.
- Do not touch `ten-worlds-spine.ts`'s public API, any other game's files, or the standalone HTML prototype folders at the repo root.

## 4. After you build

1. Confirm the project's TypeScript check (check `package.json` for the actual script name; don't assume) reports zero new errors.
2. Recompute this game's total ceiling from your own implementation (simulate a perfect run) and confirm it equals 228.
3. Confirm the game appears in `ALL_GAME_CONFIGS` and is reachable from the existing launcher/catalog UI the same way the other Volume 4 games are.
4. This is the tenth and final game of Volume 4 — once it's built, all 10 Volume 4 games (and all 40 games across Volumes 1–4) are in the codebase. Cross-check this game's base/bonus/total (120/108/228) against the docx's own Appendix cross-check table one more time before calling it done.
5. Report back: which existing game(s) you pattern-matched against for the alternating-side scheduling and for head/neck tracking specifically, the `sortOrder` you assigned, and any assumption you had to make that wasn't explicit in this document.
