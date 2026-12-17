# Zanskar Ice Crossing — "How it Works" Bridge March: check report

Date: 2026-09-30. Branch `feat/new_games-ui-chagned`, uncommitted.

## Result
- `npx tsc --noEmit`: 0 errors.
- `npx vitest run src/components/games/shared/instruction-scene`: 9 files, 47 tests pass. That includes every existing Nagada, Kabaddi, Bihu and Bhangra test, whose files are unchanged.
- Zanskar game and config tests (`src/games/zanskar-ice-crossing`, `src/components/games/zanskar-ice-crossing`, `src/config`): 22 files, 320 tests pass.
- ESLint is clean on every file touched. There are 3 pre-existing errors in `nagada-duel-anatomy.test.ts` and `kabaddi-pitch.ts`, which I did not touch.
- The physical-rules pass/fail table is in `pose-check-output.txt`. All 17 rows pass.

## Files
Added:
- `clips/zanskar-ice-crossing.ts`: the clip. It has 6 chapters, 2 setups and 16 marches, with a 17-row planted-leg table solved on the real rig.
- `props/zanskar-ice-crossing-props.ts`: the ice-blue knee mark (ring, dot and progress arc), the bridge line, the "+1 march" and "ICE CRYSTAL" pops, the crystal tally, and the card-3 glow.
- `zanskar-chadar.ts`: the room. Ice, blanket and pack stand in the stage; a painted gorge backdrop sits behind, redrawn to fit the frame.
- `__tests__/zanskar-ice-crossing-physical-rules.test.ts` and `__tests__/zanskar-ice-crossing-anatomy.test.ts`.

Edited:
- The kit extension, `bridgeLift`: `clip-types.ts`, `clip-player.ts`, `rig-map.ts` (`bridgePivot: 'Bip01_Spine2'`), `pose-solver.ts` and `__tests__/body-harness.ts`, which passes the value through.
- `instruction-world.ts`: the setting, its FRAMING row, `dawn` lighting, the room branch, and the push-in on the hips.
- `settings.ts` (`ZANSKAR_CHADAR_ROOM` and the scene row), `clips/registry.ts`, `props/registry.ts`.
- `src/config/isotropy/instruction-deck.ts`: the six cards.

**How I proved it is additive.** `applyPose` only takes the new path when `bridgeLiftDeg` is given. The old pelvis-roll arithmetic is unchanged. No other clip sets `bridgeLift`, and the "Additive" test row asserts this. The existing tests all pass unchanged. A diff against a snapshot taken before any edit shows the other four scenes' clips, props, rooms and tests are byte-identical.

## Pose numbers (measured on the real rig)
| | Flat | Bridge hold | March top |
|---|---|---|---|
| Lift | 10.14° | 30.89° | 30.89° |
| Hip centre above mat | 15.4 cm | 27.6 cm, 0.40 torso lengths above the shoulder–ankle line | 27.6 cm (0.00 cm change) |
| Shoulder–hip–knee | — | 0.11° off straight | planted side 0.11° |
| Pelvis tilt / twist | 0 / 0 | 0 / 0 | 0 / 0 |
| Knee | 81.4° | 93.0° | lifted 90.0°, planted 93.0° (unchanged) |
| Lifted thigh | — | 24.2° up | 90.0° (vertical), moved 65.8° |
| Lifted foot | — | — | sole 60.5 cm up, shin level (0.0°) |
| Feet | 17.1 cm apart (hip joints also 17.1 cm), flat | same spots, drift 0.0 cm | planted foot 0.0 cm |
| Upper body | on the mat | drift 0.0 cm, shoulder blades and head at 0.0 cm | same |

**FRAMING row:** `{ bodyHeight 0.5, floor 0.1, viewYawDeg 84, tiltDeg 7, maxWidthFrac 0.72, shiftX 0.08 }`. I chose tilt 7 on screen. At 12 the near arm and the blanket filled the arch under her seat, so the bridge was hard to see. At 7 the arch shows, the far leg's march still clears the near knee, and on a phone her lying length fills about 60% of the frame width.

## Detection (report only; the engine is unchanged)
- **Calibration** on the card-2 bridge, demo camera, 16:9 frame: hips are 0.63 torso lengths above the shoulder–ankle midline (the gate is 0.08), so she is BRIDGED.
- **All 16 demo marches count**:
  - Peak separation is 0.912–0.913 rad (about 52°; the threshold is 0.35).
  - The signal stays past the threshold for 610 ms at the 1.0 s pace and up to 2050 ms on card 4 (150 ms needed).
  - The hips never fall below the sag line.
- **Real engine**: I fed the demo march, compressed to each call's spacing, into the unmodified engine. Result: base 20/20 clean, Frozen Crossing 7 (the reachable count), crystals 4/4, 0 hip-sag faults.
- **Pace**: `_buildBaseSchedule` calls 20 marches from 0.5 s to 18.5 s, one every 947–948 ms. The demo teaches at 2.0 s and reaches 1.0 s on card 6. I did not change the schedule.

## Deviations for the product owner
1. **The mark's position.** `drawKneeMark` draws the mark 10% of the frame height above the *live* called knee, so in the activity the mark moves with the knee and is never reached. The demo instead puts the same ring, dot and arc where the knee arrives at the top of the march, straight above that hip. That way the knee meets it, as Section 8 asks.
2. **The bridge line's shape.** The activity's hip line (`drawHipLine`) is horizontal, at the calibrated hip height. The demo draws the shoulder→hip→knee line that Section 8 specifies.
3. **Leg gap.** The rig's own upper inner thighs are 1.0 cm apart in the still bridge. This is the same rig fact found on Bhangra. The "No collision" row therefore requires the legs never to come closer than that, and ≥ 3 cm below the upper thigh; the measured minimum there is 4.1 cm.
4. **Flat knee angle.** The flat knee is 81°, not 90–100°. The feet must stay on one spot while the hips rise, so the knee opens from 81° flat to 93° in the bridge.
5. **Shin angle.** With the shoulder–hip–knee line straight and the knee at 93°, the planted shin leans 27° from vertical.
6. **"Flat" includes a base lift.** On this rig, laid flat with no lift, the seat would sink 5 cm into the mat. A base lift of 10.14° rests seat, shoulder blades and head on the mat together. The head has a constant 9.6° of extension so the back of the head rests level with the shoulder blades.
7. **The unplayed gap.** Between card 1 and card 2 the clip lowers her back to flat (6.4–7.1 s). No card plays that stretch.

## Screenshots (390×844 phone, real card flow, deck paused; `harness-*` from `/dev/instruction-scene`)
- `_intro.png`: the Zanskar intro screen before "Start the Crossing".
- card1-a-flat: lying face-up with the head on the left, knees bent, feet flat on the blanket, arms flat and palms down. Seat, shoulders and head are on the mat, and no mark is shown.
- card1-b-mid-lift: hips halfway up, feet unmoved, shoulders and head flat.
- card1-c-bridge-hold: full bridge, shoulders to knees in one line, arch visible under the seat, faint mark above the left hip.
- card1-d-top-L: bridge unchanged; the far (left) thigh is vertical with the knee at 90° and the shin level, the knee sits in the glowing mark, and the right foot is flat.
- card1-e-mid-lowering-L: the left leg halfway down with the knee bent and the foot relaxed; the hips are still up.
- card1-f-top-R: the near (right) thigh is vertical with the knee in the mark and the shin level; the left foot is flat; the tally shows 1 march.
- card1-g-mid-lowering-R: the right leg halfway down; the hips are up; the tally shows 1 march.
- card2-a-flat: the same flat start on the "Bridge, side-on" card, with no mark.
- card2-b-mid-lift: hips halfway up.
- card2-c-bridge-hold: a still bridge with a straight line.
- card2-d-bridge-hold-late: the same still bridge at the end of the card.
- card3-a-bridge-hold: bridge, mark above the left hip, bridge line and glow fading in.
- card3-b-top-L: pushed in; left knee in the mark; bridge line from shoulder through hip to knee; blue glow on the seat, hips and belly.
- card3-c-mid-lowering-L: pushed in; leg halfway down; line and glow steady; hips on the line.
- card4-a-bridge-hold: bridge, with the mark above the right hip.
- card4-b-top-R: right thigh vertical, knee in the mark, left foot flat.
- card4-c-mid-lowering-R: slow lower, right leg halfway down, hips up.
- card5-a-bridge-hold: bridge with the line appearing.
- card5-b-top-L: left knee in the mark; the bridge line is steady blue with the hips on it.
- card5-c-mid-lowering-L: left leg halfway down; line steady.
- card5-c2-plus-one-march: both feet down, "+1 march" pop over the head end, tally at 1 march.
- card5-d-top-R: right knee in the mark; line steady.
- card5-e-mid-lowering-R: right leg halfway down.
- card6-a-bridge-hold: bridge on the scoring card.
- card6-b-top-L: left knee in the mark at the 2.0 s pace.
- card6-c-mid-lowering-L: left leg lowering.
- card6-d-top-R: right knee in the mark; tally at 1 march.
- card6-e-ice-crystal-1: "ICE CRYSTAL" pop, tally at 1/4 crystals and 5 marches, both feet down.
- card6-f-top-fastest-R: the 1.0 s pace; right knee in the mark; "+1 march" pop; tally at 1/4 and 9 marches.
- card6-g-ice-crystal-2: second "ICE CRYSTAL" pop; tally at 2/4 and 10 marches.
- harness-a…g: the same seven card-1 instants on the dev route, matching the lines above.
- `desktop-1280x800/`: the bridge hold, top L on card 1, top L on card 3 (push-in, glow, line), "+1 march", and "ICE CRYSTAL". She is larger on desktop and everything stays above the card panel.

None of the screenshots shows sagging or tilted hips, a flat body during a march, a straight or kicked leg, a sliding foot, a lifted head or arm, a hidden far leg, torn skin, or a dark or tiny figure.

The browser logged one 404 console error in every run; I did not trace which URL returned it. The Bhangra runs logged the same error.
