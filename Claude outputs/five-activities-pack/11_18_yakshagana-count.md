# Activity 18: The Yakshagana Count (`yakshagana-count`): new flow, HUD and report

This prompt moves **The Yakshagana Count** onto the same flow, HUD, score card and report as activities 1–15:

```
poster → glass card (age · gender · pain) → instruction cards → camera → activity → score card → detailed report
```

It plays after The Mango Orchards of Andhra.

Every edit below was applied and type-checked on a copy of this code. This is mechanical work. Follow the steps in order.

## Rules

- You are in `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`.
- **`10_PREP_ACTIVITIES_16_20.md` must already be done** (once). To check: `grep -c "'kandi-bearers-kedarnath'" src/config/isotropy/five-activities.ts` must print `1`. If it prints `0`, stop and run `10_PREP_ACTIVITIES_16_20.md` first.
- Open **only** the files named in each step. Do not explore.
- Never edit the reference folder.
- Other activities may already have entries in the shared files (steps B–G). Always **add**; never remove or reorder existing entries.
- If an entry for `yakshagana-count` already exists in a shared file, write "already done" for that step and move on.
- If a landmark is a few lines off, find it nearby and continue. Do not stop to ask.
- Do not commit or push.

## 0. Photo

The photo for this activity is on this computer, named after the activity:

`C:\Users\BILAL BUDDI\OneDrive\Pictures\images\The Yakshagana Count.png`

Copy it into the app's public folder under a web-safe name. Do not rename, move or change the original.

```bash
mkdir -p public/games/yakshagana-count
cp "C:/Users/BILAL BUDDI/OneDrive/Pictures/images/The Yakshagana Count.png" "public/games/yakshagana-count/yakshagana-count-hero.png"
ls -l "public/games/yakshagana-count/yakshagana-count-hero.png"
```

- The `ls` must show the file (about 2.5 MB).
- If `cp` fails with "No such file", run `ls "C:/Users/BILAL BUDDI/OneDrive/Pictures/images/"`, pick the file whose name matches **The Yakshagana Count**, and copy that one to the same target. If OneDrive shows it as online-only, open the folder once in File Explorer so it downloads, then retry.
- This one photo is used on four screens: the poster (step A `heroImage`), the scene and level card (step A `sceneImage`, `cardImage`) and the background behind the glass card and instruction cards (step D `poster`). All four paths below already point at `/games/yakshagana-count/yakshagana-count-hero.png`.
- Do not create, download, resize or convert any image.

## A. Config: `src/config/games/yakshagana-count.config.ts`

Directly **after** the line `isNewGame: true,`, add this block. Change nothing else in the file.

```ts
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/yakshagana-count/yakshagana-count-hero.png',
      hook:
        'Backstage, the performers count the beat on their fingers before the drums begin. Touch your thumb to each glowing fingertip, in order, as fast and clean as you can.',
      ctaLabel: 'Take Your Place',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/yakshagana-count/yakshagana-count-hero.png',
      sceneCaption: 'A lamplit Yakshagana stage in coastal Karnataka, performers readying for the night.',
      doTiles: ['THUMB TO FINGERTIP', 'KEEP THE ORDER'],
      movementSentence:
        'Hold one hand up to the camera and touch your thumb to each fingertip as it glows — index, middle, ring, little — the camera reads your hand, you never touch the phone.',
      outcomeLine: 'You get a Mobility score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/yakshagana-count/yakshagana-count-hero.png',
      storyLine: 'One night backstage — twenty-four clean touches, then the performance beat at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '24 TOUCHES' },
        { label: 'PERFORMANCE BEAT AT 0:20' },
      ],
    },
  },
```

## B. Colours: `src/config/games/palette.ts`

In `GAME_PALETTES`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `/** Resolve a game's palette`):

```ts
  'yakshagana-count': {
    accent: '#C8322F',
    accentHover: '#B02C29',
    accentSoft: 'rgba(200, 50, 47, 0.12)',
    accentBorder: 'rgba(200, 50, 47, 0.3)',
    accentGlow: 'rgba(200, 50, 47, 0.35)',
    secondary: '#E3B341',
    ctaTint: '#F3C9C3',
  },
```

## C. Games page: `src/app/page.tsx`

In the `DEMO_VISIBLE_GAMES` array, add `'yakshagana-count',` as the **last** item, before `] as const;`.

The heading on `/` counts the cards by itself ("The sixteen" … "The twenty"). Nothing else changes here.

## D. Background picture: `src/config/isotropy/intro-media.ts`

In `INTRO_MEDIA`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `/** The intro media for an activity`). There is no `video` line, on purpose.

```ts
  'yakshagana-count': {
    poster: '/games/yakshagana-count/yakshagana-count-hero.png',
    posterAlt: 'A Yakshagana performer in costume on a lamplit stage.',
  },
```

## E. Instruction cards: `src/config/isotropy/instruction-deck.ts`

**E1.** Directly **above** the line `const DECKS: Record<string, TeachingDeck> = {`, add:

```ts
const YAKSHAGANA_COUNT: TeachingDeck = {
  teach: [
    { id: 'touch', eyebrow: 'How it works', headline: 'Thumb to the glow', detail: 'When a fingertip glows, touch it with your thumb before the light dims.', motion: 'tap' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'One hand in view', detail: 'Sit or stand. Hold one hand up, clearly lit.', motion: 'approach' },
    { id: 'order', eyebrow: 'Watch for this', headline: 'Keep the order', detail: 'Index, middle, ring, little, then again. A wrong finger breaks the streak.', motion: 'tap' },
    { id: 'beat', eyebrow: 'In the last stretch', headline: 'The performance beat', detail: 'At 0:20 the drum sounds. Fast, clean touches for 8 seconds.', motion: 'tap' },
  ],
  ...LENGTH_30,
  reads: 'How quickly and accurately your thumb meets each fingertip.',
};
```

**E2.** In `DECKS`, add `'yakshagana-count': YAKSHAGANA_COUNT,` as the **last** entry.

The file has a development check: the length card's headline must contain the activity's `durationSeconds`. The headline here is `30 seconds` (from `LENGTH_30`).

## F. Score card: `src/lib/isotropy/five-score-card.ts`

**F1.** Directly after the **last** `import type { RawGameData as … } from '@/games/…/types';` line, add:

```ts
import { computeYakshaganaCountScore } from '@/games/yakshagana-count/scoring';
import type { RawGameData as YakshaganaRaw } from '@/games/yakshagana-count/types';
```

**F2.** In `ADAPTERS`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `function num(`):

```ts
  'yakshagana-count': {
    eventNoun: 'touches',
    score: (raw, age) => computeYakshaganaCountScore(raw as unknown as YakshaganaRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as YakshaganaRaw;
      const fix = r.touchesSkippedOrOutOfOrder > 0;
      return {
        kind: 'reading',
        headline: `${r.correctTouchesCompleted} clean touches`,
        stat: { value: String(r.performanceBeatTouchesCompleted), label: 'Performance beat', note: fix ? 'Some out of order' : 'In order', tone: tone(fix) },
        tip: fix ? 'Say the order in your head: index, middle, ring, little.' : 'Press each fingertip firmly before moving on.',
      };
    },
  },
```

## G. Detailed report: `src/lib/isotropy/five-report-model.ts`

**G1.** In `FIVE_REPORT_ENTRIES`, add this entry as the **last** entry, directly before the `});` that closes it (just above `export interface MeasuredRow`):

```ts
  'yakshagana-count': {
    ht: ['Forearm & Hand'],
    responseOnly: false,
    reads: 'How quickly and precisely your thumb meets each fingertip in turn, the fine control behind grip and dexterity.',
  },
```

**G2.** In `measuredRowsFor`, add this case directly **above** `default:`:

```ts
    case 'yakshagana-count':
      return [
        { label: 'Clean touches', value: `${n(raw, 'correctTouchesCompleted')} of 24` },
        { label: 'Performance beat touches', value: `${n(raw, 'performanceBeatTouchesCompleted')} of 11` },
        { label: 'Skipped or out of order', value: String(n(raw, 'touchesSkippedOrOutOfOrder')) },
        { label: 'Full sequences', value: String(n(raw, 'fullSequencesCompleted')) },
        { label: 'Beat counts', value: `${n(raw, 'beatCountsCollected')} of 4` },
      ];
```

## H. Engine: pause support and the new HUD

Three files. Do not change scoring, cue timing, thresholds, calibration or `rawData`. **The final `rawData` must be identical to today's.**

### H1. `src/games/yakshagana-count/types.ts`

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

### H2. `src/games/yakshagana-count/activity.ts`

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
4. **Replace every `performance.now()` in this file with `clock.nowMs()`.** There are exactly 2 today:
   - line ~326: `const now = performance.now();`
   - line ~404: `startTime = performance.now();`
5. **Frozen frames:** in `_onFrame`, directly after its guard line `if (!running) return;`, insert:
   ```ts
       framingProbe.sample(performance.now(), !!hands && hands.length > 0);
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
           remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
           countValue: correctTouchesCompleted,
           countTotal: GAME.BASE_TOUCH_COUNT,
           streakLit: cleanStreak % GAME.STREAK_WINDOW,
           streakSize: GAME.STREAK_WINDOW,
           bonusCount: beatCountsCollected,
     ```
   - In the call inside `startGame`:
     ```ts
           remainingMs: GAME.DURATION_MS,
           countValue: 0,
           countTotal: GAME.BASE_TOUCH_COUNT,
           streakLit: 0,
           streakSize: GAME.STREAK_WINDOW,
           bonusCount: 0,
     ```

### H3. `src/components/games/yakshagana-count/game-layer.tsx`

1. **Imports:**
   - Delete `import { Crown } from 'lucide-react';`. The HUD that used it is replaced below.
   - Replace `import { CalibrationOverlay } from '@/components/games/calibration-overlay';` with:
     ```ts
     import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
     import ActivityHud from '@/components/games/shared/activity-hud';
     import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';
     ```
2. **Initial HUD state:** in the `useState<HUDState>({ … })` object, after the existing fields, add:
   ```ts
       remainingMs: 30000, countValue: 0, countTotal: 24, streakLit: 0, streakSize: 5, bonusCount: 0,
   ```
3. **Cleanup:** in the effect's cleanup `return () => {`, add `engines.activity?.stop();` directly after `alive = false;`.
4. **HUD:** replace the whole `{showHUD && ( … )}` block (there is exactly one) with the block below. The small gold label under the HUD replaces today's `performanceBeatActive` banner.
   ```tsx
         {showHUD && (
           <>
             <ActivityHud
               remainMs={hud.remainingMs}
               durationMs={30000}
               phase={{ label: 'Streak', count: hud.streakSize, lit: hud.streakLit }}
               score={null}
               tally={{ value: hud.countValue, total: hud.countTotal, label: 'touches' }}
               chips={[{ id: 'bonus', count: hud.bonusCount, label: 'Beat count', tone: 'gain' }]}
               paused={false}
               scoreRightCss={HUD_SCORE_RIGHT_CSS}
               row2TopCss={HUD_ROW2_TOP_CSS}
               belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
             />
             {hud.performanceBeatActive && (
               <p
                 className="absolute left-1/2 -translate-x-1/2 z-20 text-[13px] font-black uppercase tracking-widest pointer-events-none"
                 style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 44}px + env(safe-area-inset-top, 0px))`, color: 'var(--gold)' }}
               >
                 Performance Beat
               </p>
             )}
           </>
         )}
   ```
   Leave everything else in this file as it is: video, canvas, mirroring, `init()`, `finishGame()`, the `CalibrationOverlay` usage and the pose-lost pill.

## I. Check

```bash
npx tsc --noEmit
grep -n "performance.now()" src/games/yakshagana-count/activity.ts
grep -c "'yakshagana-count'" src/config/games/palette.ts src/app/page.tsx src/config/isotropy/intro-media.ts src/config/isotropy/instruction-deck.ts src/lib/isotropy/five-score-card.ts src/lib/isotropy/five-report-model.ts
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

1. `/` shows a card for **The Yakshagana Count** under **Mobility**.
2. The card opens the poster, which shows the photo copied in step 0. The poster's button goes straight to the glass card (or to the instruction cards if age, gender and today's pain answer are already known). There is no briefing screen and no intro film.
3. The instruction cards show the four cards from step E, then the length card, then the "What we read" card.
4. Camera → the activity's own calibration → the round.
   - The HUD shows a ring timer, streak dots, a `touches` count and a bonus chip once one is earned.
   - When the special round starts, a small gold **Performance Beat** label appears under the HUD.
   - **Pause**, **Resume**, **Read the instructions again** and **Exit** work. Walking out of frame for 5 s pauses the round.
5. At the end, the score card shows the score, Muscle Age and one takeaway. **View Detailed Report** opens the dark report.
   - "The Yakshagana Count · complete" is at the top.
   - "What we measured" shows the rows from step G2.
   - The body map lights the regions from step G1.
6. A run with no movement shows **"No reading taken"** (score card) and "This session did not produce a valid reading" (report), never a score of 0.

## Report

For each of the steps A–H: "changed" or "already done". Then the `tsc` result and both grep outputs. Say whether the photo was copied (step 0).

---

**For Govind / clinical review:** the body regions (`ht`), the "What this reads" sentence, the takeaway tips and the instruction-card wording for this activity are proposals written from its own config. They live in `five-report-model.ts`, `five-score-card.ts` and `instruction-deck.ts`, and can be corrected there without touching any screen.
