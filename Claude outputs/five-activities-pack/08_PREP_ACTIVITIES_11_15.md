# Step 8: Prepare for activities 11–15 (run once, before any `09_…` prompt)

Two small edits:

- Activities 11–15 join the play order, so they play 11 → 15 after The Konark Wheel. Without this, their order would follow `sortOrder` and could come out mixed.
- The games page heading can say "The thirteen", "The fourteen" and "The fifteen" in words. Today it stops at twelve and would show "The 13".

Both edits were applied and type-checked on a copy of this code.

## Rules

- You are in `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`.
- **`06_PREP_NEXT_FIVE.md` must already be done.** To check: `grep -c playRank src/config/isotropy/five-activities.ts` must print `2`. If it prints `0`, run `06_PREP_NEXT_FIVE.md` first, then come back.
- Open **only** `src/config/isotropy/five-activities.ts` and `src/lib/isotropy/human-secs.ts`.
- If an edit is already in place, write "already done" for it and move on.
- Do not commit or push.

## Edit 1: `src/config/isotropy/five-activities.ts`

**a.** In the comment above `export const PLAY_ORDER`, change the line

```ts
 * The order the activities are played in (the product's numbering, 1–10).
```

to

```ts
 * The order the activities are played in (the product's numbering, 1–15).
```

**b.** In `PLAY_ORDER`, replace the last entry and the closing line

```ts
  'konark-wheel',
]);
```

with

```ts
  'konark-wheel',
  'jasmine-stringers-madurai',
  'ras-lila-manipur',
  'baisakhi-harvest',
  'bihu-boat-race',
  'net-haulers-neil-island',
]);
```

## Edit 2: `src/lib/isotropy/human-secs.ts`

**a.** Replace

```ts
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
```

with

```ts
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];
```

**b.** In the comment above `export function numberWord`, change `falling back to digits above twelve.` to `falling back to digits above fifteen.`

## Check

```bash
npx tsc --noEmit
grep -c "'net-haulers-neil-island'" src/config/isotropy/five-activities.ts
grep -c "fifteen" src/lib/isotropy/human-secs.ts
```

- `tsc` must be clean.
- Both greps print `1` or more.

Nothing changes on screen yet.

## Report

For each edit: "changed" or "already done". Then the `tsc` result.
