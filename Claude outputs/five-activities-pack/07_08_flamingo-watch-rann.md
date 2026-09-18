# Activity 8: The Flamingo Watch of the Rann (`flamingo-watch-rann`): new flow, HUD and report

This prompt moves **The Flamingo Watch of the Rann** onto the same flow, HUD, score card and report as activities 1–5:

```
poster → glass card (age · gender · pain) → instruction cards → camera → activity → score card → detailed report
```

It plays after The Sonmarg Snow Signal.

Every edit below was applied and type-checked on a copy of this code. This is mechanical work. Follow the steps in order.

## Rules

- You are in `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`.
- **Run `06_PREP_NEXT_FIVE.md` first** (once, before any activity 6–10). To check: `grep -c sideCount src/lib/isotropy/five-report-model.ts` must print a number above 0.
- Open **only** the files named in each step. Do not explore.
- Never edit the reference folder.
- Other activities may already have entries in the shared files (steps B–G). Always **add**; never remove or reorder existing entries.
- If an entry for `flamingo-watch-rann` already exists in a shared file, write "already done" for that step and move on.
- If a landmark is a few lines off, find it nearby and continue. Do not stop to ask.
- Do not commit or push.

## 0. Photo

The photo for this activity is on this computer, named after the activity:

`C:\Users\BILAL BUDDI\OneDrive\Pictures\images\The Flamingo Watch of the Rann.png`

Copy it into the app's public folder under a web-safe name. Do not rename, move or change the original.

```bash
mkdir -p public/games/flamingo-watch-rann
cp "C:/Users/BILAL BUDDI/OneDrive/Pictures/images/The Flamingo Watch of the Rann.png" "public/games/flamingo-watch-rann/flamingo-watch-rann-hero.png"
ls -l "public/games/flamingo-watch-rann/flamingo-watch-rann-hero.png"
```

- The `ls` must show the file (about 2.4 MB).
- If `cp` fails with "No such file", run `ls "C:/Users/BILAL BUDDI/OneDrive/Pictures/images/"`, pick the file whose name matches **The Flamingo Watch of the Rann**, and copy that one to the same target. If OneDrive shows it as online-only, open the folder once in File Explorer so it downloads, then retry.
- This one photo is used on four screens: the poster (step A `heroImage`), the scene and level card (step A `sceneImage`, `cardImage`) and the background behind the glass card and instruction cards (step D `poster`). All four paths below already point at `/games/flamingo-watch-rann/flamingo-watch-rann-hero.png`.
- Do not create, download, resize or convert any image.

## A. Config: `src/config/games/flamingo-watch-rann.config.ts`

Directly **after** the line `isNewGame: true,`, add this block. Change nothing else in the file.

```ts
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/flamingo-watch-rann/flamingo-watch-rann-hero.png',
      hook:
        'Pink wings fill the white salt flats. Stand on one leg, hinge low to read the water, rise without a sound — and never put the second foot down.',
      ctaLabel: 'Start the Watch',
    },
    briefing: {
      runLabel: 'ONE RUN · 20 SECONDS',
      sceneImage: '/games/flamingo-watch-rann/flamingo-watch-rann-hero.png',
      sceneCaption: 'The salt flats of the Rann at first light, flamingos wading in the shallows.',
      doTiles: ['REACH THE SALT-MARK', 'KEEP THE FOOT UP'],
      movementSentence:
        'Balance on one leg, hinge from the hip to reach each glowing mark with your opposite hand, then rise — the camera reads the reach, you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/flamingo-watch-rann/flamingo-watch-rann-hero.png',
      storyLine: 'Two quiet watches — four salt-marks on the right leg, then four on the left.',
      tags: [
        { label: '20 SECONDS' },
        { label: '4 MARKS EACH LEG' },
        { label: 'RIGHT, THEN LEFT' },
      ],
    },
  },
```

## B. Colours: `src/config/games/palette.ts`

In `GAME_PALETTES`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `/** Resolve a game's palette`):

```ts
  'flamingo-watch-rann': {
    accent: '#E07A9A',
    accentHover: '#C56B88',
    accentSoft: 'rgba(224, 122, 154, 0.12)',
    accentBorder: 'rgba(224, 122, 154, 0.3)',
    accentGlow: 'rgba(224, 122, 154, 0.35)',
    secondary: '#F4EDE4',
    ctaTint: '#F7D3DE',
  },
```

## C. Games page: `src/app/page.tsx`

In the `DEMO_VISIBLE_GAMES` array, add `'flamingo-watch-rann',` as the **last** item, before `] as const;`.

The heading on `/` counts the cards by itself ("The six", "The seven" …). Nothing else changes here.

## D. Background picture: `src/config/isotropy/intro-media.ts`

In `INTRO_MEDIA`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `/** The intro media for an activity`). There is no `video` line, on purpose.

```ts
  'flamingo-watch-rann': {
    poster: '/games/flamingo-watch-rann/flamingo-watch-rann-hero.png',
    posterAlt: 'Flamingos wading across the white salt flats of the Rann.',
  },
```

## E. Instruction cards: `src/config/isotropy/instruction-deck.ts`

**E1.** Directly **above** the line `const DECKS: Record<string, TeachingDeck> = {`, add:

```ts
const FLAMINGO_WATCH_RANN: TeachingDeck = {
  teach: [
    { id: 'reach', eyebrow: 'How it works', headline: 'Hinge and reach', detail: 'On one leg, hinge from the hip and reach the glowing salt-mark with your opposite hand.', motion: 'reach' },
    { id: 'hold', eyebrow: 'Then', headline: 'Hold, then rise', detail: 'Hold the reach for a full second, then rise back up before the next mark.', motion: 'hold' },
    { id: 'foot', eyebrow: 'Watch for this', headline: 'Foot stays up', detail: 'Keep the lifted foot off the floor and the standing foot still. The marks wait for you.', motion: 'hold' },
    { id: 'switch', eyebrow: 'Halfway', headline: 'Then the other leg', detail: 'Right leg first. After a short break, the same on your left leg.', motion: 'clock' },
  ],
  lengthHeadline: '20 seconds',
  lengthDetail: 'Ten seconds on each leg. It starts on its own once you are in frame.',
  reads: 'How steady you stay on one leg while you hinge and reach.',
};
```

**E2.** In `DECKS`, add `'flamingo-watch-rann': FLAMINGO_WATCH_RANN,` as the **last** entry.

The file has a development check: the length card's headline must contain the activity's `durationSeconds`. The headline here is `20 seconds` (this activity's `durationSeconds` is 20).

## F. Score card: `src/lib/isotropy/five-score-card.ts`

**F1.** Directly after the **last** `import type { RawGameData as … } from '@/games/…/types';` line, add:

```ts
import { computeFlamingoWatchScore } from '@/games/flamingo-watch-rann/scoring';
import type { RawGameData as FlamingoRaw } from '@/games/flamingo-watch-rann/types';
```

**F2.** In `ADAPTERS`, add this entry as the **last** entry, directly before the `};` that closes the object (just above `function num(`):

```ts
  'flamingo-watch-rann': {
    eventNoun: 'marks',
    score: (raw, age) => computeFlamingoWatchScore(raw as unknown as FlamingoRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as FlamingoRaw;
      const marks = r.rightLeg.marksReached + r.leftLeg.marksReached;
      const footDowns = r.rightLeg.footDownFaults + r.leftLeg.footDownFaults;
      const fix = footDowns > 0;
      return {
        kind: 'reading',
        headline: `${marks} of 8 marks reached`,
        stat: { value: String(footDowns), label: 'Foot-downs', note: fix ? 'Lifted foot touched down' : 'Foot stayed up', tone: tone(fix) },
        tip: fix ? 'Reach only as far as you can with the foot still up.' : 'Hinge from the hip, not the low back.',
      };
    },
  },
```

## G. Detailed report: `src/lib/isotropy/five-report-model.ts`

**G1.** In `FIVE_REPORT_ENTRIES`, add this entry as the **last** entry, directly before the `});` that closes it (just above `export interface MeasuredRow`):

```ts
  'flamingo-watch-rann': {
    ht: ['Hip & Glutes', 'Lower Leg & Foot', 'Back'],
    responseOnly: false,
    reads: 'How steadily you stand on one leg while you hinge down to a mark and rise again, each leg on its own.',
    sidesNote: 'Your right leg and left leg are listed separately under What we measured.',
  },
```

**G2.** In `measuredRowsFor`, add this case directly **above** `default:`:

```ts
    case 'flamingo-watch-rann':
      return [
        { label: 'Right leg marks', value: `${sideCount(raw, 'rightLeg', 'marksReached')} of 4` },
        { label: 'Left leg marks', value: `${sideCount(raw, 'leftLeg', 'marksReached')} of 4` },
        {
          label: 'Foot-downs (right · left)',
          value: `${sideCount(raw, 'rightLeg', 'footDownFaults')} · ${sideCount(raw, 'leftLeg', 'footDownFaults')}`,
        },
        {
          label: 'Standing-foot shifts (right · left)',
          value: `${sideCount(raw, 'rightLeg', 'standingFootShiftFaults')} · ${sideCount(raw, 'leftLeg', 'standingFootShiftFaults')}`,
        },
      ];
```

## H. Engine: pause support and the new HUD

This activity is two 10-second leg watches (right, then left) with a short switch screen between them, so its engine is shaped differently from the others. Follow these steps exactly.

Three files. Do not change scoring, mark positions, fault logic, the leg switch, calibration or `rawData`. **The final `rawData` must be identical to today's.**

### H1. `src/games/flamingo-watch-rann/types.ts`

In `export interface HUDState`, add these fields at the end (keep `timerText`, `legLabel`, `marksText` and `feathersText`):

```ts
  /** Numbers for the shared ActivityHud. Additive — the text fields above are unchanged. */
  remainingMs: number;
  countValue: number;
  countTotal: number;
  streakLit: number;
  streakSize: number;
  bonusCount: number;
```

### H2. `src/games/flamingo-watch-rann/activity.ts`

1. **Audio import:** change
   ```ts
   import { sfxMarkAppear, sfxMarkReached, sfxLegComplete, sfxFootDownFault, speak } from './audio';
   ```
   to
   ```ts
   import { sfxMarkAppear, sfxMarkReached, sfxLegComplete, sfxFootDownFault, speak, cancelAllSpeech } from './audio';
   ```
2. **Pause import:** add this directly after the `} from './types';` line:
   ```ts
   import {
     FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
     type FramingState, type PausableActivity,
   } from '@/lib/game/pause-contract';
   ```
3. **Interface:** change `export interface ActivityEngine {` to `export interface ActivityEngine extends PausableActivity {`.
4. **Clock:** inside `createActivityEngine`, directly under `let _legStartTime = 0;`, add:
   ```ts
     const clock = new PausableClock();
     const framingProbe = new FramingProbe();
   ```
5. **Replace every `performance.now()` in this file with `clock.nowMs()`.** There are exactly 2 today:
   - line ~219: `const now = performance.now();`
   - line ~254: `_legStartTime = performance.now();`
6. **Frozen frames:** in `_onFrame`, directly after its guard line `if (!_running) return;`, insert:
   ```ts
       framingProbe.sample(performance.now(), !!lm && lm.length > 0);
       if (clock.isPaused()) return;
   ```
7. **Start of each leg:** inside `startLeg`, the line is now `_legStartTime = clock.nowMs();`.
   - Directly **before** it, add `clock.start();` and `framingProbe.reset();`, each on its own line.
   - Directly **after** it, add `registerPausableActivity(engine);`.
8. **Engine object:** change the final `return {` (the one that contains `startLeg(`) to `const engine: ActivityEngine = {`. After its closing `};`, add a new line `return engine;`. Inside the object, directly after the `getRawData() { … },` method, add:
   ```ts
       pause() {
         if (!_running) return;
         clock.pause();
         cancelAllSpeech();
       },

       resume() {
         if (!_running) return;
         clock.resume();
       },

       isPaused() {
         return clock.isPaused();
       },

       framing(): FramingState {
         return framingProbe.state(performance.now());
       },
   ```
9. **Unregister:** add `unregisterPausableActivity(engine);` directly after `_running = false;` in **both** `function _endLeg() {` and `stopLeg() {`. The engine registers again when the next leg starts, so the switch screen between legs is never paused by the absence timer.
10. **HUD numbers:** add fields to **both** `callbacks.onHUDUpdate({ … })` calls, directly after `feathersText: …,`.
    - In the call at the end of `_onFrame` (where `remaining` is already defined just above it):
      ```ts
            remainingMs: remaining,
            countValue: _legs[_legIdx].marksReached,
            countTotal: 4,
            streakLit: _legs[_legIdx].marksReached,
            streakSize: 4,
            bonusCount: _totalFeathers(),
      ```
    - In the call inside `startLeg`:
      ```ts
              remainingMs: GAME.LEG_DURATION_MS,
              countValue: 0,
              countTotal: 4,
              streakLit: 0,
              streakSize: 4,
              bonusCount: _totalFeathers(),
      ```

### H3. `src/components/games/flamingo-watch-rann/game-layer.tsx`

This file has no lucide import. Leave the leg-switch screen and its countdown exactly as they are.

1. **Import:** replace `import { CalibrationOverlay } from '@/components/games/calibration-overlay';` with:
   ```ts
   import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
   import ActivityHud from '@/components/games/shared/activity-hud';
   import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';
   ```
2. **Initial HUD state:** the `useState<HUDState>({ … })` object becomes:
   ```ts
     const [hud, setHud] = useState<HUDState>({
       timerText: '10s', legLabel: 'Right leg watch', marksText: '0 / 4', feathersText: '0/2',
       remainingMs: 10000, countValue: 0, countTotal: 4, streakLit: 0, streakSize: 4, bonusCount: 0,
     });
   ```
3. **Cleanup:** in the effect's cleanup `return () => {`, add `engines.activity?.stopLeg();` directly after `alive = false;`.
4. **HUD:** replace the whole `{showHUD && ( … )}` block (there is exactly one: timer, leg label and MARKS) with:
   ```tsx
         {showHUD && (
           <>
             <ActivityHud
               remainMs={hud.remainingMs}
               durationMs={10000}
               phase={{ label: hud.legLabel, count: hud.streakSize, lit: hud.streakLit }}
               score={null}
               tally={{ value: hud.countValue, total: hud.countTotal, label: 'marks' }}
               chips={[{ id: 'bonus', count: hud.bonusCount, label: 'Feather', tone: 'gain' }]}
               paused={false}
               scoreRightCss={HUD_SCORE_RIGHT_CSS}
               row2TopCss={HUD_ROW2_TOP_CSS}
               belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
             />
           </>
         )}
   ```
   The ring shows the current leg's 10 seconds. The dots show that leg's marks (4). The chip counts feathers across both legs.

## I. Check

```bash
npx tsc --noEmit
grep -n "performance.now()" src/games/flamingo-watch-rann/activity.ts
grep -c "'flamingo-watch-rann'" src/config/games/palette.ts src/app/page.tsx src/config/isotropy/intro-media.ts src/config/isotropy/instruction-deck.ts src/lib/isotropy/five-score-card.ts src/lib/isotropy/five-report-model.ts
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

1. `/` shows a card for **The Flamingo Watch of the Rann** under **Balance**.
2. The card opens the poster, which shows the photo copied in step 0. The poster's button goes straight to the glass card (or to the instruction cards if age, gender and today's pain answer are already known). There is no briefing screen and no intro film.
3. The instruction cards show the four cards from step E, then the length card, then the "What we read" card.
4. Camera → the activity's own calibration → the round.
   - The HUD shows a ring timer, streak dots, a `marks` count and a bonus chip once one is earned.
   - After the right leg, the switch screen still appears and counts down; the left leg then starts with a fresh 10-second ring.
   - Pausing during a leg freezes the ring. Resume continues the same leg.
   - **Pause**, **Resume**, **Read the instructions again** and **Exit** work. Walking out of frame for 5 s pauses the round.
5. At the end, the score card shows the score, Muscle Age and one takeaway. **View Detailed Report** opens the dark report.
   - "The Flamingo Watch of the Rann · complete" is at the top.
   - "What we measured" shows the rows from step G2.
   - The note under "What we measured" says **Left and right** (not "One combined reading").
   - The body map lights the regions from step G1.
6. A run with no movement shows **"No reading taken"** (score card) and "This session did not produce a valid reading" (report), never a score of 0.

## Report

For each of the steps A–H: "changed" or "already done". Then the `tsc` result and both grep outputs. Say whether the photo was copied (step 0).

---

**For Govind / clinical review:** the body regions (`ht`), the "What this reads" sentence, the takeaway tips and the instruction-card wording for this activity are proposals written from its own config. They live in `five-report-model.ts`, `five-score-card.ts` and `instruction-deck.ts`, and can be corrected there without touching any screen.
