> **REPLACED. Do not use this file.** Use `five-activities-pack/00_START_HERE.md` instead: same result, pre-built and type-checked, split into short steps so Claude Code does not stall.

# Claude Code prompt: Games page and pre-game flow for five activities (Isotropy style)

> Paste this whole file into Claude Code, opened in the **WORKSPACE** folder.
> Work through it phase by phase. Stop at the end of each phase and report back (format in §9) before you start the next one.

---

## 0. Folders and hard rules. Read these first; they apply to every phase.

| Role | Path | What you may do |
|---|---|---|
| **WORKSPACE** (edit here) | `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move` | Read and edit, **only inside `src/`, `public/`, `scripts/`, `tailwind.config.ts`**. |
| **REFERENCE** (read-only) | `C:\Users\BILAL BUDDI\Downloads\kriya_updated\kriya-v3-main` | **Read and copy only.** Never write, format, lint, `npm install`, build or run git there. |

**HARD RULES**

1. **Scope is the Next.js app in `WORKSPACE/src`.** Ignore the HTML game folders at the workspace root (`cat_stance/`, `fish_tap/`, `snake_strike/`, `index.html`, `launcher-styles.css` and the rest). Do not open, edit or delete them.
2. **Only these five activities change.** Every other game in `src/` must behave exactly as it does today:

   | # | Route id | Name | `category` | Parameter on Isotropy surfaces | `sortOrder` |
   |---|---|---|---|---|---|
   | 1 | `nagada-duel` | The Nagada Duel | `reflex` | Reflex | 19 |
   | 2 | `living-root-bridge` | The Living Root Bridge | `balance` | Balance | 20 |
   | 3 | `mallakhamb-pole` | The Mallakhamb Pole | `balance` | Balance | 21 |
   | 4 | `kabaddi-raiders-haryana` | The Kabaddi Raiders of Haryana | `rom` | Flexibility | 32 |
   | 5 | `bhangra-kickback` | The Bhangra Kickback | `rom` | Flexibility | 43 |

   All five already set `usesIsotropySetup: true`. **Use that flag as the only switch.** Never branch on a hard-coded list of ids anywhere except in the new per-activity content maps described below.
3. **Keep the existing poster and briefing screens exactly as they are.** This is `PosterBriefingLayer` (`src/components/games/isotropy-setup/poster-briefing-layer.tsx`), the "landing page" of each activity. Do not change its layout, copy or images. Everything **after** its final "Continue" button is what this prompt replaces.
4. **Do not change scoring or game mechanics.** Never edit `src/games/<id>/scoring.ts`, `src/lib/scoring/*`, band tables, rep, hold or cue logic, thresholds or calibration rules. Phase 4 allows only the narrow engine edits it lists (a pausable clock and extra HUD numbers). Those edits must leave every score identical.
5. **Never show a made-up number.** Every number on screen comes from the engine's `rawData`, the engine's own constants, or the game config. A missing reading shows as "no reading", never as `0` or a default.
6. **Copy reference code; do not re-imagine it.** When this prompt says "port", copy the reference file, then make only the listed adaptations. Keep the original doc comments and add one line at the top: `// Ported from kriya-v3-main/<path>. Adapted: <what changed>.`
7. **TypeScript strict, no `any`, no new npm dependencies.** `postcss` is already a devDependency and is the only package the build script uses. Do not add `three`, `@react-three/*` or anything else.
8. **Do not commit, push or change git branches** unless the user asks you to in chat. Work on the current branch. The `DEMO_VISIBLE_GAMES` filter in `src/app/page.tsx` stays.
9. **Before you edit any file, read it in full.** If something in this prompt contradicts the code you find, stop and report it. Do not guess.

---

## 1. Read before you write

### 1a. WORKSPACE (current state)

- `package.json`, `tsconfig.json`, `tailwind.config.ts`
- `src/app/layout.tsx`: fonts are `next/font/google`, exposed as `--font-inter` and `--font-space-grotesk`.
- `src/app/page.tsx`: the current "Movement Play" catalogue at `/`.
- `src/app/globals.css`: note that `:root` already defines `--bg`, `--ink`, `--stroke` and others with **different values** from the reference. This is why every new style below is scoped under `.iso`.
- `src/components/move/game-catalog.tsx`, `src/components/move/pose-figure.tsx`
- `src/app/app/games/[gameId]/page.tsx`
- `src/components/games/game-shell.tsx`: the layer orchestrator. Note the three `usesIsotropySetup` branches (`basic_info` → `PosterBriefingLayer`, `instructions` → `LevelConfirmAboutYouLayer`, `camera_consent` → `CameraConsentGate`).
- `src/lib/game/use-game-store.ts`: the layers, and `startGame` sending isotropy games straight to `basic_info`.
- `src/components/games/isotropy-setup/*` (all ten files)
- `src/config/games/types.ts` (`IsotropySetupContent`), `src/config/games/palette.ts`, `src/config/games/index.ts`
- For each of the five: `src/config/games/<id>.config.ts`, `src/components/games/<id>/game-layer.tsx`, `report-view.tsx`, `report-adapter.ts`, and `src/games/<id>/{activity,calibration,audio,types,scoring,ui}.ts`
- `src/components/games/registry.ts`, `src/components/games/calibration-overlay.tsx`, `src/lib/scoring/ten-worlds-spine.ts`, `src/components/reports/v6/GameReportV6.tsx`

**Known facts you should confirm while reading:**

- Each `GameLayer` runs its own `init → loading → calib → playing → done` and calls `getUserMedia` inside `init()`. There is no separate shell calibration.
- Each engine's round timer is `performance.now() - startTime` against `GAME.DURATION_MS = 30000`.
- `HUDState` differs per game. Nagada has `timerText, embersText, streakText, stormActive`. Living Root has `timerText, stepsText, streakText, pearlsText`. Mallakhamb has `…holdsText, knotsText, exhibitionActive`. Kabaddi has `…tucksText, raidPointsText, finalRaidActive`. Bhangra has `…kicksText, beatsText, baisakhiBeatActive`.
- Scores are computed on the client: `compute<Name>Score(rawData, age)` returns `{ displayScore (0–100), musculage, … }`.
- **None of the five has `public/games/<id>/step-*.png`**, even though their configs reference them. Do not rely on those images anywhere new.

### 1b. REFERENCE (target design and flow)

**Games page ("The twelve", the first screenshot):**
`src/app/app/games/page.tsx`, `src/components/isotropy/screens/all-games.tsx`, `src/lib/isotropy/all-games-model.ts`, `src/config/isotropy/twelve.ts`, `src/config/isotropy/params.ts`, `src/components/isotropy/motion-glyph.tsx`, `src/lib/isotropy/param-model.ts` (`humanSecs`), `src/components/isotropy/brand-lockup.tsx`, `src/components/layout/TopBar.tsx`, `src/components/layout/app-layout-client.tsx`, `src/components/isotropy/prototype-nav.tsx`, `src/styles/isotropy/isotropy.css` (search `.ag`, `.pcap`, `.gcard`).

**Pre-game and post-game flow (the flow to reproduce):**

- `src/lib/game/use-game-store.ts`: `intro`, `paused`, `resumeLayer`, `pause()`, `resume()`, `enterFromIntro`, `layerWithProfileGuard`
- `src/components/games/game-shell.tsx` (143 KB). Read these regions:
  - `if (currentLayer === 'intro')`
  - the `painGateBlocks` block
  - `if (currentLayer === 'age_gender' && isTwelveIntake)`
  - `if (currentLayer === 'instructions' && isTwelveIntake)`
  - `if (currentLayer === 'calibration')`, including the camera permission gate and `AdvanceToPlaying`
  - `if (currentLayer === 'playing' || currentLayer === 'paused')`, including `PauseControls` and the instructions detour
  - `if (currentLayer === 'complete')`, including `ActivityScoreCard` and `ScoreCardStatus`
  - the handlers `handleIntroEnter`, `handleTwelveIntake`, `handleAutoIntakeStop`, `handleInstructionsComplete`, `handlePause`, `handleResume`, `handleExit`, `handleViewReport`, `handleAutoFlowNext`, and the Escape-key and absence effects
- `src/components/games/intro-layer.tsx`
- `src/components/games/shared/`: `activity-preview.tsx`, `count-ring.tsx`, `intake-card.tsx`, `instruction-cards.tsx`, `activity-hud.tsx`, `pause-button.tsx`, `pause-menu.tsx`, `pause-controls.tsx`, `frame-check-overlay.tsx`, `activity-score-card.tsx`
- `src/components/games/camera-permission-screens.tsx`, `src/components/games/camera-denied-screen.tsx`
- `src/config/isotropy/intro-media.ts`, `preview-copy.ts`, `preview-level.ts`, `instruction-deck.ts`, `instruction-nav.ts`
- `src/lib/game/`: `pause-contract.ts`, `absence-pause.ts`, `instructions-detour.ts`, `pain-gate.ts`, `use-camera-permission.ts`, `hud-regions.ts`, `save-errors.ts`, `game-message.ts`
- `src/lib/isotropy/`: `score-card-copy.ts`, `score-card-countdown.ts`, `score-card-takeaway.ts` (types only), `auto-flow.ts` (`AUTO_FLOW_ADVANCE_SECONDS = 10`), `musculage-delta-rule.ts`
- `src/stores/demographics-store.ts`
- One ported layer as the pattern for pause and HUD: `src/components/games/fish-tap-l1/game-layer.tsx` together with `src/games/fish-tap-l1/activity.ts`. Search for `PausableClock`, `registerPausableActivity` and `ActivityHud`.
- The reference `src/components/games/calibration-overlay.tsx`. Diff it against the workspace copy.

---

## 2. What changes: the flow, before and after

**TODAY (workspace, the five activities):**

```
/  (Movement Play grid)
 └─ /app/games/<id>
     basic_info   PosterBriefingLayer   (poster → briefing → Continue)
     instructions LevelConfirmAboutYouLayer   (level card → pain/age/gender)
     camera_consent CameraConsentGate
     playing      <id>/GameLayer   (own calibration → round → done)
     complete     <id>/ReportView  (GameReportV6)
```

**TARGET (matches the reference flow for the twelve):**

```
/  (THE GAMES PAGE, restyled as the reference's "The twelve"; Phase 1)
 └─ /app/games/<id>
     basic_info    PosterBriefingLayer (UNCHANGED) ── Continue ──┐
     intro         IntroLayer: film loop + "Enter the game" CTA,  ◄┘
                   with a 10 s CountRing that auto-presses it, cancelled by any touch or key
     age_gender    IntakeCard (glass) over ActivityPreview (the film):
                   age + gender (once per device) + pain yes/no (once per day);
                   "Yes" = stop screen → back to "/"
     instructions  InstructionCards deck over ActivityPreview (dim 0.42)
     calibration   camera permission gate: CameraAskingScreen while the browser
                   asks, CameraBlockedScreen if refused, then AdvanceToPlaying
     playing       <id>/GameLayer (own in-layer calibration, as today)
                   + restyled calibration overlay + ActivityHud
                   + PauseControls (Resume · Read the instructions again · Exit)
                   + instructions detour → frame check → resume the SAME round
                   + auto-pause after 5 s with nobody in frame
     paused        same branch as playing (layer stays mounted; menu drawn on top)
     complete      ActivityScoreCard: score /100 ring, what you did, one tip,
                   Muscle Age, [View detailed report] [Next: <activity>, 10 s countdown] [Stop]
     report        <id>/ReportView (GameReportV6, UNCHANGED)
```

`LevelConfirmAboutYouLayer` and `CameraConsentGate` stop being used by these five. **Do not delete them.** Leave the files where they are, unreferenced by the shell, and say so in your report.

**Placeholder films.** No films exist yet for the five. Wire the intro film through one map (Phase 2, step 2.4) that points at a placeholder, so real films can be dropped in later by editing one line each.

---

## 3. Phase 1: The Games page (`/`), restyled as the reference's "The twelve"

**Goal:** `/` looks and behaves like the reference `/app/games` screen (first screenshot), filled with the five activities.

### 1.1 Scoped design-system CSS (generated, not hand-copied)

The reference styles come from a 350 KB `isotropy.css` whose rules are overridden many times further down the file. Copying rules by hand will miss those overrides. Generate the subset with a script instead.

1. Create `WORKSPACE/scripts/extract-isotropy-flow-css.mjs` with the exact contents in **Appendix A**.
2. Run it from the workspace root:
   ```
   node scripts/extract-isotropy-flow-css.mjs "C:\Users\BILAL BUDDI\Downloads\kriya_updated\kriya-v3-main\src\styles\isotropy\isotropy.css" src/styles/isotropy-flow.css
   ```
   Expected output is about 55 KB and roughly 390 top-level nodes. The script reads the reference and writes only to the workspace.
3. Create `src/styles/isotropy-flow-base.css` by hand:
   ```css
   /* The .iso root: every ported Isotropy screen renders inside it. */
   .iso { background: var(--bg); color: var(--ink); min-height: 100svh;
          font-family: var(--font-body), Inter, -apple-system, 'Segoe UI', sans-serif;
          -webkit-font-smoothing: antialiased; }
   .iso, .iso *, .iso *::before, .iso *::after { box-sizing: border-box; }
   .iso button { font: inherit; }
   .iso a { color: inherit; text-decoration: none; }
   ```
4. Import both files **after** `./globals.css` in `src/app/layout.tsx`:
   ```ts
   import '@/styles/isotropy-flow.css';
   import '@/styles/isotropy-flow-base.css';
   ```
5. In `tailwind.config.ts`, add only `colors.iso = { bg: '#0D0F12', accent: '#9CC2E6' }`. The ported pause menu and frame check use `bg-iso-bg` and `text-iso-accent`, and these values come from the reference `tailwind.config.ts`. Change nothing else in that file.

**Check:** every selector in `isotropy-flow.css` starts with `.iso `, except the single `.iso { …variables… }` block and the `@keyframes` blocks. Confirm with a quick grep.

### 1.2 Port the pieces the page needs

| Reference file | Workspace destination | Adaptations |
|---|---|---|
| `src/components/isotropy/motion-glyph.tsx` | `src/components/isotropy/motion-glyph.tsx` | None. It imports only React. |
| `src/components/isotropy/brand-lockup.tsx` | **Do not port.** Reuse the workspace `src/components/games/isotropy-setup/brand-lockup.tsx`. | It already renders `/brand/isotropy-mark.png`, which exists in `WORKSPACE/public/brand/`. |
| `humanSecs` from `src/lib/isotropy/param-model.ts` | `src/lib/isotropy/human-secs.ts` | Copy **only** `humanSecs` and its doc comment. |

### 1.3 The model: `src/lib/isotropy/five-games-model.ts` (new; same shape as the reference `all-games-model.ts`)

```ts
export type Param = 'Balance' | 'Reflex' | 'Flexibility' | 'Mobility' | 'Posture' | 'Strength';
export const PARAMS_ALL: readonly Param[] = ['Balance','Reflex','Flexibility','Mobility','Posture','Strength'];
export const CATEGORY_TO_PARAM: Record<'balance'|'reflex'|'rom'|'mobility', Param> =
  { balance: 'Balance', reflex: 'Reflex', rom: 'Flexibility', mobility: 'Mobility' };
/** Values copied from the reference isotropy.css :root (--balance/--reflex/--flex/--mobility/--posture/--strength). */
export const PARAM_COLOUR: Record<Param, string> = {
  Balance: '#7CC4E8', Reflex: '#B49CFF', Flexibility: '#F5C542',
  Mobility: '#4FE0B0', Posture: '#93A7C4', Strength: '#FF8A6B' };
```

`buildFiveGamesModel(games: GameConfig[])` returns `{ games: GameCardModel[]; filters: GameFilter[] }`:

- **Card list:** only configs with `usesIsotropySetup === true` and `durationSeconds > 0`, sorted by `sortOrder`. If a config's `category` has no entry in `CATEGORY_TO_PARAM` (for example `posture`), drop the card rather than guess.
- **`GameCardModel` fields:**
  - `id`, `name` (= `config.name`), `param`, `colour`, `secs` (= `durationSeconds`)
  - `href` = `/app/games/${id}`
  - `levelLabel` = `LEVEL_META[config.difficulty].label` from `src/components/move/pose-figure.tsx`, in sentence case (e.g. "Intermediate"). The five have **no levels**, so never print "Level N".
  - `reads` = `config.isotropySetup.briefing.doTiles`, converted to sentence case (e.g. `["Forearms down", "Hands up"]`)
- **Filters:** one per `PARAMS_ALL` entry, with `count` = the number of cards for that parameter. **Zero is shown as "soon" and disabled; never hidden.** With today's five this gives Balance 2, Reflex 1, Flexibility 2, and Mobility, Posture and Strength as "soon".

### 1.4 The screen: `src/components/isotropy/screens/five-games.tsx` (new)

Port `all-games.tsx` **line for line**, with these changes only:

- Wrap the whole return in `<div className="iso">`. Above `.ag`, add a top bar: a `header` with `display:flex; align-items:center; justify-content:space-between; padding: calc(14px + env(safe-area-inset-top)) var(--gutter,20px) 14px; border-bottom: 1px solid var(--stroke)` containing `<BrandLockup size="md" />`. **Leave out** "Sign in" and the bottom tab bar, because the workspace has no auth and no other tabs. Mention this in your report.
- **Heading:** the number of cards spelled as a word, e.g. `The five`. Write a small `numberWord(n)` helper covering 1–12, falling back to digits.
- **Sub-line:** built from the data. If every card has the same `secs`: `` `${Word} Indian worlds, one run each. Every one is ${humanSecs(secs)}, and needs only your camera.` `` Otherwise: `` `…Every one is ${humanSecs(min)} to ${humanSecs(max)}…` ``. `Word` is the capitalised `numberWord`.
- **Filter capsules:** the same markup and classes as the reference (`pcap ag-cap`, `pcap-soon`, `on`, `<em>` count or "soon"), fed by `filters`.
- **Cards:** the same markup and classes (`gcard ag-card`, `gcard-tile` with `<MotionGlyph kind={glyphFor(g.param)} colour={g.colour} />`, `ag-body`, `gcard-name`, `gcard-lv`, `gcard-param`, `gcard-foot`, `gcard-secs`, `gcard-play`, and `--gc` / `--i` custom properties). `gcard-lv` shows `levelLabel`. `gcard-param` shows `reads.join(' · ')`. Use `next/link` with `href`.
- **Footer:** keep the "Showing X of Y · Show all" note. **Remove** the "What each of the six means" link, because that route does not exist here.
- Keep `key={active ?? 'all'}` on the column so the entry animation replays on every filter change.

### 1.5 Wire it in

- `src/app/page.tsx`: keep the `DEMO_VISIBLE_GAMES` block and its comment exactly as they are. Replace the returned JSX with `<FiveGamesScreen model={buildFiveGamesModel(DEMO_GAME_CONFIGS)} />`. The model is built in this server component, like the reference page, so the client screen only filters plain objects. Update the header comment to describe the new screen.
- Set the page `metadata.title` to `All activities · Isotropy`.
- Leave `src/components/move/game-catalog.tsx` and `pose-figure.tsx` in place. `pose-figure.tsx` is still imported for `LEVEL_META`.

**Acceptance for Phase 1**

- At 375×812 and at 1440×900, `/` matches the reference screenshot: large "The five" heading, a grey sub-line, frosted capsules with counts ("All 5", "Balance 2", "Reflex 1", "Flexibility 2", "Mobility soon", "Posture soon", "Strength soon"), and a single column of wide cards with a glyph tile, name, pill, reads line, duration top-right and a round play button.
- Tapping a capsule filters with a staggered entrance. "soon" capsules are disabled.
- Each card opens `/app/games/<id>` and lands on the unchanged poster.
- No other page changed visually. Open one non-isotropy game (e.g. `/app/games/cat-stance`) and confirm it looks the same as before.

---

## 4. Phase 2: Port the shared flow kit (no wiring yet)

Copy each file, apply only the listed adaptations, and make sure it compiles. **Every ported component must render inside an `.iso` ancestor.** The shell adds that wrapper in Phase 3.

### 2.1 Pure logic (copy as-is unless noted)

| Reference | Workspace | Adaptations |
|---|---|---|
| `lib/isotropy/auto-flow.ts` | `src/lib/isotropy/auto-flow.ts` | **Copy only** `AUTO_FLOW_ADVANCE_SECONDS = 10` and its comment. Nothing else in that file applies here. |
| `lib/isotropy/score-card-countdown.ts` | same path | None |
| `lib/isotropy/score-card-copy.ts` | same path | Replace `import type { AssessmentFloor } from '@/types/raw-data'` with a local `export interface AssessmentFloor { minActiveSeconds?: number; minEvents?: number }`. Before you write it, check the fields the reference `types/raw-data.ts` actually declares, and copy exactly those. Change `levelChip` to accept `1 \| 2 \| 3 \| null` and return `''` for `null`. |
| `ScoreCardTakeaway`, `TakeawayStat`, `PARAMETER_MEANING`, `SCORE_SCALE_HINT`, `MUSCLE_AGE_LABEL` from `lib/isotropy/score-card-takeaway.ts` | `src/lib/isotropy/score-card-takeaway.ts` | **Types and those constants only.** Do not copy the Fish Tap, Great Warrior or Humanstand functions or their imports. |
| `lib/game/save-errors.ts` | same path | Copy `GENERIC_SAVE_FAILURE` and anything the score card imports from it. |
| `lib/game/pause-contract.ts` | same path | Replace `import { cancelSpeech } from '@/lib/game/audio-feedback'` with a local `function cancelSpeech(): void { if (typeof window !== 'undefined') window.speechSynthesis?.cancel(); }`. |
| `lib/game/absence-pause.ts` | same path | None |
| `lib/game/instructions-detour.ts` | same path | None |
| `lib/game/hud-regions.ts` | same path | None |
| `lib/game/game-message.ts` | same path | None (only if `frame-check-overlay` needs it; see 2.3) |
| `lib/game/pain-gate.ts` | same path | None. localStorage-backed and SSR-safe as written. |
| `lib/game/use-camera-permission.ts` | same path | None |
| `stores/demographics-store.ts` | `src/stores/demographics-store.ts` | Keep the zustand `persist` store (localStorage). Remove anything that calls an API or reads auth, because the workspace has neither. Age and gender are then remembered per device. |

### 2.2 Instruction deck content: `src/config/isotropy/instruction-deck.ts`

Port the reference file's **contract and assembler**: `MAX_INSTRUCTION_CARDS`, `INSTRUCTION_CARD_MS`, `CardMotion`, `InstructionCard`, `capDeck`, `lengthCardFor`, `readsCardFor`, `TeachingDeck` and `buildActivityDeck`. **Replace the reference `DECKS` table** with the five decks below. In `readsCardFor`, use `CATEGORY_TO_PARAM` from `five-games-model.ts` and `getGameConfig` from `@/config/games`.

These decks were written from each activity's own config (`detailedInstructions.quickSteps`, `safetyNotice`, `isotropySetup.*`). **Rules they follow, which you must keep:** no digit except the round length, no clinical claim, at most 6 cards, and only existing `CardMotion` values.

```ts
const LENGTH_30 = { lengthHeadline: '30 seconds', lengthDetail: 'One go. It starts on its own once you are in frame.' } as const;

const NAGADA_DUEL: TeachingDeck = {
  teach: [
    { id: 'beat',  eyebrow: 'How it works',   headline: 'Answer the beat',      detail: 'Low beat: drop to your forearms. High beat: push up to your hands.', motion: 'squat' },
    { id: 'start', eyebrow: 'Where you start', headline: 'Plank, arms straight', detail: 'Whole body in frame. Feet flat or knees down, back neutral.',          motion: 'hold' },
    { id: 'decoy', eyebrow: 'Watch for this',  headline: 'Hold on a decoy',      detail: 'Moving on a decoy breaks your clean streak.',                           motion: 'hold' },
    { id: 'storm', eyebrow: 'Partway through', headline: 'The spark storm',      detail: 'A short burst of rapid beats. Stay with it.',                           motion: 'squat' },
  ],
  ...LENGTH_30,
  reads: 'How fast your body answers a beat you have just heard or seen.',
};

const LIVING_ROOT_BRIDGE: TeachingDeck = {
  teach: [
    { id: 'step',  eyebrow: 'How it works',   headline: 'Heel down, toes up', detail: 'Plant your heel on each glowing mark with your toes lifted clear.', motion: 'hold' },
    { id: 'frame', eyebrow: 'Where you stand', headline: 'Feet in frame',      detail: 'Stand back until the camera sees you down to your feet.',           motion: 'approach' },
    { id: 'wet',   eyebrow: 'Watch for this',  headline: 'Step past wet roots', detail: 'A dark, glistening mark breaks your clean streak.',                motion: 'hold' },
    { id: 'pace',  eyebrow: 'What matters',    headline: 'No rush',            detail: 'Hold each step a moment. The rain and mist never change your score.', motion: 'hold' },
  ],
  ...LENGTH_30,
  reads: 'How steadily you place and hold each step.',
};

const MALLAKHAMB_POLE: TeachingDeck = {
  teach: [
    { id: 'lift',       eyebrow: 'How it works',       headline: 'Lift to the line',       detail: 'When the glowing line appears, raise your hips to meet it and hold.', motion: 'squat' },
    { id: 'setup',      eyebrow: 'Where you start',    headline: 'Side-on, on the floor',  detail: 'Hands and feet planted. Turn the camera so it sees you from the side.', motion: 'approach' },
    { id: 'sag',        eyebrow: 'Watch for this',     headline: 'Do not sag',             detail: 'Hips that drop below the line during a hold do not score.',          motion: 'hold' },
    { id: 'exhibition', eyebrow: 'In the last stretch', headline: 'The exhibition',        detail: 'Holds get longer and count for more. Lower with control between them.', motion: 'hold' },
  ],
  ...LENGTH_30,
  reads: 'How steadily you lift your hips and keep them level.',
};

const KABADDI_RAIDERS: TeachingDeck = {
  teach: [
    { id: 'tuck',  eyebrow: 'How it works',       headline: 'Knees to the marker',   detail: 'When the marker lights up, curl your hips to bring your knees up to it.', motion: 'kick' },
    { id: 'setup', eyebrow: 'Where you start',    headline: 'On your back, side-on', detail: 'Legs relaxed. Turn the camera so it sees you from the side.',            motion: 'approach' },
    { id: 'flat',  eyebrow: 'Watch for this',     headline: 'Shoulders stay flat',   detail: 'Rocking with your upper body means the tuck does not count.',            motion: 'hold' },
    { id: 'raid',  eyebrow: 'In the last stretch', headline: 'The final raid',       detail: 'Quick tucks that count for more. Lower with control between them.',      motion: 'kick' },
  ],
  ...LENGTH_30,
  reads: 'How far and how cleanly your hips curl your knees up.',
};

const BHANGRA_KICKBACK: TeachingDeck = {
  teach: [
    { id: 'kick',    eyebrow: 'How it works',       headline: 'Kick to the marker',     detail: 'Swing the bent leg back to the glowing marker, then lower it with control.', motion: 'kick' },
    { id: 'setup',   eyebrow: 'Where you stand',    headline: 'Side-on, support close', detail: 'Hips, knees and ankles in view. Keep a wall or chair within reach.',        motion: 'approach' },
    { id: 'control', eyebrow: 'Watch for this',     headline: 'Bring it home',          detail: 'A kick counts once the leg comes back down under control.',                  motion: 'kick' },
    { id: 'beat',    eyebrow: 'In the last stretch', headline: 'The Baisakhi beat',     detail: 'Quick kicks to the dhol. Stay controlled and keep your support close.',     motion: 'kick' },
  ],
  ...LENGTH_30,
  reads: 'How far your leg travels back, and how cleanly it returns.',
};

const DECKS: Record<string, TeachingDeck> = {
  'nagada-duel': NAGADA_DUEL,
  'living-root-bridge': LIVING_ROOT_BRIDGE,
  'mallakhamb-pole': MALLAKHAMB_POLE,
  'kabaddi-raiders-haryana': KABADDI_RAIDERS,
  'bhangra-kickback': BHANGRA_KICKBACK,
};
```

Guard: at module load or in a dev-only check, assert that each deck's `lengthHeadline` digits equal `getGameConfig(id).durationSeconds` (30). If that ever differs, throw in development.

Also port `config/isotropy/instruction-nav.ts` as-is, because `instruction-cards.tsx` imports it.

### 2.3 Components

| Reference | Workspace | Adaptations |
|---|---|---|
| `components/games/shared/count-ring.tsx` | same path | None beyond the new import path of `AUTO_FLOW_ADVANCE_SECONDS`. |
| `components/games/shared/activity-preview.tsx` | same path | **Remove `ActivityWorld`** (three.js, which the workspace does not have) and its import. Keep `previewStillFor`, but make it prefer `config.isotropySetup?.poster.heroImage` first, then `basicInfo.heroImage`. The latter points at missing PNGs for these five, and a missing still must render nothing, not a broken image. Add `onError` on the `<img>` that hides it. |
| `components/games/intro-layer.tsx` | `src/components/games/isotropy-flow/intro-layer.tsx` | Use the workspace `BrandLockup` (named export). Replace `previewLevelMarker` / `nameWithoutRung` with `marker = { param: CATEGORY_TO_PARAM[config.category], label: 'One run' }` and `heading = gameName`. Replace `previewSubtitleFor` with the map in 2.4. **Countdown:** add a prop `autoAdvance` (default `true` for these five) in place of `autoFlow`. The clock starts at `AUTO_FLOW_ADVANCE_SECONDS`, the CTA fires itself at 0, and **any** pointer, key or focus on the screen stops it for good (keep the reference handlers exactly). Keep the CTA label "Enter the game". |
| `components/games/shared/intake-card.tsx` | `src/components/games/isotropy-flow/intake-card.tsx` | Drop the lifestyle block and its import (`LIFESTYLE_CHOICES`). Always pass `asksLifestyle={false}` and return `lifestyles: null`. `Gender` comes from the ported demographics store. Keep everything else, including the no-default pain switch, the stop screen with undo, and the age dial with `INTAKE_AGE_MIN/MAX/START`. |
| `components/games/shared/instruction-cards.tsx` | `src/components/games/isotropy-flow/instruction-cards.tsx` | Use the workspace `BrandLockup`. Otherwise unchanged, including swipe, hold, auto-advance, skip, `reducedMotion`, and every `frc-*` figure. |
| `components/games/camera-permission-screens.tsx` | `src/components/games/isotropy-flow/camera-permission-screens.tsx` | None. It imports only React. |
| `components/games/camera-denied-screen.tsx` | `src/components/games/isotropy-flow/camera-denied-screen.tsx` | Check its imports and port what it needs. It is used for the in-layer camera failure in Phase 4. |
| `components/games/shared/activity-hud.tsx` | `src/components/games/isotropy-flow/activity-hud.tsx` | None |
| `components/games/shared/pause-button.tsx`, `pause-menu.tsx`, `pause-controls.tsx` | `src/components/games/isotropy-flow/` | None beyond import paths |
| `components/games/shared/frame-check-overlay.tsx` | `src/components/games/isotropy-flow/frame-check-overlay.tsx` | It imports `Glyph` and `GameMessageSlot`. Port `components/isotropy/glyph.tsx` as-is. **Do not port `GameMessageSlot`**, because it pulls in the reference speech bus. Render the `trackingLostMessage()` text in a plain `<p>` with the same position and classes instead. |
| `components/games/shared/activity-score-card.tsx` (including `ScoreCardStatus`) | `src/components/games/isotropy-flow/activity-score-card.tsx` | Make `level` optional (`level?: 1 \| 2 \| 3 \| null`). When it is null, hide the level chip. Leave `duel` unused (always `null`). The `onViewReport` wording comes from `reportCtaLabel(signedIn=false)`. Keep the no-reading state, the retake button, the countdown ring on "Next", and `stopAffordanceLabel`. |
| Reference `components/games/calibration-overlay.tsx` | **edit** workspace `src/components/games/calibration-overlay.tsx` | Diff the two files. Bring over the reference's visual changes **only**. The props interface must stay compatible, because 40+ other workspace games use it. If the reference changed the props, add the new ones as optional. |

### 2.4 Per-activity content map: `src/config/isotropy/five-activities.ts` (new)

```ts
export interface IntroMedia { video?: string; poster: string; posterAlt: string }

/** PLACEHOLDER films: replace `video` with the real film per activity when it arrives. */
export const PLACEHOLDER_INTRO_VIDEO = '/media/placeholders/intro-placeholder.mp4';

export const FIVE_INTRO_MEDIA: Record<string, IntroMedia> = {
  'nagada-duel':             { video: PLACEHOLDER_INTRO_VIDEO, poster: '/games/nagada-duel/nagada-duel-hero.webp',                         posterAlt: 'A desert fort at night, lamps lit, two drums facing each other across the sand.' },
  'living-root-bridge':      { video: PLACEHOLDER_INTRO_VIDEO, poster: '/games/living-root-bridge/living-root-bridge-hero.webp',           posterAlt: 'A bridge of living tree roots over a misty forest stream.' },
  'mallakhamb-pole':         { video: PLACEHOLDER_INTRO_VIDEO, poster: '/games/mallakhamb-pole/mallakhamb-pole-hero.webp',                 posterAlt: 'A wooden mallakhamb pole in a training ground.' },
  'kabaddi-raiders-haryana': { video: PLACEHOLDER_INTRO_VIDEO, poster: '/games/kabaddi-raiders-haryana/kabaddi-raiders-haryana-hero.webp', posterAlt: 'A village kabaddi court at dusk.' },
  'bhangra-kickback':        { video: PLACEHOLDER_INTRO_VIDEO, poster: '/games/bhangra-kickback/bhangra-kickback-hero.webp',               posterAlt: 'A Baisakhi celebration with dhol players in a wheat field.' },
};

/** The one line under the intro title. Written from each activity's config copy. */
export const FIVE_PREVIEW_SUBTITLE: Record<string, string> = {
  'nagada-duel':             'The champion calls the beat. You answer with your body.',
  'living-root-bridge':      'Cross the root bridge one steady heel-step at a time.',
  'mallakhamb-pole':         'Lift to the line and hold it, the way the pole is trained.',
  'kabaddi-raiders-haryana': 'A raid drill on your back: knees up to the marker, then down with control.',
  'bhangra-kickback':        'Kick back to the dhol, and bring every kick home with control.',
};
```

- Before you write the `posterAlt` lines, open each `*-hero.webp` and adjust the description to what the picture actually shows.
- **Placeholder asset:** copy the reference `public/media/intro.mp4` to `WORKSPACE/public/media/placeholders/intro-placeholder.mp4`. Copying is a read of the reference. Leave a short `public/media/placeholders/README.txt` saying these are stand-ins for the five activity films.
- If the video is missing or fails, `ActivityPreview` already falls back to the poster, so nothing may break when the file is absent.

**Acceptance for Phase 2:** `npx tsc --noEmit` passes. Nothing is wired yet, so the app behaves exactly as it did after Phase 1.

---

## 5. Phase 3: Rewire the shell and store for the five

### 3.1 `src/lib/game/use-game-store.ts`

- Add layers `'intro'` and `'paused'`, plus `resumeLayer: GameLayer | null`, `pause()` and `resume()`. Copy their bodies and guards from the reference store (idempotent pause and resume; `goToLayer` clears `resumeLayer`; `reset` clears it).
- Add the reference `layerWithProfileGuard`. Entering `playing` with a null `playerProfile` routes to `age_gender`. Apply it in `goToLayer` and `nextLayer` **only when `gameConfig?.usesIsotropySetup`**, so other games keep today's behaviour.
- `startGame` for `usesIsotropySetup` stays on `'basic_info'`, because the poster comes first. Keep the `existingProfile` argument.
- **Do not add** `'intro'` or `'paused'` to `LAYER_ORDER`. The reference treats `paused` as a sideways layer. `intro` is reached by `goToLayer` from the poster's Continue.
- Remove `'camera_consent'` from the union **only if** nothing else references it after 3.2. Otherwise leave it, and add a comment that it is no longer entered.

### 3.2 `src/components/games/game-shell.tsx`

Do not change the non-isotropy branches, and do not change their order. Every new branch below is guarded by `config.usesIsotropySetup` and placed **before** the generic branches, as the current isotropy branches are. Wrap every new branch's output in `<div className="iso relative" style={{ minHeight: '100svh' }}>`. Compute `const media = FIVE_INTRO_MEDIA[config.id]` once.

1. **`basic_info`**: `PosterBriefingLayer` as today, but `onContinue={() => goToLayer('intro')}`.
2. **`intro`**: `<IntroLayer gameId gameName onEnter={handleIntroEnter} autoAdvance />`. `handleIntroEnter` reads the demographics store (`age`, `gender`) and the pain gate (`getPainGateRecord()`):
   - If age and gender are known **and** there is a fresh pain answer of `'none'`: `setPlayerProfile(known)` and `goToLayer('instructions')`.
   - Otherwise: `setPlayerProfile(known ?? null)` if known, then `goToLayer('age_gender')`.
   - Set the profile and the destination together, before navigating. This is the reference's ADR-193 lesson.
3. **`age_gender`**: `<ActivityPreview gameId video={media?.video} poster={media?.poster} />` plus `<IntakeCard knownAge knownGender asksLifestyle={false} asksPain={painUnset} onSubmit={handleIntake} onStop={handleIntakeStop} onClose={handleExit} />`.
   - `handleIntake` works like the reference `handleTwelveIntake`: if the pain question was asked, call `setPainGateRecord('none', [])`; then save age and gender to the demographics store, call `setPlayerProfile`, and `goToLayer('instructions')`.
   - `handleIntakeStop` writes **no** pain record and calls `router.push('/')`.
   - If the profile is known but the pain answer is stale, the card renders in pain-only mode, as in the reference's `painGateBlocks` branch.
4. **`instructions`**: `<ActivityPreview … dim={0.42} />`, an exit button (port the reference `ExitButton`, which is a small component inside `game-shell.tsx`), and `<InstructionCards cards={buildActivityDeck(config.id)!} onDone={() => goToLayer('calibration')} />`. If `buildActivityDeck` returns null, fall back to going straight to `calibration` and log a dev warning.
5. **`calibration`**: reference permission gate.
   - `denied` → `<CameraBlockedScreen onAllow={requestCamera} onExit={handleExit} />`
   - anything other than `granted` → `<CameraAskingScreen revealAfterMs={250} />`
   - `granted` → port the reference `AdvanceToPlaying`, which calls `goToLayer('playing')` on mount.
   - Call `useCameraPermission()` at the **top level of the component**, never inside a branch, and keep the hook order stable on every render. The reference hit React error #310 from exactly this.
6. **`playing` or `paused`**: one branch, so the layer stays mounted while paused. Render:
   - `<GameLayer age gender onComplete={setGameResult} />`, as today.
   - `ExitButton`.
   - `PauseControls`, shown when `canPause || currentLayer === 'paused'` and no detour is open. `canPause` uses `useSyncExternalStore(subscribeToPausableActivity, …)`, copied from the reference.
   - The instructions detour, copied from the reference: `detour.stage === 'reading'` shows `ActivityPreview dim 0.42` with `InstructionCards` and a "Back to the pause menu" exit. Finishing goes to `FrameCheckOverlay`, and a steady frame resumes the **same** round.
   - Port `handlePause`, `handleResume`, `handlePauseInstructions`, `handleDetourReadDone`, `handleDetourCancel`, the detour interval effect, the **Escape** toggle effect and the **absence auto-pause** effect (5 s with nobody framed, via `stepAbsence`) from the reference, adapted to the workspace store.
7. **`complete`**: build the score-card inputs **outside JSX**, in a new `src/lib/isotropy/five-score-card.ts` with a pure function `scoreCardInputsFor(config, rawData, age)`:
   - Score with the game's own `compute<Name>Score(rawData, age)`, using a map keyed by id → scorer.
   - `score = Math.round(displayScore)`, `muscleAge = Math.round(musculage)`.
   - **No-reading rule:** if `rawData.baseScore + rawData.bonusScore === 0`, then `score = null` and `muscleAge = null`, and `shortfall = { activeSeconds: null, events: 0, eventNoun }`. `eventNoun` is `beats`, `steps`, `holds`, `tucks` or `kicks`.
   - `parameter = CATEGORY_TO_PARAM[config.category]`
   - `muscleAgeDelta = null`, `muscleAgeDeltaBasis = 'first_reading'`. There is no history store, so never invent a delta.
   - `takeaway`: see §6.4.

   Render `<ActivityScoreCard parameter score muscleAge muscleAgeDelta={null} muscleAgeDeltaBasis="first_reading" level={null} nextLabel autoAdvanceSeconds onViewReport={() => goToLayer('report')} onNext={handleNext} onStop={handleExit} onRetake={handleReplay} shortfall takeaway signedIn={false} />`.
   - **Next:** the next isotropy activity by `sortOrder` among `VISIBLE_GAME_CONFIGS.filter(g => g.usesIsotropySetup)`. The order is Nagada → Living Root → Mallakhamb → Kabaddi → Bhangra.
   - `nextLabel` is that activity's name, and `autoAdvanceSeconds = AUTO_FLOW_ADVANCE_SECONDS`.
   - `handleNext` calls `reset()` then `router.push('/app/games/<nextId>')`.
   - After Bhangra there is no next: pass `nextLabel={null}` and `autoAdvanceSeconds={null}`, and the card shows only Report, Retake and Stop.
   - The next activity opens on its **poster**, because every activity starts at `basic_info`. The intro film then counts down, and the intake card is skipped because age, gender and today's pain answer are already known. This is the reference's hands-free behaviour.
8. **`report`**: `<ReportView rawData profile onPlayAgain />` as today. `onPlayAgain` calls `reset()` then `startGame(config, profile)`.
9. **`handleExit`**: works like the reference. It calls `reset()` then `router.push('/')`.
10. **Page chrome:** confirm `src/app/app/games/[gameId]/page.tsx` still renders `GameShell` full-screen, with no catalogue header on the game route.

**Acceptance for Phase 3:** run the walk in §8 for one activity (Nagada) end to end. Pause will not appear yet, because engines register in Phase 4. That is expected; everything else must work.

---

## 6. Phase 4: Per-activity layer and engine work (repeat for each of the five)

Do one activity fully, run `tsc`, walk it, then do the next. Order: Nagada → Living Root → Mallakhamb → Kabaddi → Bhangra.

### 4.1 Pausable engine (`src/games/<id>/activity.ts`): the only engine edit allowed

Follow the reference pattern in `src/games/fish-tap-l1/activity.ts`:

- `const clock = new PausableClock();` and `const framingProbe = new FramingProbe();` from the ported `pause-contract.ts`.
- Replace **every** `performance.now()` in the engine with `clock.nowMs()`. That includes the round timer, spawn and cue timers, fault timestamps and animation phases. Call `clock.start()` where `startTime` is set.
- At the top of the frame handler, add `framingProbe.sample(landmarks !== null, performance.now())` using real time, as the reference does. Then add `if (clock.isPaused()) return;`. Nothing below that line may run while paused.
- The returned engine gains `pause()`, `resume()`, `isPaused()` and `framing()`, delegating to the clock and probe. `pause()` also cancels speech (`cancelAllSpeech()` from the game's own `audio.ts`).
- Call `registerPausableActivity(engine)` in `startGame`. Call `unregisterPausableActivity(engine)` in `stop()` and in the end-of-round path.
- **The final `rawData` must be identical** to today's for the same frames. Add `pauseCount` and `pausedTotalMs` to `rawData` **only if** `RawGameData` can take extra optional fields without touching scoring. Otherwise skip them.
- Leave `calibration.ts` alone. Pause is offered only while `playing`.

### 4.2 HUD (`src/components/games/<id>/game-layer.tsx`)

- Extend the game's `HUDState` in `types.ts` with **numeric** fields beside the existing text fields (additive; keep the old ones): `remainingMs`, the main count, its total, `streak`, the streak target, the collectible count and its max, and the special-round flag. The engine fills them from its own `GAME` constants. **Never type a total in the layer.**
- Replace the inline Tailwind HUD (timer, streak, jar, banner) with `ActivityHud`:

  | Activity | `tally` | `phase` (dots) | `chips` (tone `gain`) | Special-round banner text (existing) |
  |---|---|---|---|---|
  | Nagada Duel | `{ value: answered cues, total: engine total, label: 'beats' }` | `{ label: 'Streak', count: STREAK_TARGET, lit: streak }` | `{ id: 'ember', count: embers, label: 'Ember' }` | "Chingari Toofan" while `stormActive` |
  | Living Root Bridge | clean steps / engine total, `'steps'` | Streak | `{ id: 'pearl', label: 'Pearl' }` | none |
  | Mallakhamb Pole | clean holds / engine total, `'holds'` | Streak | `{ id: 'knot', label: 'Knot' }` | the exhibition label while `exhibitionActive` |
  | Kabaddi Raiders | clean tucks / engine total, `'tucks'` | Streak | `{ id: 'raid', label: 'Raid point' }` | "Final Raid" while `finalRaidActive` |
  | Bhangra Kickback | clean kicks / engine total, `'kicks'` | Streak | `{ id: 'beat', label: 'Dhol beat' }` | "Baisakhi Beat" while `baisakhiBeatActive` |

  Pass `remainMs={hud.remainingMs}`, `durationMs={GAME.DURATION_MS}` (export it from the engine if needed), `score={null}`, `paused={false}`, and the three `hud-regions` CSS values exactly as the reference layer does. Keep the special-round banner, restyled with iso tokens (`color: var(--gold)`, the `.wh-chip` look), centred under the clock.
- Replace the red "Get back in frame!" pill with the ported frame-check message style (plain `<p>` in the message region).
- Replace the camera-error block with `CameraDeniedScreen` (or the reference's `cps-*` failure block), keeping the same retry behaviour.
- Wrap the layer root in `.iso` if the shell wrapper does not already cover it.
- **Do not change** the video and canvas mirroring (`scaleX(-1)` on both), the detection loop, `init()` or `finishGame()`.

### 4.3 Calibration overlay

Nothing per game beyond Phase 2's restyle of the shared `CalibrationOverlay`. Confirm each game still shows it and that its voice prompts still play.

### 4.4 Score-card takeaway (in `five-score-card.ts`)

`kind: 'reading'`. Every value comes straight from `rawData`. Use `tone: 'watch'` when the "fix" condition holds; otherwise `'good'`.

| Activity | `headline` | `stat` (value · label · note) | `tip` |
|---|---|---|---|
| Nagada Duel | `` `${liveCuesAnswered + stormCuesAnswered} beats answered` `` | `decoysCorrectlyIgnored` · "Decoys held" · `decoysIncorrectlyActedOn > 0 ? 'Some moved early' : 'All held'` | `decoysIncorrectlyActedOn > 0 ? 'Wait for the beat before you move.' : 'Move the moment the beat lands.'` |
| Living Root Bridge | `` `${cleanStepsCompleted} clean steps` `` | `longestCleanStreak` · "Best streak" · `wetRootMarksSteppedOn > 0 ? 'Wet roots cost you' : 'Clean crossing'` | `flatFootedStumbles > 0 ? 'Lift the toes before the heel lands.' : 'Hold each step a beat longer.'` |
| Mallakhamb Pole | `` `${cleanHoldsCompleted} clean holds` `` | `exhibitionHoldsCompleted` · "Exhibition" · `sagFaults > 0 ? 'Hips sagged' : 'Level holds'` | `sagFaults > 0 ? 'Keep your hips on the line until it fades.' : 'Lower slowly between holds.'` |
| Kabaddi Raiders | `` `${cleanTucksCompleted} clean tucks` `` | `finalRaidTucksCompleted` · "Final raid" · `tucksIncompleteOrMomentumAssisted > 0 ? 'Some rocked' : 'Clean tucks'` | `tucksIncompleteOrMomentumAssisted > 0 ? 'Keep your shoulders flat as you curl.' : 'Bring the knees down slowly.'` |
| Bhangra Kickback | `` `${cleanKicksCompleted} clean kicks` `` | `baisakhiBeatKicksCompleted` · "Baisakhi" · `kicksIncomplete > 0 ? 'Some unfinished' : 'Controlled'` | `kicksIncomplete > 0 ? 'Bring each kick fully back down.' : 'Reach a little further back.'` |

If a run is a no-reading (§5, step 7), set `takeaway = null`.

---

## 7. Styling notes

- All new screens sit inside `.iso` and use only the classes the extraction script copied (`ag*`, `gcard*`, `pcap*`, `lnk`, `mg*`, `ibtn`, `pad`, `frc-*`, `fri-*`, `cps-*`, `wh-*`, `asc-*`), the reference inline styles, and the few Tailwind utilities the ported files already use.
- Do not add colours by hand. Parameter hues come from `var(--balance|--reflex|--flex|--mobility)` inside `.iso`, and the catalogue card colour comes from `PARAM_COLOUR`.
- The existing per-activity palettes in `src/config/games/palette.ts` stay in use on the poster and briefing only.
- Mobile first: every new screen must fit 375×812 with no horizontal scroll. The score card must not scroll at 375×812, per the reference rule.
- Honour `prefers-reduced-motion`. The ported components already do; do not remove those branches.

---

## 8. Verification (run all of it before you report)

1. `npx tsc --noEmit`: zero errors. **Before your very first edit in Phase 1**, run it once and save the output as the baseline. If the repo already had errors, list them in your Phase 1 report and show at the end that you added none. Do not use `git stash` for this.
2. `npm run lint`: no new warnings in files you touched.
3. `npm run build`: succeeds.
4. `npm run dev`, then walk each of the five at **375×812** (DevTools device mode) and at desktop width:
   - `/` shows "The five" page. Filters work. The card opens the poster.
   - Poster → briefing → **Continue** → intro film (placeholder video, or poster if absent). The ring counts down from 10; touching the screen stops it; the CTA enters.
   - First time: the glass intake asks age, gender and pain. Answer "Yes" and you get the stop screen, then Undo, then answer "No", then Begin.
   - The instruction deck swipes, holds and auto-advances, with no digit other than 30.
   - The browser camera prompt appears over `CameraAskingScreen`. Deny it and `CameraBlockedScreen` appears; allow it and the game's own calibration appears with the restyled overlay and voice prompts.
   - During the round the ActivityHud shows the ring, streak dots, tally and chips. The pause button appears.
   - Pause freezes the clock (check the ring stops). **Resume** continues from the same second. **Read the instructions again** opens the deck, then the frame check, then the same round. **Exit** goes to `/`. **Esc** toggles pause.
   - Walk out of frame for 5 s and the round auto-pauses with the "get back in frame" check, then resumes when you return.
   - The round ends on the score card: score ring, headline, stat, tip, Muscle Age, **View detailed report** (existing V6 report), **Next: <activity>** counting down 10 s, Retake and Stop.
   - Next opens the next activity's poster. After Continue, the intro counts down and the **intake is skipped**.
   - Stand still for a whole round (no movement) and the card shows the no-reading state with Retake, never a 0 score.
5. Compare scores: for one activity, play two rounds, one without pausing and one with a 20 s pause. Both must end at 30 s of **active** time, and scores must come from the same formula (the same `compute*Score`).
6. Regression: open three untouched games (`cat-stance`, `fish-tap-l1`, `great-warrior-l1`). Their flow and look must be unchanged.
7. Confirm the REFERENCE folder is untouched: its file count and modification times are unchanged, and no `node_modules`, `.next` or new files were added there.

---

## 9. Report format (end of every phase)

```
PHASE n — DONE / BLOCKED
Files created: …
Files modified: … (one line each: what changed)
Files ported: <ref path> → <workspace path> (adaptations)
Deviations from the prompt and why: …
Contradictions found between prompt and code: …
Checks run: tsc / lint / build / walk — results
Open items for the user: … (e.g. real intro films, Sign in / tab bar omitted, unreferenced LevelConfirmAboutYouLayer + CameraConsentGate)
```

---

## Appendix A: `scripts/extract-isotropy-flow-css.mjs` (create exactly as written)

```js
/**
 * extract-isotropy-flow-css.mjs
 * READ-ONLY on the reference. Copies, in source order, every rule from the
 * reference design system that the ported screens need, scoped under `.iso`.
 *
 * Usage (from the WORKSPACE root):
 *   node scripts/extract-isotropy-flow-css.mjs "<REF>/src/styles/isotropy/isotropy.css" src/styles/isotropy-flow.css
 */
import fs from 'node:fs';
import postcss from 'postcss';

const [, , inPath, outPath] = process.argv;
if (!inPath || !outPath) {
  console.error('usage: node extract-isotropy-flow-css.mjs <in.css> <out.css>');
  process.exit(1);
}

/** Class names the ported screens use. A selector is kept only if every class in it is one of these. */
const KEEP = /^(ag|ag-[\w-]+|gcard|gcard-[\w-]+|pcap|pcap-[\w-]+|lnk|mg|mg-[\w-]+|ibtn|pad|frc-[\w-]+|fri-[\w-]+|cps-[\w-]+|wh-[\w-]+|asc-[\w-]+|activity-score-status)$/;
/** State classes that only ever appear combined with a kept class. */
const MODIFIERS = new Set(['on', 'next', 'wh']);
const SCOPE = '.iso';

const src = postcss.parse(fs.readFileSync(inPath, 'utf8'));
const out = postcss.root();
const usedAnimations = new Set();
const keyframes = new Map();
const rootVars = postcss.rule({ selector: SCOPE });

function classesOf(sel) {
  return [...sel.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]);
}

function keepSelector(sel) {
  const cls = classesOf(sel);
  if (!cls.some((c) => KEEP.test(c))) return false;
  return cls.every((c) => KEEP.test(c) || MODIFIERS.has(c));
}

function scoped(sel) {
  return `${SCOPE} ${sel.trim()}`;
}

function noteAnimations(rule) {
  rule.walkDecls(/^animation(-name)?$/, (d) => {
    for (const tok of d.value.split(/[\s,]+/)) usedAnimations.add(tok);
  });
}

/** Clone `rule` with only the kept selectors, or null. */
function filterRule(rule) {
  const sels = rule.selectors.filter(keepSelector);
  if (sels.length === 0) return null;
  const copy = rule.clone({ selectors: sels.map(scoped) });
  noteAnimations(copy);
  return copy;
}

function visit(container, target) {
  container.each((node) => {
    if (node.type === 'rule') {
      if (node.selector.trim() === ':root') {
        node.walkDecls((d) => rootVars.append(d.clone()));
        return;
      }
      const r = filterRule(node);
      if (r) target.append(r);
    } else if (node.type === 'atrule') {
      if (/keyframes$/.test(node.name)) {
        keyframes.set(node.params.trim(), node.clone());
        return;
      }
      if (node.name === 'media' || node.name === 'supports') {
        const wrap = node.clone({ nodes: [] });
        visit(node, wrap);
        if (wrap.nodes.length) target.append(wrap);
      }
    }
  });
}

visit(src, out);

// Fonts: the reference reads --font-display / --font-body; the workspace's
// next/font variables are --font-space-grotesk / --font-inter.
rootVars.prepend(
  postcss.decl({ prop: '--font-display', value: 'var(--font-space-grotesk)' }),
  postcss.decl({ prop: '--font-body', value: 'var(--font-inter)' }),
);
out.prepend(rootVars);
for (const name of usedAnimations) {
  const kf = keyframes.get(name);
  if (kf) out.append(kf);
}

const header = `/* GENERATED by scripts/extract-isotropy-flow-css.mjs from the READ-ONLY reference
   (kriya-v3-main/src/styles/isotropy/isotropy.css). Do not hand-edit; re-run the script.
   Every rule is scoped under .iso so nothing here can reach the rest of the app. */\n`;
fs.writeFileSync(outPath, header + out.toString() + '\n');
console.log(`wrote ${outPath}: ${out.nodes.length} top-level nodes, ${usedAnimations.size} animation names referenced, ${[...usedAnimations].filter((n) => keyframes.has(n)).length} keyframes copied`);
```

This script was tested against the reference `isotropy.css`. It produces about 55 KB, and the only custom properties it leaves undefined are the ones the components set inline (`--i`, `--pc`, `--wh-f`, `--asc-hue`) plus `--duel-accent`, which is unused here.

## Appendix B: Facts checked in both folders (so you do not need to re-derive them)

- The reference Games page is `/app/games` (`AllGamesScreen`), titled "The twelve". Its filters are all six parameters, with Posture and Strength shown as "soon"; cards sit in one column; the level pill reads "Level N".
- Reference flow for the twelve: `intro → age_gender (IntakeCard over ActivityPreview) → instructions (InstructionCards) → calibration (permission gate; ported layers use AdvanceToPlaying) → playing/paused (layer + PauseControls + detour) → complete (ActivityScoreCard) → report`.
- `AUTO_FLOW_ADVANCE_SECONDS = 10`. In the reference, the intro countdown runs only inside the hands-free loop. Here it is on by default for the five, because each activity chains to the next.
- The reference's `ActivityPreview` uses `ActivityWorld` (three.js). The workspace has no three.js, so drop it.
- The workspace `:root` already defines `--bg`, `--ink`, `--stroke`, `--gold` and others with other values, so the ported variables live on `.iso`, not `:root`.
- The five configs all have `durationSeconds: 30` and `difficulty: 2`, and there are no `step-*.png` files for them in `public/`.
- `public/brand/isotropy-mark.png` exists in the workspace. `public/media/` does not; create `public/media/placeholders/`.
