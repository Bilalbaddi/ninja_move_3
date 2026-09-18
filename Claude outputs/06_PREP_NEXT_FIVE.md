# Step 6: Prepare for activities 6–10 (run once, before any `07_…` prompt)

Three small edits to files the kit already installed. After this step:

- The detailed report can say "Left and right" for activities that read each side on its own (The Flamingo Watch of the Rann and The Pugmark Trail).
- The report has two small helpers for per-side numbers.
- Activities play in the numbered order 1 → 10. Without this, activities 6–10 would be mixed in among the first five, because they share `sortOrder` 20 with The Living Root Bridge.

Every edit was applied and type-checked on a copy of this code.

## Rules

- You are in `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`.
- Open **only** the 3 files named below.
- If an edit is already in place, write "already done" and move on.
- Do not touch any activity, engine or config.
- Do not commit or push.

## Edit 1: `src/lib/isotropy/five-report-model.ts`

**1a.** In `export interface FiveReportEntry { … }`, add this field after `reads: string;` (before the closing `}`):

```ts
  /**
   * For activities that DO read left and right separately: the note shown in
   * place of "One combined reading". Absent = the combined-reading note.
   */
  sidesNote?: string;
```

**1b.** Directly **after** the whole `function n(raw: Record<string, unknown>, key: string): number { … }` function, add:

```ts
/**
 * A number inside a nested per-side object of rawData, or 0.
 *
 * @param raw The run's rawData.
 * @param part The nested object's key, e.g. `rightLeg` or `leftSide`.
 * @param key The number's key inside that object.
 */
export function sideCount(raw: Record<string, unknown>, part: string, key: string): number {
  const v = raw[part];
  return v !== null && typeof v === 'object' ? n(v as Record<string, unknown>, key) : 0;
}

/**
 * A true/false flag inside a nested per-side object of rawData (false when absent).
 *
 * @param raw The run's rawData.
 * @param part The nested object's key, e.g. `leftSide`.
 * @param key The flag's key inside that object.
 */
export function sideFlag(raw: Record<string, unknown>, part: string, key: string): boolean {
  const v = raw[part];
  return v !== null && typeof v === 'object' && (v as Record<string, unknown>)[key] === true;
}
```

## Edit 2: `src/components/isotropy/screens/five-report.tsx`

**2a.** Replace the import line

```ts
import { FIVE_REPORT_ENTRIES, SIX_DIRECTIONS, type MeasuredRow } from '@/lib/isotropy/five-report-model';
```

with

```ts
import { FIVE_REPORT_ENTRIES, SIX_DIRECTIONS, type FiveReportEntry, type MeasuredRow } from '@/lib/isotropy/five-report-model';
```

**2b.** Replace

```tsx
  const entry = FIVE_REPORT_ENTRIES[config.id] ?? { ht: [], responseOnly: false, reads: '' };
```

with

```tsx
  const entry: FiveReportEntry = FIVE_REPORT_ENTRIES[config.id] ?? { ht: [], responseOnly: false, reads: '' };
```

**2c.** Replace this block:

```tsx
        {/* 3 · sides — none of the five scores left and right separately */}
        <div className="note">
          <b>One combined reading.</b> This activity does not separate sides. To see left against right,
          try one that does.
        </div>
```

with:

```tsx
        {/* 3 · sides — combined, unless the activity reads each side on its own */}
        {entry.sidesNote ? (
          <div className="note">
            <b>Left and right.</b> {entry.sidesNote}
          </div>
        ) : (
          <div className="note">
            <b>One combined reading.</b> This activity does not separate sides. To see left against right,
            try one that does.
          </div>
        )}
```

## Edit 3: `src/config/isotropy/five-activities.ts`

**3a.** Directly **above** the comment that starts `/**` / ` * The isotropy-flow activities in play order (by \`sortOrder\`).`, add:

```ts
/**
 * The order the activities are played in (the product's numbering, 1–10).
 * An isotropy-flow activity missing from this list plays after these, by
 * `sortOrder`.
 */
export const PLAY_ORDER: readonly string[] = Object.freeze([
  'nagada-duel',
  'living-root-bridge',
  'mallakhamb-pole',
  'kabaddi-raiders-haryana',
  'bhangra-kickback',
  'ghat-akhada',
  'sonmarg-snow-signal',
  'flamingo-watch-rann',
  'pugmark-trail',
  'konark-wheel',
]);

function playRank(id: string): number {
  const i = PLAY_ORDER.indexOf(id);
  return i < 0 ? PLAY_ORDER.length : i;
}
```

In that comment's first line, change `(by \`sortOrder\`)` to `(\`PLAY_ORDER\`, then \`sortOrder\`)`.

**3b.** In `export function fiveInOrder`, change the `.sort(…)` line to:

```ts
    .sort((a, b) => playRank(a.id) - playRank(b.id) || a.sortOrder - b.sortOrder);
```

## Check

```bash
npx tsc --noEmit
grep -n "sidesNote" src/components/isotropy/screens/five-report.tsx
grep -n "playRank" src/config/isotropy/five-activities.ts
```

- `tsc` must be clean.
- The first grep prints 1 line.
- The second grep prints 2 lines.

Nothing changes on screen yet. The first five still play 1 → 5 in the same order as before.

## Report

For each of the 3 edits: "changed" or "already done". Then the `tsc` result.
