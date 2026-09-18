# Step 1: Install the kit and wire up the games page and new flow

You are in the workspace `Kriya_ninja_move`. This is a mechanical install; everything is pre-written.

## Rules

- **Do not explore the repo, and do not open the reference folder.** Open only the files named below.
- The reference folder `C:\Users\BILAL BUDDI\Downloads\kriya_updated\kriya-v3-main` is read by the two scripts **only**. Never write there.
- Do not rewrite or "improve" any file from `Claude outputs/five-activities-pack/kit/`. Copy them as they are.
- If an exact text match below is not found, open only that file, make the equivalent edit, and continue.
- Do not commit or push.

## 1. Copy the kit (new files only; nothing existing is overwritten)

Run from the workspace root:

```bash
cp -rn "Claude outputs/five-activities-pack/kit/src/." src/
mkdir -p scripts
cp -n "Claude outputs/five-activities-pack/kit/scripts/"*.mjs scripts/
```

If `cp` is not available, use PowerShell `Copy-Item -Recurse` with the same sources and destinations.

## 2. Port the reference files and generate the CSS (two commands)

```bash
node scripts/port-isotropy-flow.mjs "C:/Users/BILAL BUDDI/Downloads/kriya_updated/kriya-v3-main"
node scripts/extract-isotropy-flow-css.mjs "C:/Users/BILAL BUDDI/Downloads/kriya_updated/kriya-v3-main/src/styles/isotropy/isotropy.css" src/styles/isotropy-flow.css
```

Expected output: `ported 36 files`, then `wrote src/styles/isotropy-flow.css: 393 top-level nodes …`. If the port script prints `EDIT FAILED`, paste its message in your report and stop. That is the only reason to stop.

## 3. Four small edits

**3a. `src/app/layout.tsx`:** directly under the line `import './globals.css';`, add:

```ts
import '@/styles/isotropy-flow.css';
import '@/styles/isotropy-flow-base.css';
```

**3b. `tailwind.config.ts`:** inside `theme.extend.colors`, add one entry. Change nothing else.

```ts
        iso: { bg: '#0D0F12', accent: '#9CC2E6' },
```

**3c. `src/app/page.tsx`:** keep the `DEMO_VISIBLE_GAMES` / `DEMO_GAME_CONFIGS` block exactly as it is.

- Replace the import `import { GameCatalog } from '@/components/move/game-catalog';` with:
  ```ts
  import FiveGamesScreen from '@/components/isotropy/screens/five-games';
  import { buildFiveGamesModel } from '@/lib/isotropy/five-games-model';
  ```
- Replace the whole `export default function LandingPage() { … }` with:
  ```tsx
  export default function LandingPage() {
    return <FiveGamesScreen model={buildFiveGamesModel(DEMO_GAME_CONFIGS)} />;
  }
  ```
- In the file's top comment, change "Movement Play" to "the Isotropy Games page (The five)".

**3d. `src/app/app/games/[gameId]/page.tsx`:**

- Under `import { GameShell } from '@/components/games/game-shell';`, add:
  ```ts
  import { IsotropyFlowShell } from '@/components/games/isotropy-flow/isotropy-flow-shell';
  ```
- Replace the last line `  return <GameShell config={config} />;` with:
  ```tsx
    if (config.usesIsotropySetup) {
      return <IsotropyFlowShell key={config.id} config={config} />;
    }
    return <GameShell config={config} />;
  ```

Do **not** touch `src/components/games/game-shell.tsx` or `src/lib/game/use-game-store.ts`.

## 4. Check

```bash
npx tsc --noEmit
```

- If `tsc` reports errors **only in files you did not touch in this step**, list them and stop. They existed before.
- If it reports errors in the kit or ported files, fix only the import path or the single line named in the error. Do not restructure anything.

## 5. Report (keep it short)

- Output of the two scripts.
- The 4 edits: done or not done.
- `tsc` result.
