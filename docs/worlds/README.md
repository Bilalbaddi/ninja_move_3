# Worlds (Prompt E) — evidence and how to reproduce it

Rollback: `git checkout pre-worlds-e`. One tag per step: `worlds-shared`, `world-bhangra-kickback`,
`world-zanskar-ice-crossing`, `world-kabaddi-raiders-haryana`, `world-bihu-boat-race`, `world-nagada-duel`,
`worlds-audio`.

## Contact sheets

`docs/worlds/<slug>-contact-sheet/` — nine screenshots and a `contact-sheet.png` montage: t = 2, 9, 11, 18, 21, 25 s,
a repScored burst, a collectibleEarned collect, and the end screen.

What they are: the real world runtime, overlay, range arc and end screen, driven by the **event timeline the real
activity engine emitted** (`docs/worlds/timelines/<slug>.json`, recorded by `src/lib/fun/scene/record-timeline.test.ts`),
over a **synthetic camera** figure. They are not the full GameLayer with a camera and MediaPipe.

Reproduce: `npx next dev -p 3111`, then `node scripts/worlds/capture.mjs <slug>`.
Re-record a timeline: `RECORD_TIMELINES=1 npx vitest run src/lib/fun/scene/record-timeline.test.ts`.

## Real-browser gates (`<slug>-verify.json`, `node scripts/worlds/verify.mjs <slug>`)

- Pixel audit: with the atmosphere off, no element pixel lands in a HUD keep-out or the centre cue region
  (6,957,927 pixels checked per game, 0 violations, all five).
- Flash rate: `repScored` every 500 ms and every 250 ms through the finale, luminance reversals per second = 0 (limit 3), all five.
- Frame cost of the world layer (ms per frame, average), desktop Chromium, 1× and 4× CPU throttle
  (the stand-in for a mid-range Android — it is not a phone):

| game | before 1× | after 1× | before 4× | after 4× | after 4× p95 |
|---|---|---|---|---|---|
| Bhangra | 0.020 | 0.450 | 0.053 | 1.482 | 2.21 |
| Zanskar | 0.021 | 0.171 | 0.095 | 0.639 | 1.02 |
| Kabaddi | 0.042 | 0.276 | 0.138 | 0.993 | 1.63 |
| Bihu | 0.041 | 0.274 | 0.132 | 0.813 | 1.29 |
| Nagada | 0.038 | 0.230 | 0.134 | 0.689 | 1.04 |

"Before" is what the old fun layer drew each frame (the empty particle loop). The budget is ≤ 3 ms/frame for the fun + joint layers.

## Audio

`src/config/games/audio-spec.json` names every file; `node scripts/worlds/make-audio.mjs` renders them into
`public/games/<slug>/audio/` (~190–210 KB per game, limit 800 KB); `node scripts/worlds/check-audio.mjs` loads and
decodes all 76 in Chromium. Sound effects are synthesised by the script. Voice lines are rendered offline from the spec text
with the Windows speech engine (Microsoft Zira) and are shipped as mp3 files — they are not a human recording. Drop a studio
recording of the same file name over any of them and nothing else changes.
