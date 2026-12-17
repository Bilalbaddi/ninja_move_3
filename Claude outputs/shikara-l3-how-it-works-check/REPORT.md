# Shikara on Dal Lake · Level 3 (Floating Market) — "How it Works" 3D scene

Source: "Seven Camera-Ready Balance Activities for Kriya", activity 5, Level 3 ("The market is crowded, so I rise off my seat to see over the other boats. No chair. I hold a sitting position in the air, hips back and knees bent, and keep paddling."), and the game's own `LEVEL3_SCRIPT` / `L3_PLAN` (`src/lib/shikara/shikara-round.ts`).
Built the same way as the Zanskar / Shikara L1–L2 scenes: a joint-angle clip on the real rig, a prop layer driven by clip time, a drawn room, played by the instruction deck (the game flow's second section).
Pose check: `src/components/games/shared/instruction-scene/__tests__/shikara-dal-lake-l3-physical-rules.test.ts` (10 tests pass).
Shoot: `node scripts/tmp-shoot-shikara-l3.mjs <out> 390 844 cards 0:3000,1:7600,...` (dev on 3111; seeds the L1 and L2 clean-run unlocks; CTA "Paddle Into the Floating Market").

## Cards -> chapters
1. grip — standing tall, no chair, arms at her sides, then both hands to the paddle grip (the standing camera check).
2. sit — she sinks into the sit (hips back and down, knees bent); a bracket from hip height to knee height closes ("Hips to knee height"); with the paddle held and the hips low the ring fills ("Sit low, paddle held"); the go.
3. stroke — the first two calls in L3's order (left basket, right boat), slow motion, low in the sit.
4. rest — the stretch's last stroke, she stands up tall, paddle at her chest; the kingfisher lands on the bow.
5. length — the second stretch: she sinks again, the ring, three calls.
6. reads — the third stretch's last two calls, she stands; the sun comes up over the floating market.

## Checked through the REAL engine
- Camera check standing (`evaluateGate`, posture 'standing'): 6/6 with the paddle at the chest; arms at her sides fail only "hands at your chest".
- `SitReader` (calibrated on the standing thigh): low on 1155/1155 shown-stretch frames, drop 0.46 in the phone's view (low >= 0.30, gauge target 0.60); no stand-up inside a stretch; standing reads 0.00 at the rests.
- `HandsRestReader`: never fires inside a stretch (wrists stay >= 15 cm from the thighs).
- `StrokeReader`: 11/11 calls, right side, made within 4 ms of the clip's `made`, home and re-armed every time; dip mid-point 0.50 SW sideways / 0.87 down (needs 0.42 / 0.68); home at the chest 0.53 (limit 0.62); trunk tip 1.4 deg.
- `ShikaraRound(LEVEL3_SCRIPT)`: the ready stage asks for the sit ("sink"), hands over at clip 8726 vs 8700; 6/6 made, all steady, sitHeld all true, no rock, kingfisher, sitPct 100, full points.
- Body: soles flat and still the whole clip; standing knees 176 deg; sit knees 79 deg, hip joints 58 cm up, thighs 25 deg above level, hips 14.6 cm behind the ankles, hips-and-shoulders mid-point over the feet on every frame; paddle clear of trunk and legs (7 cm); blade in the water outside the gunwale at the dip.

## The sit
Mango Season's solved squat path on the same rig (`mangoSquatPoseAt`, now exported from `clips/mango-season-l1.ts`, keys unchanged) at 0.85 of its basket squat. Lower back tipped with the pelvis (27 deg); upper back mostly upright ("Back tall" — the deck's stroke card), 0.3 of the pelvis tip; arms are Level 1's stroke rows unchanged, so the paddle is held and swept exactly as on the chair.

## The room (`shikara-lake-room.ts` look 'market', setting `shikara-floating-market`)
Blue hour before sunrise, matching the game's `shikara-floating-market.tsx`: Pir Panjal snow in alpenglow, the old city and a tiered shrine on the shore, far market boats with lamps, the vegetable seller's boat (samovar, nadru, haakh) on the reader's left, the flower boat and a lantern post on the right, willow fronds, six sellers' boats (five lanterns), petals on calm water. No chair and no thwart cushion (it read as a seat in the sit); the canopy is raised (lowest tassel ~2.0 m) and set back (front edge z -0.55) so her standing head is clear; a boat lantern hangs from the roof. The sun rises between `SHIKARA_L3_MOMENTS.sunFrom` and `.sunTo` (clip time); the lanterns fade to ~30%. Framing: bodyHeight 0.38, floor 0.04, tilt 12 (sized for the standing figure).
Screens: `final/` (390x844 real card flow), `room/`, `room-wide/`, `l1l2-regression/`.

## Deviations / things to know
- Standing (camera check, rests, ending) she keeps the paddle at her chest; she never puts her hands down by her thighs (that is the level's rock, and the deck's first card asks for the paddle at the chest standing).
- Made moment: in the sit the hands pass the engine's zone at 0.6 of the sweep (Level 1: 0.9); the L3 clip uses its own `SHIKARA_L3_MADE_AT`.
- Strokes reuse L1's arm tables exactly; only 11 of 18 calls shown, in the game's order.
- Sit thresholds are untested on a real camera (as the game's own notes say).
- Pre-existing, not from this work: `shikara-level-gate.tsx:131` invalid SVG path (console 404/attribute noise).
