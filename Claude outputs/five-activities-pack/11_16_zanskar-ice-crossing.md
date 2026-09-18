# Activity 16: The Zanskar Ice Crossing (`zanskar-ice-crossing`): new flow, HUD and report

This prompt moves **The Zanskar Ice Crossing** onto the same flow, HUD, score card and report as activities 1–15:

```
poster → glass card (age · gender · pain) → instruction cards → camera → activity → score card → detailed report
```

It plays after The Net-Haulers of Neil Island.

Every edit below was applied and type-checked on a copy of this code. This is mechanical work. Follow the steps in order.

## Rules

- You are in `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`.
- **`10_PREP_ACTIVITIES_16_20.md` must already be done** (once). To check: `grep -c "'kandi-bearers-kedarnath'" src/config/isotropy/five-activities.ts` must print `1`. If it prints `0`, stop and run `10_PREP_ACTIVITIES_16_20.md` first.
- Open **only** the files named in each step. Do not explore.
- Never edit the reference folder.
- Other activities may already have entries in the shared files (steps B–G). Always **add**; never remove or reorder existing entries.
- If an entry for `zanskar-ice-crossing` already exists in a shared file, write "already done" for that step and move on.
- If a landmark is a few lines off, find it nearby and continue. Do not stop to ask.
- Do not commit or push.

## 0. Photo

The photo for this activity is on this computer, named after the activity:

`C:\Users\BILAL BUDDI\OneDrive\Pictures\images\The Zanskar Ice Crossing.png`

Copy it into the app's public folder under a web-safe name. Do not rename, move or change the original.

```bash
mkdir -p public/games/zanskar-ice-crossing
cp "C:/Users/BILAL BUDDI/OneDrive/Pictures/images/The Zanskar Ice Crossing.png" "public/games/zanskar-ice-crossing/zanskar-ice-crossing-hero.png"
ls -l "public/games/zanskar-ice-crossing/zanskar-ice-crossing-hero.png"
```

- The `ls` must show the file (about 2.9 MB).
- If `cp` fails with "No such file", run `ls "C:/Users/BILAL BUDDI/OneDrive/Pictures/images/"`, pick the file whose name matches **The Zanskar Ice Crossing**, and copy that one to the same target. If OneDrive shows it as online-only, open the folder once in File Explorer so it downloads, then retry.
- This one photo is used on four screens: the poster (step A `heroImage`), the scene and level card (step A `sceneImage`, `cardImage`) and the background behind the glass card and instruction cards (step D `poster`). All four paths below already point at `/games/zanskar-ice-crossing/zanskar-ice-crossing-hero.png`.
- Do not create, download, resize or convert any image.

## A. Config: `src/config/games/zanskar-ice-crossing.config.ts`

Directly **after** the line `isNewGame: true,`, add this block. Change nothing else in the file.

```ts
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/zanskar-ice-crossing/zanskar-ice-crossing-hero.png',
      hook:
        'The frozen river is the only road out of the valley. Lift your hips, hold them level, and march your knees one at a time — steady on the ice, all the way across.',
      ctaLabel: 'Start the Crossing',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/zanskar-ice-crossing/zanskar-ice-crossing-hero.png',
      sceneCaption: 'The frozen Zanskar river in winter, a line of travellers resting on the ice.',
      doTiles: ['HIPS UP, HELD LEVEL', 'MARCH TO THE MARK'],
      movementSentence:
        'Lie on your back side-on to the camera, lift your hips into a bridge, and march each knee toward its glowing mark — the camera reads the march, you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/zanskar-ice-crossing/zanskar-ice-crossing-hero.png',
      storyLine: 'One crossing — twenty clean marches, then the Frozen Crossing at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '20 MARCHES' },
        { label: 'FROZEN CROSSING AT 0:20' },
      ],
    },
  },
```

## B. Colours: `src/config/games/palette.ts`

In `GAME_PALETTES`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `/** Resolve a game's palette`):

```ts
  'zanskar-ice-crossing': {
    accent: '#5DA9C9',
    accentHover: '#5295B1',
    accentSoft: 'rgba(93, 169, 201, 0.12)',
    accentBorder: 'rgba(93, 169, 201, 0.3)',
    accentGlow: 'rgba(93, 169, 201, 0.35)',
    secondary: '#EAF3F8',
    ctaTint: '#D3E9F2',
  },
```

## C. Games page: `src/app/page.tsx`

In the `DEMO_VISIBLE_GAMES` array, add `'zanskar-ice-crossing',` as the **last** item, before `] as const;`.

The heading on `/` counts the cards by itself ("The sixteen" … "The twenty"). Nothing else changes here.

## D. Background picture: `src/config/isotropy/intro-media.ts`

In `INTRO_MEDIA`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `/** The intro media for an activity`). There is no `video` line, on purpose.

```ts
  'zanskar-ice-crossing': {
    poster: '/games/zanskar-ice-crossing/zanskar-ice-crossing-hero.png',
    posterAlt: 'Travellers resting on the frozen Zanskar river beneath snow peaks.',
  },
```

## E. Instruction cards: `src/config/isotropy/instruction-deck.ts`

**E1.** Directly **above** the line `const DECKS: Record<string, TeachingDeck> = {`, add:

```ts
const ZANSKAR_ICE_CROSSING: TeachingDeck = {
  teach: [
    { id: 'march', eyebrow: 'How it works', headline: 'March to the mark', detail: 'A mark glows above one knee. Lift that knee toward it, then the other.', motion: 'hold' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Bridge, side-on', detail: 'Lie on your back, knees bent, feet flat. Camera to your side. Lift your hips.', motion: 'approach' },
    { id: 'level', eyebrow: 'Watch for this', headline: 'Hips stay up', detail: 'If your hips sag below the bridge line, that march does not count.', motion: 'hold' },
    { id: 'frozen', eyebrow: 'In the last stretch', headline: 'The Frozen Crossing', detail: 'At 0:20 the wind picks up. Quick marches, hips held high.', motion: 'hold' },
  ],
  ...LENGTH_30,
  reads: 'How steady your hips stay while your legs move.',
};
```

**E2.** In `DECKS`, add `'zanskar-ice-crossing': ZANSKAR_ICE_CROSSING,` as the **last** entry.

The file has a development check: the length card's headline must contain the activity's `durationSeconds`. The headline here is `30 seconds` (from `LENGTH_30`).

## F. Score card: `src/lib/isotropy/five-score-card.ts`

**F1.** Directly after the **last** `import type { RawGameData as … } from '@/games/…/types';` line, add:

```ts
import { computeZanskarIceCrossingScore } from '@/games/zanskar-ice-crossing/scoring';
import type { RawGameData as ZanskarRaw } from '@/games/zanskar-ice-crossing/types';
```

**F2.** In `ADAPTERS`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `function num(`):

```ts
  'zanskar-ice-crossing': {
    eventNoun: 'marches',
    score: (raw, age) => computeZanskarIceCrossingScore(raw as unknown as ZanskarRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as ZanskarRaw;
      const fix = r.hipSagFaults > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanMarchesCompleted} clean marches`,
        stat: { value: String(r.frozenCrossingMarchesCompleted), label: 'Frozen Crossing', note: fix ? 'Hips sagged at times' : 'Hips held level', tone: tone(fix) },
        tip: fix ? 'Squeeze your glutes to keep the hips up as each knee lifts.' : 'Lift each knee a little higher.',
      };
    },
  },
```

## G. Detailed report: `src/lib/isotropy/five-report-model.ts`

**G1.** In `FIVE_REPORT_ENTRIES`, add this entry as the **last** entry, directly before the `});` that closes it (just above `export interface MeasuredRow`):

```ts
  'zanskar-ice-crossing': {
    ht: ['Hip & Glutes', 'Core & Abdomen', 'Back'],
    responseOnly: false,
    reads: 'How steadily your hips and trunk hold a raised bridge while each leg lifts in turn.',
  },
```

**G2.** In `measuredRowsFor`, add this case directly **above** `default:`:

```ts
    case 'zanskar-ice-crossing':
      return [
        { label: 'Clean marches', value: `${n(raw, 'cleanMarchesCompleted')} of 20` },
        { label: 'Frozen Crossing marches', value: `${n(raw, 'frozenCrossingMarchesCompleted')} of 8` },
        { label: 'Hip sags', value: String(n(raw, 'hipSagFaults')) },
        { label: 'Ice crystals', value: `${n(raw, 'iceCrystalsCollected')} of 4` },
      ];
```

## H. Engine: pause support and the new HUD

Three files. Do not change scoring, cue timing, thresholds, calibration or `rawData`. **The final `rawData` must be identical to today's.**

### H1. `src/games/zanskar-ice-crossing/types.ts`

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

### H2. `src/games/zanskar-ice-crossing/activity.ts`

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
4. **Replace every `performance.now()` in this file with `clock.nowMs()`.** There are exactly 4 today:
   - line ~221: `lastFaultMs = performance.now();`
   - line ~271: `lastFaultMs = performance.now();`
   - line ~320: `const now = performance.now();`
   - line ~391: `startTime = performance.now();`
5. **Frozen frames:** in `_onFrame`, directly after its guard line `if (!running || !cal) return;`, insert:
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
           remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
           countValue: cleanMarchesCompleted,
           countTotal: GAME.BASE_MARCH_COUNT,
           streakLit: cleanStreak % GAME.STREAK_WINDOW,
           streakSize: GAME.STREAK_WINDOW,
           bonusCount: iceCrystalsCollected,
     ```
   - In the call inside `startGame`:
     ```ts
           remainingMs: GAME.DURATION_MS,
           countValue: 0,
           countTotal: GAME.BASE_MARCH_COUNT,
           streakLit: 0,
           streakSize: GAME.STREAK_WINDOW,
           bonusCount: 0,
     ```

### H3. `src/components/games/zanskar-ice-crossing/game-layer.tsx`

1. **Imports:**
   - Delete `import { Gem } from 'lucide-react';`. The HUD that used it is replaced below.
   - Replace `import { CalibrationOverlay } from '@/components/games/calibration-overlay';` with:
     ```ts
     import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
     import ActivityHud from '@/components/games/shared/activity-hud';
     import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';
     ```
2. **Initial HUD state:** in the `useState<HUDState>({ … })` object, after the existing fields, add:
   ```ts
       remainingMs: 30000, countValue: 0, countTotal: 20, streakLit: 0, streakSize: 5, bonusCount: 0,
   ```
3. **Cleanup:** in the effect's cleanup `return () => {`, add `engines.activity?.stop();` directly after `alive = false;`.
4. **HUD:** replace the whole `{showHUD && ( … )}` block (there is exactly one) with the block below. The small gold label under the HUD replaces today's `frozenCrossingActive` banner.
   ```tsx
         {showHUD && (
           <>
             <ActivityHud
               remainMs={hud.remainingMs}
               durationMs={30000}
               phase={{ label: 'Streak', count: hud.streakSize, lit: hud.streakLit }}
               score={null}
               tally={{ value: hud.countValue, total: hud.countTotal, label: 'marches' }}
               chips={[{ id: 'bonus', count: hud.bonusCount, label: 'Ice crystal', tone: 'gain' }]}
               paused={false}
               scoreRightCss={HUD_SCORE_RIGHT_CSS}
               row2TopCss={HUD_ROW2_TOP_CSS}
               belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
             />
             {hud.frozenCrossingActive && (
               <p
                 className="absolute left-1/2 -translate-x-1/2 z-20 text-[13px] font-black uppercase tracking-widest pointer-events-none"
                 style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 44}px + env(safe-area-inset-top, 0px))`, color: 'var(--gold)' }}
               >
                 Frozen Crossing
               </p>
             )}
           </>
         )}
   ```
   Leave everything else in this file as it is: video, canvas, mirroring, `init()`, `finishGame()`, the `CalibrationOverlay` usage and the pose-lost pill.

## I. Check

```bash
npx tsc --noEmit
grep -n "performance.now()" src/games/zanskar-ice-crossing/activity.ts
grep -c "'zanskar-ice-crossing'" src/config/games/palette.ts src/app/page.tsx src/config/isotropy/intro-media.ts src/config/isotropy/instruction-deck.ts src/lib/isotropy/five-score-card.ts src/lib/isotropy/five-report-model.ts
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

1. `/` shows a card for **The Zanskar Ice Crossing** under **Balance**.
2. The card opens the poster, which shows the photo copied in step 0. The poster's button goes straight to the glass card (or to the instruction cards if age, gender and today's pain answer are already known). There is no briefing screen and no intro film.
3. The instruction cards show the four cards from step E, then the length card, then the "What we read" card.
4. Camera → the activity's own calibration → the round.
   - The HUD shows a ring timer, streak dots, a `marches` count and a bonus chip once one is earned.
   - When the special round starts, a small gold **Frozen Crossing** label appears under the HUD.
   - **Pause**, **Resume**, **Read the instructions again** and **Exit** work. Walking out of frame for 5 s pauses the round.
5. At the end, the score card shows the score, Muscle Age and one takeaway. **View Detailed Report** opens the dark report.
   - "The Zanskar Ice Crossing · complete" is at the top.
   - "What we measured" shows the rows from step G2.
   - The body map lights the regions from step G1.
6. A run with no movement shows **"No reading taken"** (score card) and "This session did not produce a valid reading" (report), never a score of 0.

## Report

For each of the steps A–H: "changed" or "already done". Then the `tsc` result and both grep outputs. Say whether the photo was copied (step 0).

---

**For Govind / clinical review:** the body regions (`ht`), the "What this reads" sentence, the takeaway tips and the instruction-card wording for this activity are proposals written from its own config. They live in `five-report-model.ts`, `five-score-card.ts` and `instruction-deck.ts`, and can be corrected there without touching any screen.
