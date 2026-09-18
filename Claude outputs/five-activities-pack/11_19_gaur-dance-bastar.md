# Activity 19: The Gaur Dance of Bastar (`gaur-dance-bastar`): new flow, HUD and report

This prompt moves **The Gaur Dance of Bastar** onto the same flow, HUD, score card and report as activities 1–15:

```
poster → glass card (age · gender · pain) → instruction cards → camera → activity → score card → detailed report
```

It plays after The Yakshagana Count.

Every edit below was applied and type-checked on a copy of this code. This is mechanical work. Follow the steps in order.

## Rules

- You are in `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`.
- **`10_PREP_ACTIVITIES_16_20.md` must already be done** (once). To check: `grep -c "'kandi-bearers-kedarnath'" src/config/isotropy/five-activities.ts` must print `1`. If it prints `0`, stop and run `10_PREP_ACTIVITIES_16_20.md` first.
- Open **only** the files named in each step. Do not explore.
- Never edit the reference folder.
- Other activities may already have entries in the shared files (steps B–G). Always **add**; never remove or reorder existing entries.
- If an entry for `gaur-dance-bastar` already exists in a shared file, write "already done" for that step and move on.
- If a landmark is a few lines off, find it nearby and continue. Do not stop to ask.
- Do not commit or push.

## 0. Photo

The photo for this activity is on this computer, named after the activity:

`C:\Users\BILAL BUDDI\OneDrive\Pictures\images\The Gaur Dance of Bastar.png`

Copy it into the app's public folder under a web-safe name. Do not rename, move or change the original.

```bash
mkdir -p public/games/gaur-dance-bastar
cp "C:/Users/BILAL BUDDI/OneDrive/Pictures/images/The Gaur Dance of Bastar.png" "public/games/gaur-dance-bastar/gaur-dance-bastar-hero.png"
ls -l "public/games/gaur-dance-bastar/gaur-dance-bastar-hero.png"
```

- The `ls` must show the file (about 2.5 MB).
- If `cp` fails with "No such file", run `ls "C:/Users/BILAL BUDDI/OneDrive/Pictures/images/"`, pick the file whose name matches **The Gaur Dance of Bastar**, and copy that one to the same target. If OneDrive shows it as online-only, open the folder once in File Explorer so it downloads, then retry.
- This one photo is used on four screens: the poster (step A `heroImage`), the scene and level card (step A `sceneImage`, `cardImage`) and the background behind the glass card and instruction cards (step D `poster`). All four paths below already point at `/games/gaur-dance-bastar/gaur-dance-bastar-hero.png`.
- Do not create, download, resize or convert any image.

## A. Config: `src/config/games/gaur-dance-bastar.config.ts`

Directly **after** the line `isNewGame: true,`, add this block. Change nothing else in the file.

```ts
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/gaur-dance-bastar/gaur-dance-bastar-hero.png',
      hook:
        'The drums are rising and the horned headdresses are on. Kick each straight leg back and up to the glowing mark, lower it with control, and join the circle.',
      ctaLabel: 'Join the Circle',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/gaur-dance-bastar/gaur-dance-bastar-hero.png',
      sceneCaption: 'A night gathering in Bastar, dancers in bison-horn headdresses around the fire.',
      doTiles: ['KICK BACK AND UP', 'LOWER WITH CONTROL'],
      movementSentence:
        'Stand facing the camera, kick one straight leg back and up to the glowing mark, then lower it with control — the camera reads the kick, you never touch the phone.',
      outcomeLine: 'You get a Range of Motion score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/gaur-dance-bastar/gaur-dance-bastar-hero.png',
      storyLine: 'One night of dancing — twenty clean kicks, then the Festival Circle at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '20 KICKS' },
        { label: 'FESTIVAL CIRCLE AT 0:20' },
      ],
    },
  },
```

## B. Colours: `src/config/games/palette.ts`

In `GAME_PALETTES`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `/** Resolve a game's palette`):

```ts
  'gaur-dance-bastar': {
    accent: '#8C5A2B',
    accentHover: '#7B4F26',
    accentSoft: 'rgba(140, 90, 43, 0.12)',
    accentBorder: 'rgba(140, 90, 43, 0.3)',
    accentGlow: 'rgba(140, 90, 43, 0.35)',
    secondary: '#D9A441',
    ctaTint: '#E8D2BC',
  },
```

## C. Games page: `src/app/page.tsx`

In the `DEMO_VISIBLE_GAMES` array, add `'gaur-dance-bastar',` as the **last** item, before `] as const;`.

The heading on `/` counts the cards by itself ("The sixteen" … "The twenty"). Nothing else changes here.

## D. Background picture: `src/config/isotropy/intro-media.ts`

In `INTRO_MEDIA`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `/** The intro media for an activity`). There is no `video` line, on purpose.

```ts
  'gaur-dance-bastar': {
    poster: '/games/gaur-dance-bastar/gaur-dance-bastar-hero.png',
    posterAlt: 'Gaur dancers in bison-horn headdresses around a fire in Bastar.',
  },
```

## E. Instruction cards: `src/config/isotropy/instruction-deck.ts`

**E1.** Directly **above** the line `const DECKS: Record<string, TeachingDeck> = {`, add:

```ts
const GAUR_DANCE_BASTAR: TeachingDeck = {
  teach: [
    { id: 'kick', eyebrow: 'How it works', headline: 'Kick to the mark', detail: 'A mark glows behind one heel. Kick that leg straight back and up to meet it.', motion: 'kick' },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Facing the camera', detail: 'Hips, legs and shoulders in view. Keep a wall or chair within reach.', motion: 'approach' },
    { id: 'straight', eyebrow: 'Watch for this', headline: 'Knee stays straight', detail: 'A bent knee or a low kick does not count. Lower with control.', motion: 'kick' },
    { id: 'festival', eyebrow: 'In the last stretch', headline: 'The Festival Circle', detail: 'At 0:20 the drums pick up. Eight quick kicks, each worth more.', motion: 'kick' },
  ],
  ...LENGTH_30,
  reads: 'How far your straight leg travels back and up.',
};
```

**E2.** In `DECKS`, add `'gaur-dance-bastar': GAUR_DANCE_BASTAR,` as the **last** entry.

The file has a development check: the length card's headline must contain the activity's `durationSeconds`. The headline here is `30 seconds` (from `LENGTH_30`).

## F. Score card: `src/lib/isotropy/five-score-card.ts`

**F1.** Directly after the **last** `import type { RawGameData as … } from '@/games/…/types';` line, add:

```ts
import { computeGaurDanceScore } from '@/games/gaur-dance-bastar/scoring';
import type { RawGameData as GaurRaw } from '@/games/gaur-dance-bastar/types';
```

**F2.** In `ADAPTERS`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `function num(`):

```ts
  'gaur-dance-bastar': {
    eventNoun: 'kicks',
    score: (raw, age) => computeGaurDanceScore(raw as unknown as GaurRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as GaurRaw;
      const fix = r.kicksBentKneeOrLowHeight > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanKicksCompleted} clean kicks`,
        stat: { value: String(r.festivalCircleKicksCompleted), label: 'Festival Circle', note: fix ? 'Some bent or low' : 'Straight and high', tone: tone(fix) },
        tip: fix ? 'Lock the knee straight before the leg goes back.' : 'Keep the chest tall as the leg rises.',
      };
    },
  },
```

## G. Detailed report: `src/lib/isotropy/five-report-model.ts`

**G1.** In `FIVE_REPORT_ENTRIES`, add this entry as the **last** entry, directly before the `});` that closes it (just above `export interface MeasuredRow`):

```ts
  'gaur-dance-bastar': {
    ht: ['Hip & Glutes', 'Thigh', 'Back'],
    responseOnly: false,
    reads: 'How far your straight leg extends back and up from the hip, and how well you control it on the way down.',
  },
```

**G2.** In `measuredRowsFor`, add this case directly **above** `default:`:

```ts
    case 'gaur-dance-bastar':
      return [
        { label: 'Clean kicks', value: `${n(raw, 'cleanKicksCompleted')} of 20` },
        { label: 'Festival Circle kicks', value: `${n(raw, 'festivalCircleKicksCompleted')} of 8` },
        { label: 'Bent-knee or low kicks', value: String(n(raw, 'kicksBentKneeOrLowHeight')) },
        { label: 'Feather beads', value: `${n(raw, 'featherBeadsCollected')} of 4` },
      ];
```

## H. Engine: pause support and the new HUD

Three files. Do not change scoring, cue timing, thresholds, calibration or `rawData`. **The final `rawData` must be identical to today's.**

### H1. `src/games/gaur-dance-bastar/types.ts`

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

### H2. `src/games/gaur-dance-bastar/activity.ts`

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
   - line ~380: `const now = performance.now();`
   - line ~491: `startTime = performance.now();`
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
           countValue: cleanKicksCompleted,
           countTotal: GAME.BASE_KICK_COUNT,
           streakLit: cleanStreak % GAME.STREAK_WINDOW,
           streakSize: GAME.STREAK_WINDOW,
           bonusCount: featherBeadsCollected,
     ```
   - In the call inside `startGame`:
     ```ts
           remainingMs: GAME.DURATION_MS,
           countValue: 0,
           countTotal: GAME.BASE_KICK_COUNT,
           streakLit: 0,
           streakSize: GAME.STREAK_WINDOW,
           bonusCount: 0,
     ```

### H3. `src/components/games/gaur-dance-bastar/game-layer.tsx`

1. **Imports:**
   - Delete `import { Feather } from 'lucide-react';`. The HUD that used it is replaced below.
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
4. **HUD:** replace the whole `{showHUD && ( … )}` block (there is exactly one) with the block below. The small gold label under the HUD replaces today's `festivalCircleActive` banner.
   ```tsx
         {showHUD && (
           <>
             <ActivityHud
               remainMs={hud.remainingMs}
               durationMs={30000}
               phase={{ label: 'Streak', count: hud.streakSize, lit: hud.streakLit }}
               score={null}
               tally={{ value: hud.countValue, total: hud.countTotal, label: 'kicks' }}
               chips={[{ id: 'bonus', count: hud.bonusCount, label: 'Feather bead', tone: 'gain' }]}
               paused={false}
               scoreRightCss={HUD_SCORE_RIGHT_CSS}
               row2TopCss={HUD_ROW2_TOP_CSS}
               belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
             />
             {hud.festivalCircleActive && (
               <p
                 className="absolute left-1/2 -translate-x-1/2 z-20 text-[13px] font-black uppercase tracking-widest pointer-events-none"
                 style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 44}px + env(safe-area-inset-top, 0px))`, color: 'var(--gold)' }}
               >
                 Festival Circle
               </p>
             )}
           </>
         )}
   ```
   Leave everything else in this file as it is: video, canvas, mirroring, `init()`, `finishGame()`, the `CalibrationOverlay` usage and the pose-lost pill.

## I. Check

```bash
npx tsc --noEmit
grep -n "performance.now()" src/games/gaur-dance-bastar/activity.ts
grep -c "'gaur-dance-bastar'" src/config/games/palette.ts src/app/page.tsx src/config/isotropy/intro-media.ts src/config/isotropy/instruction-deck.ts src/lib/isotropy/five-score-card.ts src/lib/isotropy/five-report-model.ts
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

1. `/` shows a card for **The Gaur Dance of Bastar** under **Flexibility**.
2. The card opens the poster, which shows the photo copied in step 0. The poster's button goes straight to the glass card (or to the instruction cards if age, gender and today's pain answer are already known). There is no briefing screen and no intro film.
3. The instruction cards show the four cards from step E, then the length card, then the "What we read" card.
4. Camera → the activity's own calibration → the round.
   - The HUD shows a ring timer, streak dots, a `kicks` count and a bonus chip once one is earned.
   - When the special round starts, a small gold **Festival Circle** label appears under the HUD.
   - **Pause**, **Resume**, **Read the instructions again** and **Exit** work. Walking out of frame for 5 s pauses the round.
5. At the end, the score card shows the score, Muscle Age and one takeaway. **View Detailed Report** opens the dark report.
   - "The Gaur Dance of Bastar · complete" is at the top.
   - "What we measured" shows the rows from step G2.
   - The body map lights the regions from step G1.
6. A run with no movement shows **"No reading taken"** (score card) and "This session did not produce a valid reading" (report), never a score of 0.

## Report

For each of the steps A–H: "changed" or "already done". Then the `tsc` result and both grep outputs. Say whether the photo was copied (step 0).

---

**For Govind / clinical review:** the body regions (`ht`), the "What this reads" sentence, the takeaway tips and the instruction-card wording for this activity are proposals written from its own config. They live in `five-report-model.ts`, `five-score-card.ts` and `instruction-deck.ts`, and can be corrected there without touching any screen.
