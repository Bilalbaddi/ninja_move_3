# Shikara on Dal Lake · Level 2 (Open Lake) — "How it Works" 3D scene

Source: "Seven Camera-Ready Balance Activities for Kriya", activity 5, Level 2, and the game's own `LEVEL2_SCRIPT` (shikara-round.ts).
Screens: `final/` (390x844 real card flow). Pose check: `__tests__/shikara-dal-lake-l2-physical-rules.test.ts` (10 tests pass).
Shoot: `node scripts/tmp-shoot-shikara-l2.mjs <out> 390 844 cards 0:2200,1:6500,...` (dev on 3111; seeds the L1 clean-run unlock; CTA "Row Out Onto the Open Lake").

Cards -> chapters:
1 grip (camera check: feet flat, hands from lap to paddle grip) ·
2 feet (a wave slops into the foot well, both feet lift a hand's width, "A hand's width" marker, ring fills) ·
3 stroke (first two calls in L2's order: right basket, left lotus; slow; feet up) ·
4 rest (last stroke, feet down, hands to lap, kingfisher) ·
5 length (second stretch: hands up, feet up, ring, three calls) ·
6 reads (third stretch's last two calls, feet down, wind drops, rainbow).

Checked through the REAL engine (calibration with feet flat):
- camera check 6/6; FeetReader reads both feet up on 1155/1155 stretch frames, lift 0.19 TRv (game "up" 0.10, gauge target 0.18), no foot down;
- StrokeReader: 11/11 calls, right side, home and re-armed; trunk tip 0.9°, lean 1.8°;
- ShikaraRound(LEVEL2_SCRIPT): ready stage asks for the feet, goes at clip 7908 vs 7900; 6/6 made, steady, feetUp all true, no rock, kingfisher, feetUpPct 100;
- paddle clear of body incl. lifted knees; blade in the water outside the gunwale both sides.

Feet pose: hips flexed 12° more than L1's seat, knees 5° more open; soles 9 cm off the floor, hips never move.

Deviations / things to know:
- Open-lake camera tilt is 17° (L1 12°) so the floorboards and feet show over the bow; otherwise the flat feet hide behind the gunwale.
- Room layout mirrored vs the game's backdrop (reeds/pennant, Char Chinari, Hari Parbat, rainbow on the reader's right) so the plate doesn't hide them; rainbow is low and to the right (canopy covers the sky).
- Strokes reuse L1's arm tables exactly; only 11 of 18 calls shown, in the game's order.
- Thresholds untested on a real camera.
- Pre-existing, not from this work: `shikara-level-gate.tsx:131` builds an invalid SVG path (console "attribute d: Expected number").
