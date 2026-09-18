# Step 5: Detailed report in the reference (Isotropy) design, for all five activities

**Why:** today "View Detailed Report" on the five activities opens the old 5-section report (`GameReportV6`: Tailwind cards and charts). The reference activities open the Isotropy result screen (`kriya-v3-main/src/components/isotropy/screens/report.tsx`). This step switches the five activities to that design.

The new screen shows, top to bottom:

1. Top bar: ← Home · Try again
2. "<Activity> · complete"
3. The Muscle Age dial card, with the six directions
4. The verdict line: "Your balance moves like 38. You are 35." plus the band word (Strong, Good, Fair or Needs work)
5. **What we measured**: the engine's own counts
6. **One combined reading** note
7. **Where it landed**: the body map
8. **What this reads**
9. **Your line**: the first-reading state
10. **Do this next**: "Retest in 7 days", plus cards for the other four activities
11. **One direction of six**
12. Wellness note and health disclaimer
13. A **Next: <activity>** button (or **All activities** after the last one)

Every file is pre-written and type-checked. This is a mechanical install.

## Rules

- You are in `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`.
- Do not explore. Open only the one file named in step 3.
- The reference folder is read by the scripts **only**. Never write there.
- Do not rewrite the pack's files. Copy them as they are.
- Do not delete the old report files (`report-view.tsx`, `report-adapter.ts`, `GameReportV6.tsx`). They simply stop being used by these five.
- Do not touch the game engines, scoring or any other activity.
- Do not commit or push.

## 1. Copy the new files

The first two commands add new files. The third **replaces** the CSS generator script with its updated version.

```bash
cp -n "Claude outputs/five-activities-pack/kit/src/lib/isotropy/five-report-model.ts" src/lib/isotropy/
cp -n "Claude outputs/five-activities-pack/kit/src/components/isotropy/screens/five-report.tsx" src/components/isotropy/screens/
cp "Claude outputs/five-activities-pack/kit/scripts/extract-isotropy-flow-css.mjs" "Claude outputs/five-activities-pack/kit/scripts/port-isotropy-report.mjs" scripts/
```

## 2. Port the report pieces and regenerate the CSS

```bash
node scripts/port-isotropy-report.mjs "C:/Users/BILAL BUDDI/Downloads/kriya_updated/kriya-v3-main"
node scripts/extract-isotropy-flow-css.mjs "C:/Users/BILAL BUDDI/Downloads/kriya_updated/kriya-v3-main/src/styles/isotropy/isotropy.css" src/styles/isotropy-flow.css
```

Expected output:

- `ported 5 report files`
- `wrote src/styles/isotropy-flow.css: 555 top-level nodes …`

The first command adds these files: `muscle-age-card.tsx`, `mini-heat-map.tsx`, `trend-line.tsx` and `body-silhouette.tsx` (all in `src/components/isotropy/`), plus `src/config/isotropy/body-geometry.ts`.

## 3. One edit: `src/components/games/isotropy-flow/isotropy-flow-shell.tsx`

**3a. Imports.** Directly under the line
`import { ABSENCE_IDLE, stepAbsence, type AbsenceState } from '@/lib/game/absence-pause';`
add:

```ts
import FiveReportScreen from '@/components/isotropy/screens/five-report';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
```

**3b. The report branch.** Find the block that starts with

```tsx
  if ((step === 'score' || step === 'report') && result && profile && components?.ReportView) {
```

and ends just before the final `return ( <Frame> … Loading {config.name}… </Frame> );`. Replace that whole block with:

```tsx
  if ((step === 'score' || step === 'report') && result && profile) {
    const inputs = scoreCardInputsFor(config, result.rawData, profile.age);
    return (
      <FiveReportScreen
        config={config}
        allConfigs={VISIBLE_GAME_CONFIGS}
        age={profile.age}
        score={inputs?.score ?? null}
        musculage={inputs?.muscleAge ?? null}
        rows={measuredRowsFor(config.id, result.rawData)}
        onRetake={handleRetake}
        onHome={handleExit}
        next={next}
        onNext={handleNext}
      />
    );
  }
```

`scoreCardInputsFor`, `VISIBLE_GAME_CONFIGS`, `handleRetake`, `handleExit`, `handleNext` and `next` already exist in this file. Change nothing else.

After this edit, `components.ReportView` is no longer used in this file. If lint flags `components` as unused, leave it: `components.GameLayer` still uses it.

## 4. Check

```bash
npx tsc --noEmit
grep -n "ReportView" src/components/games/isotropy-flow/isotropy-flow-shell.tsx
```

- `tsc` must be clean.
- The grep must print **nothing**.

Then clear the old build and start the dev server:

```bash
rm -rf .next
npm run dev
```

Perform one activity (for example `/app/games/living-root-bridge`), then tap **View Detailed Report** on the score card. Confirm:

- The page is the dark Isotropy result screen: "The Living Root Bridge · complete", the Muscle Age dial, the verdict line, "What we measured", the body map, "Your line", "Do this next" with the other four activities, and "One direction of six".
- The Nagada Duel's body map says it colours no region. It is a reflex reading.
- A run with no movement shows "This session did not produce a valid reading", with no score row and no band word.
- **Try again** starts the same activity; **Home** goes to `/`; the bottom button goes to the next activity.
- It fits a 375 px-wide screen with no sideways scrolling.

## Report

Output of the two scripts, the edit (done or not done), the `tsc` result and the grep output.

---

**For Govind / clinical review:** the body regions on the map and the "What this reads" sentences for the five activities are proposals, written from each activity's own config. They live in one place, `src/lib/isotropy/five-report-model.ts` (`FIVE_REPORT_ENTRIES`), so a reviewer can correct them without touching any screen.
