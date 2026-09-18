# Five activities: Isotropy games page and flow (fast version)

This pack replaces `FIVE_ACTIVITIES_ISOTROPY_FLOW_PROMPT.md`. The old prompt asked Claude Code to read two whole repositories and design the flow itself, which is why it got stuck thinking. In this pack the design work is already done:

- `kit/` holds every new file, already written and **type-checked** against your code.
- `kit/scripts/port-isotropy-flow.mjs` copies the reference files over and makes their few small edits automatically.
- Each prompt below is one short, mechanical job with exact file names and line landmarks.

## How to run it

1. Copy this whole `five-activities-pack` folder into the workspace, at `Kriya_ninja_move/Claude outputs/five-activities-pack/`. (It may already be there.)
2. Open Claude Code in the **workspace** folder: `C:\Users\BILAL BUDDI\OneDrive\Documents\Kriya_ninja_move_2\Kriya_ninja_move`
3. Run the prompts **in order**, starting a **fresh Claude Code session (`/clear`) for each one**. Paste the whole file's contents as your message.

| Order | File | What it does | Expected time |
|---|---|---|---|
| 1 | `01_INSTALL_KIT.md` | Copies the kit, ports the reference files, and wires up the games page and the new flow | a few minutes |
| 2 | `02_ENGINE_nagada-duel.md` | Pause support and the new HUD (on-screen timer and counters) for one activity | a few minutes |
| 3 | `02_ENGINE_living-root-bridge.md` | same | a few minutes |
| 4 | `02_ENGINE_mallakhamb-pole.md` | same | a few minutes |
| 5 | `02_ENGINE_kabaddi-raiders-haryana.md` | same | a few minutes |
| 6 | `02_ENGINE_bhangra-kickback.md` | same | a few minutes |
| 7 | `03_CHECK.md` | Build and walk-through checklist | depends on you |
| 8 | `04_REMOVE_BRIEFING_AND_INTRO.md` | Removes the briefing and intro film screens, and the stand-in video | a few minutes |
| 9 | `05_REPORT_ISOTROPY.md` | Switches the detailed report to the reference Isotropy result screen | a few minutes |
| 10 | `06_PREP_NEXT_FIVE.md` | **Activities 6–10, run once first.** Left/right note on the report, and play order 1 → 10 | a few minutes |
| 11 | `07_06_ghat-akhada.md` | Activity 6, The Ghat Akhada: flow, instruction cards, HUD, pause, score card, report | 5–10 minutes |
| 12 | `07_07_sonmarg-snow-signal.md` | Activity 7, The Sonmarg Snow Signal: same | 5–10 minutes |
| 13 | `07_08_flamingo-watch-rann.md` | Activity 8, The Flamingo Watch of the Rann: same (two leg watches, so its engine steps differ) | 5–10 minutes |
| 14 | `07_09_pugmark-trail.md` | Activity 9, The Pugmark Trail: same | 5–10 minutes |
| 15 | `07_10_konark-wheel.md` | Activity 10, The Konark Wheel: same | 5–10 minutes |
| 16 | `08_PREP_ACTIVITIES_11_15.md` | **Activities 11–15, run once first.** Play order 11 → 15, and the page heading in words up to "The fifteen" | a few minutes |
| 17 | `09_11_jasmine-stringers-madurai.md` | Activity 11, The Jasmine Stringers of Madurai: photo, flow, instruction cards, HUD, pause, score card, report | 5–10 minutes |
| 18 | `09_12_ras-lila-manipur.md` | Activity 12, The Ras Lila of Manipur: same | 5–10 minutes |
| 19 | `09_13_baisakhi-harvest.md` | Activity 13, The Baisakhi Harvest: same | 5–10 minutes |
| 20 | `09_14_bihu-boat-race.md` | Activity 14, The Bihu Boat Race: same | 5–10 minutes |
| 21 | `09_15_net-haulers-neil-island.md` | Activity 15, The Net-Haulers of Neil Island: same | 5–10 minutes |
| 22 | `10_PREP_ACTIVITIES_16_20.md` | **Activities 16–20, run once first.** Play order 16 → 20, and the page heading in words up to "The twenty" | a few minutes |
| 23 | `11_16_zanskar-ice-crossing.md` | Activity 16, The Zanskar Ice Crossing: photo, flow, instruction cards, HUD, pause, score card, report | 5–10 minutes |
| 24 | `11_17_mango-orchards-andhra.md` | Activity 17, The Mango Orchards of Andhra: same | 5–10 minutes |
| 25 | `11_18_yakshagana-count.md` | Activity 18, The Yakshagana Count: same | 5–10 minutes |
| 26 | `11_19_gaur-dance-bastar.md` | Activity 19, The Gaur Dance of Bastar: same | 5–10 minutes |
| 27 | `11_20_kandi-bearers-kedarnath.md` | Activity 20, The Kandi Bearers of Kedarnath: same | 5–10 minutes |

After step 1, the games page and the whole new flow already work. Pause appears once each activity's step 2 is done.

**Activities 6–10:** each `07_…` prompt is complete on its own: config, colours, games page, instruction cards, score card, report and engine. Run `06_PREP_NEXT_FIVE.md` once, then the five `07_…` prompts in any order, each in a fresh session (`/clear`). An activity appears on `/` as soon as its own prompt is done.

**Activities 11–15:** same pattern. Run `08_PREP_ACTIVITIES_11_15.md` once, then the five `09_…` prompts in any order, each in a fresh session.

**Activities 16–20:** same pattern. Run `10_PREP_ACTIVITIES_16_20.md` once, then the five `11_…` prompts in any order, each in a fresh session.

**Photos for activities 6–20:** each `07_…`, `09_…` and `11_…` prompt first copies that activity's photo from `C:\Users\BILAL BUDDI\OneDrive\Pictures\images` (the file named after the activity) to `public/games/<id>/<id>-hero.png`, and uses it on the poster, the level card and the background behind the glass card and instruction cards. The originals are not changed.

## What you get

- **Games page (`/`):** the reference "The twelve" design, filled with the activities and headed by their count ("The five", then "The ten" once 6–10 are done).
- **Activity flow:** poster → glass pop-up asking age, gender and pain → swipeable instruction cards → camera permission → the activity → score card (score, Muscle Age, View Detailed Report, Next activity with a 10 s countdown) → the Isotropy detailed report. (Steps 8 and 9 remove the briefing and intro film and switch the report.)
- **While the activity runs:** a pause menu (Resume · Read the instructions again · Exit) and an automatic pause when nobody is in frame for 5 s.
- **Video:** none for now. The screens behind the glass card and the instruction cards show each activity's picture. Add a real film per activity in `src/config/isotropy/intro-media.ts`.

## Speed rules (every prompt repeats these)

- Do not explore. Open only the files the prompt names.
- Do not re-design anything. The kit files are final. Do not rewrite them.
- If one exact text match in a step fails, look at that one spot, fix it, and continue. Do not stop to ask.
- Run `npx tsc --noEmit` only where the prompt says so. Run `npm run build` only in `03_CHECK.md`.
- Do not commit or push.
