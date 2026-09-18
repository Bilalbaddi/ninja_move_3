# Activity 9: The Pugmark Trail (`pugmark-trail`): new flow, HUD and report

This prompt moves **The Pugmark Trail** onto the same flow, HUD, score card and report as activities 1–5:

```
poster → glass card (age · gender · pain) → instruction cards → camera → activity → score card → detailed report
```

It plays after The Flamingo Watch of the Rann.

Every edit below was applied and type-checked on a copy of this code. This is mechanical work. Follow the steps in order.

## Rules

- You are in `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`.
- **Run `06_PREP_NEXT_FIVE.md` first** (once, before any activity 6–10). To check: `grep -c sideCount src/lib/isotropy/five-report-model.ts` must print a number above 0.
- Open **only** the files named in each step. Do not explore.
- Never edit the reference folder.
- Other activities may already have entries in the shared files (steps B–G). Always **add**; never remove or reorder existing entries.
- If an entry for `pugmark-trail` already exists in a shared file, write "already done" for that step and move on.
- If a landmark is a few lines off, find it nearby and continue. Do not stop to ask.
- Do not commit or push.

## 0. Photo

The photo for this activity is on this computer, named after the activity:

`C:\Users\BILAL BUDDI\OneDrive\Pictures\images\The Pugmark Trail.png`

Copy it into the app's public folder under a web-safe name. Do not rename, move or change the original.

```bash
mkdir -p public/games/pugmark-trail
cp "C:/Users/BILAL BUDDI/OneDrive/Pictures/images/The Pugmark Trail.png" "public/games/pugmark-trail/pugmark-trail-hero.png"
ls -l "public/games/pugmark-trail/pugmark-trail-hero.png"
```

- The `ls` must show the file (about 2.7 MB).
- If `cp` fails with "No such file", run `ls "C:/Users/BILAL BUDDI/OneDrive/Pictures/images/"`, pick the file whose name matches **The Pugmark Trail**, and copy that one to the same target. If OneDrive shows it as online-only, open the folder once in File Explorer so it downloads, then retry.
- This one photo is used on four screens: the poster (step A `heroImage`), the scene and level card (step A `sceneImage`, `cardImage`) and the background behind the glass card and instruction cards (step D `poster`). All four paths below already point at `/games/pugmark-trail/pugmark-trail-hero.png`.
- Do not create, download, resize or convert any image.

## A. Config: `src/config/games/pugmark-trail.config.ts`

Directly **after** the line `isNewGame: true,`, add this block. Change nothing else in the file.

```ts
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/pugmark-trail/pugmark-trail-hero.png',
      hook:
        'Fresh pugmarks in the sal forest. Move low and quiet, reach out and hold dead still — and when the langur calls, do not flinch.',
      ctaLabel: 'Follow the Trail',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/pugmark-trail/pugmark-trail-hero.png',
      sceneCaption: 'Kanha\'s sal forest at dawn, a line of fresh pugmarks in the soft earth.',
      doTiles: ['REACH AND HOLD', 'HIPS STAY SQUARE'],
      movementSentence:
        'On hands and knees, reach one hand forward and the opposite leg back to the glowing marks, and hold — the camera reads the hold, you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/pugmark-trail/pugmark-trail-hero.png',
      storyLine: 'One dawn round — fifteen reach-and-holds, side to side, with a langur alarm call at any moment.',
      tags: [
        { label: '30 SECONDS' },
        { label: '15 HOLDS' },
        { label: 'LANGUR ALARM CALL' },
      ],
    },
  },
```

## B. Colours: `src/config/games/palette.ts`

In `GAME_PALETTES`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `/** Resolve a game's palette`):

```ts
  'pugmark-trail': {
    accent: '#C8842E',
    accentHover: '#B07428',
    accentSoft: 'rgba(200, 132, 46, 0.12)',
    accentBorder: 'rgba(200, 132, 46, 0.3)',
    accentGlow: 'rgba(200, 132, 46, 0.35)',
    secondary: '#3E6B3A',
    ctaTint: '#EFD5AE',
  },
```

## C. Games page: `src/app/page.tsx`

In the `DEMO_VISIBLE_GAMES` array, add `'pugmark-trail',` as the **last** item, before `] as const;`.

The heading on `/` counts the cards by itself ("The six", "The seven" …). Nothing else changes here.

## D. Background picture: `src/config/isotropy/intro-media.ts`

In `INTRO_MEDIA`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `/** The intro media for an activity`). There is no `video` line, on purpose.

```ts
  'pugmark-trail': {
    poster: '/games/pugmark-trail/pugmark-trail-hero.png',
    posterAlt: 'Pugmarks on a forest trail in Kanha.',
  },
```

## E. Instruction cards: `src/config/isotropy/instruction-deck.ts`

**E1.** Directly **above** the line `const DECKS: Record<string, TeachingDeck> = {`, add:

```ts
const PUGMARK_TRAIL: TeachingDeck = {
  teach: [
    { id: 'reach', eyebrow: 'How it works', headline: 'Reach and hold', detail: 'Reach one hand to the mark ahead and the opposite foot to the mark behind. Hold 3 seconds.', motion: 'reach' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Hands and knees', detail: 'Back flat like a tabletop, your whole body in view.', motion: 'approach' },
    { id: 'hips', eyebrow: 'Watch for this', headline: 'Hips stay square', detail: 'Keep both hips level. Turning or sagging breaks the hold.', motion: 'hold' },
    { id: 'alarm', eyebrow: 'At any moment', headline: 'The alarm call', detail: 'A langur may call out. Hold your form and do not react.', motion: 'head' },
  ],
  ...LENGTH_30,
  reads: 'How still your trunk stays while you reach and hold.',
};
```

**E2.** In `DECKS`, add `'pugmark-trail': PUGMARK_TRAIL,` as the **last** entry.

The file has a development check: the length card's headline must contain the activity's `durationSeconds`. The headline here is `30 seconds` (from `LENGTH_30`).

## F. Score card: `src/lib/isotropy/five-score-card.ts`

**F1.** Directly after the **last** `import type { RawGameData as … } from '@/games/…/types';` line, add:

```ts
import { computePugmarkTrailScore } from '@/games/pugmark-trail/scoring';
import type { RawGameData as PugmarkRaw } from '@/games/pugmark-trail/types';
```

**F2.** In `ADAPTERS`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `function num(`):

```ts
  'pugmark-trail': {
    eventNoun: 'holds',
    score: (raw, age) => computePugmarkTrailScore(raw as unknown as PugmarkRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as PugmarkRaw;
      const holds = r.leftSide.cleanHolds + r.rightSide.cleanHolds;
      const hipFaults = r.leftSide.hipRotationOrSagFaults + r.rightSide.hipRotationOrSagFaults;
      const fix = hipFaults > 0;
      return {
        kind: 'reading',
        headline: `${holds} clean holds`,
        stat: { value: String(hipFaults), label: 'Hip faults', note: fix ? 'Hips turned or sagged' : 'Hips stayed square', tone: tone(fix) },
        tip: fix ? 'Keep both hips level as the leg goes back.' : 'Stay still through the alarm call.',
      };
    },
  },
```

## G. Detailed report: `src/lib/isotropy/five-report-model.ts`

**G1.** In `FIVE_REPORT_ENTRIES`, add this entry as the **last** entry, directly before the `});` that closes it (just above `export interface MeasuredRow`):

```ts
  'pugmark-trail': {
    ht: ['Core & Abdomen', 'Back', 'Hip & Glutes'],
    responseOnly: false,
    reads: 'How still your trunk and hips stay while one arm and the opposite leg reach out and hold.',
    sidesNote: 'Your left and right holds are listed separately under What we measured.',
  },
```

**G2.** In `measuredRowsFor`, add this case directly **above** `default:`:

```ts
    case 'pugmark-trail':
      return [
        { label: 'Clean holds, left', value: String(sideCount(raw, 'leftSide', 'cleanHolds')) },
        { label: 'Clean holds, right', value: String(sideCount(raw, 'rightSide', 'cleanHolds')) },
        {
          label: 'Wobbles (left · right)',
          value: `${sideCount(raw, 'leftSide', 'wobbleFaults')} · ${sideCount(raw, 'rightSide', 'wobbleFaults')}`,
        },
        {
          label: 'Hip faults (left · right)',
          value: `${sideCount(raw, 'leftSide', 'hipRotationOrSagFaults')} · ${sideCount(raw, 'rightSide', 'hipRotationOrSagFaults')}`,
        },
        {
          label: 'Startle reactions',
          value: String(sideCount(raw, 'leftSide', 'startleReactionFaults') + sideCount(raw, 'rightSide', 'startleReactionFaults')),
        },
        {
          label: 'Pugmark casts',
          value: `${(sideFlag(raw, 'leftSide', 'castEarned') ? 1 : 0) + (sideFlag(raw, 'rightSide', 'castEarned') ? 1 : 0)} of 2`,
        },
      ];
```

## H. Engine: pause support and the new HUD

Three files. Do not change scoring, cue timing, thresholds, calibration or `rawData`. **The final `rawData` must be identical to today's.**

### H1. `src/games/pugmark-trail/types.ts`

In `export interface HUDState`, add these fields at the end (keep every existing field):

```ts
  /** Numbers for the shared ActivityHud. Additive — the text fields above are unchanged. */
  remainingMs: number;
  countValue: number;
  countTotal: number;
  streakLit: number;
  streakSize: number;
  bonusCount: number;
```

### H2. `src/games/pugmark-trail/activity.ts`

1. **Import:** add this directly after the `} from './types';` line:
   ```ts
   import {
     FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
     type FramingState, type PausableActivity,
   } from '@/lib/game/pause-contract';
   ```
2. **Interface:** change `export interface ActivityEngine {` to `export interface ActivityEngine extends PausableActivity {`.
3. **Clock:** inside `createActivityEngine`, directly under `let startTime = 0;`, add:
   ```ts
     const clock = new PausableClock();
     const framingProbe = new FramingProbe();
   ```
4. **Replace every `performance.now()` in this file with `clock.nowMs()`.** There are exactly 3 today:
   - line ~336: `const now = performance.now();`
   - line ~398: `startTime = performance.now();`
   - line ~407: `_spawnRep(performance.now());`
   Note: in this engine the elapsed-time variable in `_onFrame` is called `elapsedTotal`, and `streakNow` is declared just above the `onHUDUpdate` call. Both are used in step 9.
5. **Frozen frames:** in `_onFrame`, directly after its guard line `if (!running || !bl) return;`, insert:
   ```ts
       framingProbe.sample(performance.now(), !!lm && lm.length > 0);
       if (clock.isPaused()) return;
   ```
6. **Start:** inside `startGame`, the line is now `startTime = clock.nowMs();`.
   - Directly **before** it, add `clock.start();` and `framingProbe.reset();`, each on its own line.
   - Directly **after** it, add `registerPausableActivity(engine);`.
7. **Engine object:** change the final `return {` (the one that contains `startGame(`) to `const engine: ActivityEngine = {`. After its closing `};`, add a new line `return engine;`. Inside the object, directly after the `getRawData() { … },` method, add:
   ```ts
       pause() {
         if (!running) return;
         clock.pause();
         cancelAllSpeech();
       },

       resume() {
         if (!running) return;
         clock.resume();
       },

       isPaused() {
         return clock.isPaused();
       },

       framing(): FramingState {
         return framingProbe.state(performance.now());
       },
   ```
   `cancelAllSpeech` is already imported from `./audio`.
8. **Unregister:** add `unregisterPausableActivity(engine);` directly after `running = false;` in **both** `function _endGame() {` and `stop() {`.
9. **HUD numbers:** add fields to **both** `callbacks.onHUDUpdate({ … })` calls, after the existing fields. If a call is written on one line, break it so each new field sits on its own line before `});`.
   - In the call at the end of `_onFrame`:
     ```ts
           remainingMs: Math.max(0, GAME.DURATION_MS - elapsedTotal),
           countValue: leftSide.cleanHolds + rightSide.cleanHolds,
           countTotal: GAME.REP_COUNT,
           streakLit: streakNow % GAME.STREAK_FOR_CAST,
           streakSize: GAME.STREAK_FOR_CAST,
           bonusCount: _totalCasts(),
     ```
   - In the call inside `startGame`:
     ```ts
           remainingMs: GAME.DURATION_MS,
           countValue: 0,
           countTotal: GAME.REP_COUNT,
           streakLit: 0,
           streakSize: GAME.STREAK_FOR_CAST,
           bonusCount: 0,
     ```

### H3. `src/components/games/pugmark-trail/game-layer.tsx`

1. **Imports:**
   - Delete `import { PawPrint } from 'lucide-react';`. The HUD that used it is replaced below.
   - Replace `import { CalibrationOverlay } from '@/components/games/calibration-overlay';` with:
     ```ts
     import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
     import ActivityHud from '@/components/games/shared/activity-hud';
     import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';
     ```
2. **Initial HUD state:** in the `useState<HUDState>({ … })` object, after the existing fields, add:
   ```ts
       remainingMs: 30000, countValue: 0, countTotal: 15, streakLit: 0, streakSize: 3, bonusCount: 0,
   ```
3. **Cleanup:** in the effect's cleanup `return () => {`, add `engines.activity?.stop();` directly after `alive = false;`.
4. **HUD:** replace the whole `{showHUD && ( … )}` block (there is exactly one) with the block below.
   ```tsx
         {showHUD && (
           <>
             <ActivityHud
               remainMs={hud.remainingMs}
               durationMs={30000}
               phase={{ label: 'Streak', count: hud.streakSize, lit: hud.streakLit }}
               score={null}
               tally={{ value: hud.countValue, total: hud.countTotal, label: 'holds' }}
               chips={[{ id: 'bonus', count: hud.bonusCount, label: 'Pugmark cast', tone: 'gain' }]}
               paused={false}
               scoreRightCss={HUD_SCORE_RIGHT_CSS}
               row2TopCss={HUD_ROW2_TOP_CSS}
               belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
             />
           </>
         )}
   ```
   Leave everything else in this file as it is: video, canvas, mirroring, `init()`, `finishGame()`, the `CalibrationOverlay` usage and the pose-lost pill.

## I. Check

```bash
npx tsc --noEmit
grep -n "performance.now()" src/games/pugmark-trail/activity.ts
grep -c "'pugmark-trail'" src/config/games/palette.ts src/app/page.tsx src/config/isotropy/intro-media.ts src/config/isotropy/instruction-deck.ts src/lib/isotropy/five-score-card.ts src/lib/isotropy/five-report-model.ts
```

- `tsc` must be clean.
- The first grep shows exactly **2** lines: the `framingProbe.sample(…)` line and the `framingProbe.state(…)` line.
- The second grep prints **1** for each of the first five files and **2** for `five-report-model.ts` (the entry key and the `case`).

Then clear the old build and start the dev server:

```bash
rm -rf .next
npm run dev
```

In the browser, press **Ctrl + Shift + R**, then:

1. `/` shows a card for **The Pugmark Trail** under **Balance**.
2. The card opens the poster, which shows the photo copied in step 0. The poster's button goes straight to the glass card (or to the instruction cards if age, gender and today's pain answer are already known). There is no briefing screen and no intro film.
3. The instruction cards show the four cards from step E, then the length card, then the "What we read" card.
4. Camera → the activity's own calibration → the round.
   - The HUD shows a ring timer, streak dots, a `holds` count and a bonus chip once one is earned.
   - **Pause**, **Resume**, **Read the instructions again** and **Exit** work. Walking out of frame for 5 s pauses the round.
5. At the end, the score card shows the score, Muscle Age and one takeaway. **View Detailed Report** opens the dark report.
   - "The Pugmark Trail · complete" is at the top.
   - "What we measured" shows the rows from step G2.
   - The note under "What we measured" says **Left and right** (not "One combined reading").
   - The body map lights the regions from step G1.
6. A run with no movement shows **"No reading taken"** (score card) and "This session did not produce a valid reading" (report), never a score of 0.

## Report

For each of the steps A–H: "changed" or "already done". Then the `tsc` result and both grep outputs. Say whether the photo was copied (step 0).

---

**For Govind / clinical review:** the body regions (`ht`), the "What this reads" sentence, the takeaway tips and the instruction-card wording for this activity are proposals written from its own config. They live in `five-report-model.ts`, `five-score-card.ts` and `instruction-deck.ts`, and can be corrected there without touching any screen.
