# Activity 15: The Net-Haulers of Neil Island (`net-haulers-neil-island`): new flow, HUD and report

This prompt moves **The Net-Haulers of Neil Island** onto the same flow, HUD, score card and report as activities 1–10:

```
poster → glass card (age · gender · pain) → instruction cards → camera → activity → score card → detailed report
```

It is the last activity, so its score card and report have no "Next" button.

Every edit below was applied and type-checked on a copy of this code. This is mechanical work. Follow the steps in order.

## Rules

- You are in `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`.
- **`06_PREP_NEXT_FIVE.md` and `08_PREP_ACTIVITIES_11_15.md` must already be done** (each once). To check: `grep -c "'net-haulers-neil-island'" src/config/isotropy/five-activities.ts` must print `1`. If it prints `0`, stop and run `08_PREP_ACTIVITIES_11_15.md` first.
- Open **only** the files named in each step. Do not explore.
- Never edit the reference folder.
- Other activities may already have entries in the shared files (steps B–G). Always **add**; never remove or reorder existing entries.
- If an entry for `net-haulers-neil-island` already exists in a shared file, write "already done" for that step and move on.
- If a landmark is a few lines off, find it nearby and continue. Do not stop to ask.
- Do not commit or push.

## 0. Photo

The photo for this activity is on this computer, named after the activity:

`C:\Users\BILAL BUDDI\OneDrive\Pictures\images\The Net-Haulers of Neil Island.png`

Copy it into the app's public folder under a web-safe name. Do not rename, move or change the original.

```bash
mkdir -p public/games/net-haulers-neil-island
cp "C:/Users/BILAL BUDDI/OneDrive/Pictures/images/The Net-Haulers of Neil Island.png" "public/games/net-haulers-neil-island/net-haulers-neil-island-hero.png"
ls -l "public/games/net-haulers-neil-island/net-haulers-neil-island-hero.png"
```

- The `ls` must show the file (about 2.7 MB).
- If `cp` fails with "No such file", run `ls "C:/Users/BILAL BUDDI/OneDrive/Pictures/images/"`, pick the file whose name matches **The Net-Haulers of Neil Island**, and copy that one to the same target. If OneDrive shows it as online-only, open the folder once in File Explorer so it downloads, then retry.
- This one photo is used on four screens: the poster (step A `heroImage`), the scene and level card (step A `sceneImage`, `cardImage`) and the background behind the glass card and instruction cards (step D `poster`). All four paths below already point at `/games/net-haulers-neil-island/net-haulers-neil-island-hero.png`.
- Do not create, download, resize or convert any image.

## A. Config: `src/config/games/net-haulers-neil-island.config.ts`

Directly **after** the line `isNewGame: true,`, add this block. Change nothing else in the file.

```ts
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/net-haulers-neil-island/net-haulers-neil-island-hero.png',
      hook:
        'The morning catch is coming in on a hand-hauled rope. Pull your elbows back with every heave, reach forward, and pull again until the anchor breaks the surface.',
      ctaLabel: 'Grab the Rope',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/net-haulers-neil-island/net-haulers-neil-island-hero.png',
      sceneCaption: 'A fishing crew hauling nets onto the beach at Neil Island at sunrise.',
      doTiles: ['ELBOWS BACK', 'REACH TO RESET'],
      movementSentence:
        'Face the camera, pull both elbows back past your sides on each glowing rope-loop, then reach forward to reset — the camera reads the pull, you never touch the phone.',
      outcomeLine: 'You get a Range of Motion score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/net-haulers-neil-island/net-haulers-neil-island-hero.png',
      storyLine: 'One morning haul — twenty clean pulls, then the Tide Turn at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '20 PULLS' },
        { label: 'TIDE TURN AT 0:20' },
      ],
    },
  },
```

## B. Colours: `src/config/games/palette.ts`

In `GAME_PALETTES`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `/** Resolve a game's palette`):

```ts
  'net-haulers-neil-island': {
    accent: '#1F8A8A',
    accentHover: '#1B7979',
    accentSoft: 'rgba(31, 138, 138, 0.12)',
    accentBorder: 'rgba(31, 138, 138, 0.3)',
    accentGlow: 'rgba(31, 138, 138, 0.35)',
    secondary: '#E9C46A',
    ctaTint: '#CDEBEA',
  },
```

## C. Games page: `src/app/page.tsx`

In the `DEMO_VISIBLE_GAMES` array, add `'net-haulers-neil-island',` as the **last** item, before `] as const;`.

The heading on `/` counts the cards by itself ("The eleven" … "The fifteen"). Nothing else changes here.

## D. Background picture: `src/config/isotropy/intro-media.ts`

In `INTRO_MEDIA`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `/** The intro media for an activity`). There is no `video` line, on purpose.

```ts
  'net-haulers-neil-island': {
    poster: '/games/net-haulers-neil-island/net-haulers-neil-island-hero.png',
    posterAlt: 'A fishing crew hauling a rope on a beach at Neil Island.',
  },
```

## E. Instruction cards: `src/config/isotropy/instruction-deck.ts`

**E1.** Directly **above** the line `const DECKS: Record<string, TeachingDeck> = {`, add:

```ts
const NET_HAULERS_NEIL_ISLAND: TeachingDeck = {
  teach: [
    { id: 'pull', eyebrow: 'How it works', headline: 'Elbows back', detail: 'When the rope-loop glows, pull both elbows back past your sides.', motion: 'reach' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Arms forward, ready', detail: 'Stand or sit facing the camera, shoulders and arms in view.', motion: 'approach' },
    { id: 'reset', eyebrow: 'Then', headline: 'Reach to reset', detail: 'Reach forward again. A pull counts only when both parts are done.', motion: 'reach' },
    { id: 'tide', eyebrow: 'In the last stretch', headline: 'The Tide Turn', detail: 'At 0:20 the crew calls it. Eight quick heaves, each worth more.', motion: 'reach' },
  ],
  ...LENGTH_30,
  reads: 'How far your shoulders draw back, and how fully you reach forward again.',
};
```

**E2.** In `DECKS`, add `'net-haulers-neil-island': NET_HAULERS_NEIL_ISLAND,` as the **last** entry.

The file has a development check: the length card's headline must contain the activity's `durationSeconds`. The headline here is `30 seconds` (from `LENGTH_30`).

## F. Score card: `src/lib/isotropy/five-score-card.ts`

**F1.** Directly after the **last** `import type { RawGameData as … } from '@/games/…/types';` line, add:

```ts
import { computeNetHaulersScore } from '@/games/net-haulers-neil-island/scoring';
import type { RawGameData as NetHaulersRaw } from '@/games/net-haulers-neil-island/types';
```

**F2.** In `ADAPTERS`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `function num(`):

```ts
  'net-haulers-neil-island': {
    eventNoun: 'pulls',
    score: (raw, age) => computeNetHaulersScore(raw as unknown as NetHaulersRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as NetHaulersRaw;
      const fix = r.pullsMissedOrIncomplete > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanPullsCompleted} clean pulls`,
        stat: { value: String(r.tideTurnHeavesCompleted), label: 'Tide Turn', note: fix ? 'Some pulls unfinished' : 'Full pulls', tone: tone(fix) },
        tip: fix ? 'Finish each pull with a full reach forward.' : 'Squeeze the shoulder blades as the elbows go back.',
      };
    },
  },
```

## G. Detailed report: `src/lib/isotropy/five-report-model.ts`

**G1.** In `FIVE_REPORT_ENTRIES`, add this entry as the **last** entry, directly before the `});` that closes it (just above `export interface MeasuredRow`):

```ts
  'net-haulers-neil-island': {
    ht: ['Shoulder', 'Back', 'Upper Arm'],
    responseOnly: false,
    reads: 'How far your shoulders draw the elbows back, and how fully your arms reach forward to reset.',
  },
```

**G2.** In `measuredRowsFor`, add this case directly **above** `default:`:

```ts
    case 'net-haulers-neil-island':
      return [
        { label: 'Clean pulls', value: `${n(raw, 'cleanPullsCompleted')} of 20` },
        { label: 'Tide Turn heaves', value: `${n(raw, 'tideTurnHeavesCompleted')} of 8` },
        { label: 'Missed or unfinished', value: String(n(raw, 'pullsMissedOrIncomplete')) },
        { label: 'Shell beads', value: `${n(raw, 'shellBeadsCollected')} of 4` },
      ];
```

## H. Engine: pause support and the new HUD

Three files. Do not change scoring, cue timing, thresholds, calibration or `rawData`. **The final `rawData` must be identical to today's.**

### H1. `src/games/net-haulers-neil-island/types.ts`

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

### H2. `src/games/net-haulers-neil-island/activity.ts`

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
   - line ~331: `const now = performance.now();`
   - line ~424: `startTime = performance.now();`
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
           countValue: cleanPullsCompleted,
           countTotal: GAME.BASE_PULL_COUNT,
           streakLit: cleanStreak % GAME.STREAK_WINDOW,
           streakSize: GAME.STREAK_WINDOW,
           bonusCount: shellBeadsCollected,
     ```
   - In the call inside `startGame`:
     ```ts
           remainingMs: GAME.DURATION_MS,
           countValue: 0,
           countTotal: GAME.BASE_PULL_COUNT,
           streakLit: 0,
           streakSize: GAME.STREAK_WINDOW,
           bonusCount: 0,
     ```

### H3. `src/components/games/net-haulers-neil-island/game-layer.tsx`

1. **Imports:**
   - Delete `import { Shell } from 'lucide-react';`. The HUD that used it is replaced below.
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
4. **HUD:** replace the whole `{showHUD && ( … )}` block (there is exactly one) with the block below. The small gold label under the HUD replaces today's `tideTurnActive` banner.
   ```tsx
         {showHUD && (
           <>
             <ActivityHud
               remainMs={hud.remainingMs}
               durationMs={30000}
               phase={{ label: 'Streak', count: hud.streakSize, lit: hud.streakLit }}
               score={null}
               tally={{ value: hud.countValue, total: hud.countTotal, label: 'pulls' }}
               chips={[{ id: 'bonus', count: hud.bonusCount, label: 'Shell bead', tone: 'gain' }]}
               paused={false}
               scoreRightCss={HUD_SCORE_RIGHT_CSS}
               row2TopCss={HUD_ROW2_TOP_CSS}
               belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
             />
             {hud.tideTurnActive && (
               <p
                 className="absolute left-1/2 -translate-x-1/2 z-20 text-[13px] font-black uppercase tracking-widest pointer-events-none"
                 style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 44}px + env(safe-area-inset-top, 0px))`, color: 'var(--gold)' }}
               >
                 Tide Turn
               </p>
             )}
           </>
         )}
   ```
   Leave everything else in this file as it is: video, canvas, mirroring, `init()`, `finishGame()`, the `CalibrationOverlay` usage and the pose-lost pill.

## I. Check

```bash
npx tsc --noEmit
grep -n "performance.now()" src/games/net-haulers-neil-island/activity.ts
grep -c "'net-haulers-neil-island'" src/config/games/palette.ts src/app/page.tsx src/config/isotropy/intro-media.ts src/config/isotropy/instruction-deck.ts src/lib/isotropy/five-score-card.ts src/lib/isotropy/five-report-model.ts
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

1. `/` shows a card for **The Net-Haulers of Neil Island** under **Flexibility**.
2. The card opens the poster, which shows the photo copied in step 0. The poster's button goes straight to the glass card (or to the instruction cards if age, gender and today's pain answer are already known). There is no briefing screen and no intro film.
3. The instruction cards show the four cards from step E, then the length card, then the "What we read" card.
4. Camera → the activity's own calibration → the round.
   - The HUD shows a ring timer, streak dots, a `pulls` count and a bonus chip once one is earned.
   - When the special round starts, a small gold **Tide Turn** label appears under the HUD.
   - **Pause**, **Resume**, **Read the instructions again** and **Exit** work. Walking out of frame for 5 s pauses the round.
5. At the end, the score card shows the score, Muscle Age and one takeaway. **View Detailed Report** opens the dark report.
   - "The Net-Haulers of Neil Island · complete" is at the top.
   - "What we measured" shows the rows from step G2.
   - The body map lights the regions from step G1.
6. A run with no movement shows **"No reading taken"** (score card) and "This session did not produce a valid reading" (report), never a score of 0.

## Report

For each of the steps A–H: "changed" or "already done". Then the `tsc` result and both grep outputs. Say whether the photo was copied (step 0).

---

**For Govind / clinical review:** the body regions (`ht`), the "What this reads" sentence, the takeaway tips and the instruction-card wording for this activity are proposals written from its own config. They live in `five-report-model.ts`, `five-score-card.ts` and `instruction-deck.ts`, and can be corrected there without touching any screen.
