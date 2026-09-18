# Step 4: Remove the briefing screen and the intro film screen (all five activities)

Goal: after the poster, the five activities go straight to the glass age, gender and pain card, as in the reference flow. Two screens must never appear:

1. **The briefing screen**: the scene image, "WHAT YOU DO", two tiles and a "Continue" button.
2. **The intro film screen**: "BALANCE · ONE RUN", the title and "Enter the game" with a countdown ring.

Also: the stand-in video with the white stick figures and "JUMP / SQUAT" must not play anywhere. The screens behind the glass card and the instruction cards show the activity's own hero image instead.

Target flow for all five:

```
poster  →  glass card (age · gender · pain)  →  instruction cards  →  camera  →  activity  →  score card  →  detailed report
```

If age, gender and today's pain answer are already known, the glass card is skipped and the poster goes straight to the instruction cards.

## Rules

- You are in `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`. Open **only** the 3 files named below.
- Some of these edits may already be in place. For each one, check first. If it is already done, write "already done" and move on. Do not redo or restructure it.
- Do not delete any file. `src/components/games/intro-layer.tsx` simply stays unused.
- Do not touch `src/components/games/game-shell.tsx`, the game engines, scoring, or any other activity.
- Do not commit or push.

## Edit 1: `src/components/games/isotropy-setup/poster-briefing-layer.tsx` (skip the briefing)

1. In `export interface PosterBriefingLayerProps`, there must be this optional prop, after `onContinue: () => void;`:
   ```ts
     /**
      * Skip the mission-brief screen: the poster's CTA calls `onContinue`
      * directly. Used by the isotropy flow, which follows the reference flow
      * (no briefing screen). Default false keeps the two-screen behaviour.
      */
     skipBriefing?: boolean;
   ```
2. The function signature must read:
   `export function PosterBriefingLayer({ config, palette, onContinue, skipBriefing = false }: PosterBriefingLayerProps) {`
3. On the **poster** screen, the `PillButton` that currently does `onClick={() => setStep('briefing')}` must become:
   `onClick={skipBriefing ? onContinue : () => setStep('briefing')}`

   Leave the briefing JSX in the file. The old game shell still uses it for other games.

## Edit 2: `src/components/games/isotropy-flow/isotropy-flow-shell.tsx` (remove the intro step)

Make the file match all of the following:

1. **No import** of `IntroLayer`. Delete the line `import IntroLayer from '@/components/games/intro-layer';` if it is present.
2. **Step type:** `'intro'` is not a member of `export type IsotropyFlowStep`. The members are exactly `'poster' | 'intake' | 'instructions' | 'camera' | 'playing' | 'score' | 'report'`.
3. **Handler:** the handler that decides between the glass card and the instruction cards is named `handleEnter` (rename it from `handleIntroEnter` if needed), with this body:
   ```ts
     const handleEnter = useCallback(() => {
       const known = useDemographicsStore.getState().demographics;
       const painFresh = getPainGateRecord()?.severity === 'none';
       if (known) setProfile({ age: known.age, gender: known.gender });
       setAskPain(!painFresh);
       setStep(known && painFresh ? 'instructions' : 'intake');
     }, []);
   ```
4. **Poster step:** the `if (step === 'poster')` branch renders:
   ```tsx
           <PosterBriefingLayer
             config={config}
             palette={getGamePalette(config.id)}
             onContinue={handleEnter}
             skipBriefing
           />
   ```
5. **No intro branch:** delete the whole `if (step === 'intro') { … }` block, if present.
6. **Top comment:** replace the two lines about `poster (PosterBriefingLayer, unchanged)` and `→ intro film loop + "Enter the game"…` with:
   ```
    *   poster (PosterBriefingLayer's first screen only — the mission-brief
    *           screen and the intro film screen are not part of this flow)
   ```

## Edit 3: `src/config/isotropy/intro-media.ts` (no stand-in video anywhere)

In `INTRO_MEDIA`, delete the line `video: PLACEHOLDER_INTRO_VIDEO,` from **all five** entries. There are 5 lines. Keep `poster` and `posterAlt`, and keep the `PLACEHOLDER_INTRO_VIDEO` export itself.

Update the file's `PLACEHOLDER:` comment to:

```
 * No films exist yet for these five, so no `video` is set: the screens behind
 * the glass card and the instruction cards show the activity's hero image.
 * When a real film arrives, add `video: '/media/…mp4'` to that activity only.
```

The shared backdrop draws no `<video>` element when `video` is missing, so nothing else needs to change.

## Check

Run these from the workspace root:

```bash
npx tsc --noEmit
grep -n "IntroLayer\|'intro'" src/components/games/isotropy-flow/isotropy-flow-shell.tsx
grep -c "video: PLACEHOLDER_INTRO_VIDEO" src/config/isotropy/intro-media.ts
```

Expected:

- `tsc` is clean.
- The first grep prints **nothing**.
- The second grep prints **0**.

Then clear the old build so the browser cannot show stale screens:

```bash
rm -rf .next
npm run dev
```

In the browser, open `/app/games/nagada-duel` and press **Ctrl + Shift + R**.

- Tapping the poster's button must open the glass card, with no briefing and no intro film.
- The background behind the glass card must be the activity's own picture, not the stick-figure video.

Repeat for `living-root-bridge`, `mallakhamb-pole`, `kabaddi-raiders-haryana` and `bhangra-kickback`.

## Report

For each of the 3 edits, report "changed" or "already done". Then give the `tsc` result and the two grep outputs.
