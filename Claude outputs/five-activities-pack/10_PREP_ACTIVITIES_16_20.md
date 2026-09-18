# Step 10: Prepare for activities 16–20 (run once, before any `11_…` prompt)

Two small edits:

- Activities 16–20 join the play order, so they play 16 → 20 after The Net-Haulers of Neil Island. Without this, their order would follow `sortOrder` and could come out mixed.
- The games page heading can say "The sixteen" … "The twenty" in words. Today it stops at fifteen and would show "The 16".

Both edits were applied and type-checked on a copy of this code.

## Rules

- You are in `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`.
- **`08_PREP_ACTIVITIES_11_15.md` must already be done.** To check: `grep -c "'net-haulers-neil-island'" src/config/isotropy/five-activities.ts` must print `1`. If it prints `0`, run `06_PREP_NEXT_FIVE.md` (if not done) and `08_PREP_ACTIVITIES_11_15.md` first, then come back.
- Open **only** `src/config/isotropy/five-activities.ts` and `src/lib/isotropy/human-secs.ts`.
- If an edit is already in place, write "already done" for it and move on.
- Do not commit or push.

## Edit 1: `src/config/isotropy/five-activities.ts`

**a.** In the comment above `export const PLAY_ORDER`, change the line

```ts
 * The order the activities are played in (the product's numbering, 1–15).
```

to

```ts
 * The order the activities are played in (the product's numbering, 1–20).
```

**b.** In `PLAY_ORDER`, replace the last entry and the closing line

```ts
  'net-haulers-neil-island',
]);
```

with

```ts
  'net-haulers-neil-island',
  'zanskar-ice-crossing',
  'mango-orchards-andhra',
  'yakshagana-count',
  'gaur-dance-bastar',
  'kandi-bearers-kedarnath',
]);
```

## Edit 2: `src/lib/isotropy/human-secs.ts`

**a.** At the end of the `const WORDS = [ … ];` line, replace

```ts
'twelve', 'thirteen', 'fourteen', 'fifteen'];
```

with

```ts
'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
```

**b.** In the comment above `export function numberWord`, change `falling back to digits above fifteen.` to `falling back to digits above twenty.`

## Check

```bash
npx tsc --noEmit
grep -c "'kandi-bearers-kedarnath'" src/config/isotropy/five-activities.ts
grep -c "twenty" src/lib/isotropy/human-secs.ts
```

- `tsc` must be clean.
- Both greps print `1` or more.

Nothing changes on screen yet.

## Report

For each edit: "changed" or "already done". Then the `tsc` result.
