# Step 2: Pause support and new HUD for **The Kabaddi Raiders of Haryana** (`kabaddi-raiders-haryana`)

This is a mechanical edit to 3 files. The same recipe was applied and type-checked on a copy of this code.

## Rules

- Open **only** these 3 files:
  - `src/games/kabaddi-raiders-haryana/types.ts`
  - `src/games/kabaddi-raiders-haryana/activity.ts`
  - `src/components/games/kabaddi-raiders-haryana/game-layer.tsx`
- Do not change scoring, cue or hold logic, thresholds, calibration or `rawData`. **The final `rawData` must be identical to today's.**
- Do not explore other files. Every import below already exists (installed in step 1).
- If a landmark is a few lines off, find it in the same function and continue. Do not stop to ask.
- Do not commit or push.

## A. `src/games/kabaddi-raiders-haryana/types.ts`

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

## B. `src/games/kabaddi-raiders-haryana/activity.ts`

1. **Import:** add this after the `} from './types';` import:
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
4. **Replace every `performance.now()` in this file with `clock.nowMs()`.** There are exactly 2 today: line ~429 `const now = performance.now();` (first line of `_onFrame`) and line ~543 `startTime = performance.now();` (in `startGame`).
5. **Frozen frames:** at the top of `_onFrame`, directly after its first line `if (!running || !cal) return;`, insert:
   ```ts
       framingProbe.sample(performance.now(), !!lm && lm.length > 0);
       if (clock.isPaused()) return;
   ```
6. **Start:** inside `startGame`, the line is now `startTime = clock.nowMs();`.
   - Directly **before** it, add `clock.start();` and `framingProbe.reset();`.
   - Directly **after** it, add `registerPausableActivity(engine);`.
7. **Engine object:** change the final `return {` (the one that contains `startGame(`) to `const engine: ActivityEngine = {`. After its closing `};`, add a new line `return engine;`. Inside the object, after the `getRawData() { … },` method, add:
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
9. **HUD numbers:** add fields to **both** `callbacks.onHUDUpdate({ … })` calls, after the existing fields.
   - In the call at the end of `_onFrame`:
     ```ts
           remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
           countValue: cleanTucksCompleted,
           countTotal: GAME.BASE_TUCK_COUNT,
           streakLit: cleanStreak % GAME.STREAK_WINDOW,
           streakSize: GAME.STREAK_WINDOW,
           bonusCount: raidPointsCollected,
     ```
   - In the call inside `startGame`:
     ```ts
           remainingMs: GAME.DURATION_MS,
           countValue: 0,
           countTotal: GAME.BASE_TUCK_COUNT,
           streakLit: 0,
           streakSize: GAME.STREAK_WINDOW,
           bonusCount: 0,
     ```

## C. `src/components/games/kabaddi-raiders-haryana/game-layer.tsx`

1. **Imports:**
   - Delete `import { Circle } from 'lucide-react';`. The HUD that used it is replaced below.
   - Replace `import { CalibrationOverlay } from '@/components/games/calibration-overlay';` with:
     ```ts
     import { CalibrationOverlay } from '@/components/games/shared/calibration-overlay-iso';
     import ActivityHud from '@/components/games/shared/activity-hud';
     import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';
     ```
2. **Initial HUD state:** in the `useState<HUDState>({ … })` object, after the existing fields, add:
   ```ts
       remainingMs: 30000, countValue: 0, countTotal: 8, streakLit: 0, streakSize: 5, bonusCount: 0,
   ```
3. **Cleanup:** in the effect's cleanup `return () => {`, add `engines.activity?.stop();` directly after `alive = false;`.
4. **HUD:** replace the whole `{showHUD && ( … )}` block (there is exactly one) with:
   ```tsx
         {showHUD && (
           <>
             <ActivityHud
               remainMs={hud.remainingMs}
               durationMs={30000}
               phase={{ label: 'Streak', count: hud.streakSize, lit: hud.streakLit }}
               score={null}
               tally={{ value: hud.countValue, total: hud.countTotal, label: 'tucks' }}
               chips={[{ id: 'bonus', count: hud.bonusCount, label: 'Raid point', tone: 'gain' }]}
               paused={false}
               scoreRightCss={HUD_SCORE_RIGHT_CSS}
               row2TopCss={HUD_ROW2_TOP_CSS}
               belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
             />
             {hud.finalRaidActive && (
               <p
                 className="absolute left-1/2 -translate-x-1/2 z-20 text-[13px] font-black uppercase tracking-widest pointer-events-none"
                 style={{ top: `calc(${HUD_BELOW_MESSAGE_PX + 44}px + env(safe-area-inset-top, 0px))`, color: 'var(--gold)' }}
               >
                 Final Raid
               </p>
             )}
           </>
         )}
   ```
   Leave everything else in this file as it is: video, canvas, mirroring, `init()`, `finishGame()`, the `CalibrationOverlay` usage and the pose-lost pill.

## D. Check

```bash
npx tsc --noEmit
grep -n "performance.now()" src/games/kabaddi-raiders-haryana/activity.ts
```

- `tsc` must be clean.
- The grep must show exactly **2** lines: the `framingProbe.sample(…)` line and the `framingProbe.state(…)` line.

## Report

The 3 files changed, the `tsc` result and the grep output. Nothing else.
