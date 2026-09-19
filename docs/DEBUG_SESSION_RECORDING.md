# Recording a real session, and replaying it

When the rep count "feels wrong", record the session. The file lets us replay
exactly what the camera saw through the real game code and see, cue by cue, why
a rep was or wasn't credited.

Works today for **The Kabaddi Raiders of Haryana** and **The Bhangra Kickback**.

## 1. Record (on the phone or laptop that shows the problem)

1. Open the game with `?debug=1` on the end of the address, for example
   `…/app/games/kabaddi-raiders-haryana?debug=1`.
2. Calibrate and play the round as normal. A small green overlay appears
   top-left:

   ```
   cue #  4   credited 3   missed 0
   last rep   credited
   ```

   - `cue #` is the cue that is open now; `credited` / `missed` count the reps
     the game has scored so far. **This is the same log the score is built from.**
     Perform a rep and watch whether `credited` goes up.
   - Nothing is recorded, and nothing extra runs, unless `?debug=1` is on.
3. When the round ends the browser **downloads a file automatically**:
   `kriya-<game>-<yyyymmdd-hhmmss>.json` (about 0.7 MB for a 30 s round). It goes
   to the browser's normal Downloads folder. If the browser blocks the automatic
   download, tap the green **Download session** button that appears bottom-left,
   or type `__KRIYA_DOWNLOAD_SESSION()` in the browser console.
4. **Also note, in words:** how many reps you actually performed, and which ones
   (e.g. "did all 8, but the 5th was a slow one"). That human count is what the
   replay is checked against.

## 2. Send it back

Send the `.json` file (and the human count) to Govind / drop it in the repo's
shared folder. It contains landmark positions only — no video, no images, no
name or account details.

## 3. Analyse it (developer)

```
KRIYA_SESSION=path/to/kriya-kabaddi-raiders-haryana-20260919-101500.json ^
  npx vitest run src/lib/testing/analyze-session.test.ts
```

(PowerShell: `$env:KRIYA_SESSION="path\to\file.json"; npx vitest run src/lib/testing/analyze-session.test.ts`)

It prints, and writes to `session-analysis.txt` next to the file:

- the **per-rep log** — every cue, credited or not, and the fault reason;
- whether the **replay reproduces what the live run logged** (it must);
- the camera's **real jitter**, in thigh-lengths and in the test harness's own
  units, and which synthetic column (none / light / medium / heavy) it matches.

Replaying the same file always gives the same answer. To add a recording as a
permanent regression test, save the `.json` under the game's folder and use
`replaySession(session, createEngineFor)` from `src/lib/testing/session-replay.ts`
(see each game's `replay.test.ts`).

## Timing note

Timestamps are recorded at 5-decimal precision on the engine's own clock
(`performance.now()`), with pause/resume events. A replay can differ from the
live run only if a decision landed within a fraction of a millisecond of a
threshold; the analyser flags any such difference.
