# Stapu Champion · Level 1 — "How it Works" (one-leg toe taps): report

Built 2026-10-17. Uncommitted, on `feat/new_games-ui-chagned`.

## 1. What deviates from the brief (read first)

1. **The standing knee at the cross touch is 131°, against Section 4's 140–170°.** This is a measured limit of the rig, and you chose this option when asked. The cross box sits 0.5 LL (40 cm) across the front of the standing ankle. The rig's thighs are thick (the front of the thigh is about 11 cm ahead of the femur line). For the free leg to pass *in front* of the standing leg with 3 cm clearance, with the centre of mass kept over the foot, the pelvis has to lower and the standing knee has to bend. Measured on the real mesh:
   - reaching g −0.45 to −0.50 needs a standing knee of about 122–131°;
   - even the engine's minimum touch (g −0.36) needs about 128°;
   - with the standing knee at 140° or more, no reach passes every Section 5 rule.

   I asked before building it. The answer was "Bend deeper": the box stays where the engine puts it and the knee bends to 131°. The cross touch lands at g −0.480, inside the 0.45–0.55 band. The free knee is 164°.
2. **The cross reach lifts the free knee.** To pass in front of the forward-bent standing knee, the free leg flexes at the hip (up to about 73°) with the knee bent (about 110° at mid-path). It then reaches down across into the box. The foot travels forward first, then across, then down. The free leg is always in front where it crosses, and at least 3.9 cm from the standing leg.
3. **The thumbs cannot point back.** The rig has no finger or thumb joints (`rig-map.ts` maps none, and the brief keeps `rig-map.ts` unchanged). The thumb keeps its rest shape, which runs along the fingers. The palm is on the side of the pelvis at the crest, fingers forward and down, elbows out and a little back. The thumb lies along the waist toward the front.
4. **Upper inner thighs: at least 1.0 cm apart.** The 3 cm rule holds everywhere more than 25 cm from the hip joints (at least 3.9 cm). Higher up, the rig's own upper inner thighs stand 1.1 cm apart. There the check is "never touch", and the closest they come is 1.0 cm, at a cross touch. This is the same exclusion the Bhangra and Zanskar checks use.
5. **Hand contact.** The palm sits 0.4–1.0 cm off the skin through the whole clip; the skin over the hip moves a few millimetres as the legs move. The deepest hand or forearm point is 0.1 cm into the skin, at the fingertips over a fold in the clothing. That is within the 0.2 cm tolerance the Bhangra check uses. The wrists do not move relative to the pelvis (0.0 cm).
6. **Box depth on the floor.** The engine's `L1_BOX_DEPTH_LL` (0.22) is a height on the 2D screen. In 3D it is drawn as 0.22 LL of floor depth (17.5 cm). The side box is centred 8.7 cm and the cross box 25.7 cm in front of the standing ankle, which is where the solved toes land. The box widths and their lateral centres come from the engine's numbers in the phone's view.
7. **Two existing tests now fail, and I did not edit either** (the brief forbids changing them):
   - `__tests__/zanskar-ice-crossing-physical-rules.test.ts:497`. Its "Additive" row asserts `others.length === 4`: exactly four *other* registered clips. Registering `stapu-champion-l1`, which the brief requires, makes it five. Its real check, that no other clip sets `bridgeLift`, still passes. One-line fix if you want it: `others.length >= 4`.
   - `src/lib/stapu/stapu-report.test.ts:111` expects card 2's headline to be "Three metres back". Section 9 replaces it with "One leg, hands on hips". The brief forbids editing `src/lib/stapu/`. Fix: change the expected string.
   - Not mine, and failing before this work: `src/config/games/stapu-champion.test.ts` "nothing follows Level 3" (Kathak now follows it).

## 2. Files

Added (all under `src/components/games/shared/instruction-scene/` unless noted):
- `clips/stapu-shared.ts`: shared by all three levels. The solved hands-on-hips arms, the two-feet weight shift, the standing-leg dip, the free-leg paths (lift, settle, down, side, cross), the phone-view helpers, and the tap timeline builder (`stapuRun`, `stapuRunKeys`).
- `clips/stapu-champion-l1.ts`: the runs, taps and six chapters, plus `scoredMovement`.
- `props/stapu-court-props.ts`: shared. `stapuCourt` places the boxes the way the engine does, plus the chalk court, lit box, stone, chalk puff, scoreboard and the three card highlights. Level 1 factory only. Engine constants are copied in and asserted.
- `stapu-lane.ts`: shared room. A `LANE_LOOKS` table keyed by variant (only `'afternoon'` so far), plus the chair (`STAPU_CHAIR`).
- `__tests__/stapu-champion-l1-physical-rules.test.ts`: real rig, 50 ms sampling, pass/fail table, detection report.
- `__tests__/stapu-champion-l1-anatomy.test.ts`: checks on the clip's own data, and the engine copies.
- `scripts/tmp-shoot-stapu-l1.mjs` (repo root): the screenshot script.

Edited (one row or branch each):
- `clips/registry.ts`, `props/registry.ts`: the `stapu-champion-l1` rows.
- `settings.ts`: `STAPU_LANE_AFTERNOON_ROOM`, `STAPU_CHAMPION_L1_SCENE`, the `'stapu-champion-l1'` row.
- `instruction-world.ts`:
  - the `'stapu-lane-afternoon'` setting and its framing row;
  - the `'evening'` lighting preset;
  - the room build and per-frame update, resize and dispose;
  - the chair placement in `measureFocus` (as Bhangra does it), with the card-3 push-in focused on the hips.
- `src/config/isotropy/instruction-deck.ts`: the six chaptered cards for `STAPU_CHAMPION_L1`. `lengthHeadline`, `lengthDetail` and `reads` are unchanged.

No other activity's clip, props, room, framing or tests changed. The other five scenes' tests still pass, except the Zanskar count line above.

## 3. Pose numbers (Section 4, measured on the real rig, standing right, free left)

| | Two-foot start | One-leg stance | Side touch | Cross touch | Home rest |
|---|---|---|---|---|---|
| Standing foot drift | 0.0 | ≤ 0.1 cm | ≤ 0.1 cm | ≤ 0.1 cm | ≤ 0.1 cm |
| Standing knee | 176.0° | 175.0° | 157.0° | **131.4°** (see §1) | 175.0° |
| Free foot | flat, g 0.214 | sole 6.3 cm up | toes 0.3 cm, g 0.500, heel up 25° | toes 0.3 cm, g −0.480, toes 10.2 cm ahead of the standing toes, heel up 45° | toes 0.3 cm, g 0.212 |
| Pelvis level | 0.0 cm | 0.0 cm | 0.0 cm | 0.0 cm | 0.0 cm |
| Hip mid toward free side | — | −0.011 LL | −0.011 LL | −0.011 LL | −0.011 LL |
| Trunk tilt | 0° | 0° | 0° | 0° | 0° |
| Hands | on hips | on hips | on hips | on hips | on hips |

- **Centre of mass, Winter's fractions, at every one-leg instant:** at most 3.5 cm from the standing foot's long axis (limit 4), and 0.29–0.49 of the way from heel to toe. The worst margin is 0.5 cm, at the cross touch; there it is 3.2 cm off the axis, and 3.5 cm at the worst point of the cross path. Stance 1.2 cm, side touch 2.8 cm.
- **Pelvis:** shifted 9.4 cm toward the standing foot (`STAPU_SHIFT` 0.055), lowered by 1.5 cm (side) or 7 cm (cross). It never tilts or turns, because the trunk is never posed.
- **Leg length (LL)** 79.8 cm. The side box is centred at (30.4, 20.0) cm, ±10.8 × 8.8. The cross box is at (−44.2, 37.0), ±10.2 × 8.8, in her frame from her start position.

## 4. Framing row

`'stapu-lane-afternoon': { bodyHeight: 0.5, floor: 0.08, viewYawDeg: 10, tiltDeg: 18, shiftX: 0, shadow: 0 }`

- **View yaw:** I compared −10°, 0° and +10° on screen. All three read. At +10° her left turns a little toward the reader, so the crossing leg of the right-leg rounds (most of the clip) is the clearest of the three as it passes in front of the standing shin.
- **Tilt:** 18° makes the boxes read as boxes on the floor.
- **Size and floor:** she is 50% of the screen height. The floor setting keeps the whole court above the card panel, including two-line headlines and the card-3 push-in, and keeps her head clear of the header.
- **`shiftX` must stay 0:** the court is placed through `toCamera`/`fromCamera`.
- **Lighting:** the existing `'evening'` preset, the bright warm one that Bhangra also uses.

## 5. Pass/fail table (`stapu-champion-l1-physical-rules.test.ts`, every chapter, 50 ms, bones + skinned mesh)

| Check | Result |
|---|---|
| Standing foot planted | PASS: ankle/toe drift ≤ 0.1 cm; sole 0.04–0.15 cm; heel ≤ 0.2 cm |
| Taps are real | PASS: toes 0.23–0.25 cm off the floor through every touch; inside the drawn box 12/12 |
| Box distance | PASS: side g 0.500; cross g −0.480 (phone view) |
| Free foot clear | PASS: sole ≥ 6.0 cm between home and box; one-leg stance sole ≥ 6.3 cm |
| Home rest | PASS: toes resting at g 0.212, ≤ 0.3 cm off the floor |
| Nothing below floor | PASS: lowest vertex or bone 0.0 cm |
| No collision | PASS: legs ≥ 3.9 cm apart below the upper thighs; upper inner thighs ≥ 1.0 cm (see §1.4); free leg ≥ 6.0 cm from trunk and arms; ≥ 30.7 cm from the chair; cross path in front of the standing leg |
| Hands | PASS: wrists 0.0 cm from their spots on the hips; palm gap 0.38–0.98 cm; deepest point −0.1 cm (0.2 tolerance) |
| Trunk | PASS: 0.00° sideways and forward; head 0.00° |
| Pelvis level | PASS: 0.0 cm |
| No weight on the tap | PASS: hip mid toward the free side ≤ −0.010 LL (≤ 0.08) |
| Balance | PASS: centre of mass ≤ 3.5 cm from the foot's axis, 0.29–0.49 heel to toe |
| Touch time | PASS: toes in the box 220–240 ms |
| Order | PASS: right side, cross / – / right side / right cross / right side, cross / right side, cross, side, cross + left side, cross |
| Engine copies | PASS: `L1_BOX_DISTANCE` 0.5, `L1_BOX_HALF_LL` 0.14, `L1_BOX_DEPTH_LL` 0.22, `L1_COURT_BOLD` 1.6, `HOME_SETTLE_MS` 150, `RELIGHT_MS` 500, `ATTEMPTS_PER_LEG` 10, `L1_SEQUENCE`, `STANDING` |
| Detection | PASS: 12/12 clean, no slips (below) |

Also checked:
- **Deck:** every card lasts long enough to play its chapter.
- **Anatomy test, 11/11:** the trunk is never posed; the hands are identical at every key; the shift only goes toward the standing foot; the paths join without jumps; every tap has the same phases and holds still at the touch; the order follows `L1_SEQUENCE`; every chapter starts in the two-foot start; the still frame is mid-touch; the engine copies match.

## 6. Detection report (real `StapuTapMachine` + `StapuSlipDetector`, unmodified)

The phone is upright, 3 m in front of her at 0.9 m height, 9:16, with a 60° vertical field of view. Calibration is taken from the two-foot start as `stapu-calibration.ts` takes it. The frame glue is copied from `activity.ts` `processPlay`, including the smoother, floor lines, plant anchor and wrist baselines. Each card is run as its own leg; card 4 starts the sequence at its cross box, and card 6 starts the left leg at the left round.

| Tap | g at touch | Peak | Outcome | Slips | Hip toward free | Wrist excess |
|---|---|---|---|---|---|---|
| card 1 R side | 0.475 | 0.501 | CLEAN | none | −0.011 LL | 0.000 SW |
| card 1 R cross | −0.468 | 0.490 | CLEAN | none | −0.011 | 0.000 |
| card 3 R side | 0.475 | 0.501 | CLEAN | none | −0.011 | 0.000 |
| card 4 R cross | −0.472 | 0.492 | CLEAN | none | −0.011 | 0.000 |
| card 5 R side | 0.475 | 0.501 | CLEAN | none | −0.011 | 0.000 |
| card 5 R cross | −0.468 | 0.490 | CLEAN | none | −0.011 | 0.000 |
| card 6 R side | 0.475 | 0.501 | CLEAN | none | −0.011 | 0.000 |
| card 6 R cross | −0.468 | 0.490 | CLEAN | none | −0.011 | 0.000 |
| card 6 R side | 0.479 | 0.501 | CLEAN | none | −0.011 | 0.000 |
| card 6 R cross | −0.470 | 0.490 | CLEAN | none | −0.011 | 0.000 |
| card 6 L side | 0.475 | 0.501 | CLEAN | none | −0.011 | 0.000 |
| card 6 L cross | −0.468 | 0.490 | CLEAN | none | −0.011 | 0.000 |

"g at touch" is the engine's smoothed value when the 60 ms dwell completes; the peak is the solved touch position.

## 7. Screenshots

Folder: `Claude outputs/stapu-l1-how-it-works-check/`. Each frame was captured at 390×844 (`390x844/`) and 820×1180 (`820x1180/`). They come from the real activity flow, with the deck paused and the scene frozen at exact clip times, plus the dev harness (`/dev/instruction-scene?clip=stapu-champion-l1`). I looked at every frame.

Common to all frames: she faces the phone, hands on her hips, elbows out. The trunk is upright and level. The chalk court is clear of the card panel. The chair is behind her on her left.

**Size differences:**
- At 820×1180 both friends and the whole champion are in frame.
- At 390×844 the friend at the left edge and the champion at the right edge are partly cut, and the scoreboard covers the champion's head.
- The scoreboard never covers her.

**Card 1**
- **card1-a-stance-R:** on the right leg, left foot just lifted off its spot beside the right foot. Both boxes are drawn and unlit; the stone sits in front of the standing foot inside its chalk ring.
- **card1-b-reach-mid-R-side:** left foot in the air, travelling out toward the glowing side box (viewer's right). Right foot flat; pelvis level.
- **card1-c-touch-R-side:** left toes inside the glowing side box, heel up. Right knee softly bent, right foot flat.
- **card1-d-home-R-side:** left toes resting home beside the right foot. The side box dims; the stone slides toward it.
- **card1-b-reach-mid-R-cross:** left knee raised and the shin passing in front of the right shin, heading for the glowing cross box (viewer's left).
- **card1-c-touch-R-cross:** left toes inside the glowing cross box, in front of and beyond the right foot. Right knee bent, pelvis lowered and level.
- **card1-d-home-R-cross:** toes back home. The cross box dims; the stone slides toward it; the scoreboard shows two stones.

**Card 2**
- **card2-a-start:** two-foot start, hands on hips, both feet flat. No scoreboard; the court is unlit.
- **card2-b-shift-R:** weight moving over the right foot, both feet flat.
- **card2-c-stance-R:** on the right leg, left foot lifted about 6 cm. Pelvis level.
- **card2-d-stance-held-R:** the same stance, held still. The chair is clearly visible behind her on her left.

**Card 3** (half speed, with the push-in)
- **card3-a-stance-R:** on the right leg, with a warm glow on the right hip.
- **card3-b-reach-mid-R-side:** the foot travelling out to the glowing side box.
- **card3-c-touch-R-side:** left toes inside the side box, heel up.
- **card3-d-home-R-side:** foot home; the stone moves to the side box.

**Card 4**
- **card4-a-stance-R:** on the right leg. A dashed chalk arrow runs from her home spot forward, in front of the standing foot, to the cross box.
- **card4-b-reach-mid-R-cross:** knee raised, the left shin crossing in front of the right shin. The cross box glows.
- **card4-c-touch-R-cross:** left toes inside the cross box. Right knee bent; pelvis lowered and level.
- **card4-d-home-R-cross:** back home; the stone sits in the cross box.

**Card 5** (plumb line)
- **card5-a-stance-R:** a marigold plumb line runs from the right ankle up through a ring at her hip mid-point; the line is vertical.
- **card5-b-reach-mid-R-side**, **card5-c-touch-R-side**, **card5-d-home-R-side:** the side tap; the hip ring stays on the line.
- **card5-b-reach-mid-R-cross**, **card5-c-touch-R-cross**, **card5-d-home-R-cross:** the cross tap; the hip ring stays on the line while the knee bends.

**Card 6**
- **card6-a-stance-R:** on the right leg. The scoreboard has six slots.
- **card6-b-reach-mid-R-side** and **card6-c-touch-R-side:** the side tap, toes inside the box.
- **card6-d-home-R-side:** home; the stone count goes up.
- **card6-e-both-feet-pause:** both feet flat, weight in the middle; four stones counted.
- **card6-f-stance-L:** on the left leg, right foot lifted. The court is mirrored: the side box is on the viewer's left.
- **card6-b-reach-mid-L-side**, **card6-c-touch-L-side**, **card6-d-home-L-side:** the mirrored side tap with the right foot.
- **card6-b-reach-mid-L-cross**, **card6-c-touch-L-cross**, **card6-d-home-L-cross:** the mirrored cross tap. The right foot passes in front of the left shin into the box on the viewer's right. The scoreboard reaches six.

**Dev harness**
- **harness-a…d (7 frames):** the same card-1 instants in the harness's 390×640 box. These match the real-flow frames.

The console showed one 404 per run. The dev server logged none, so it is a browser-side request (font or favicon), not this scene.

## 8. Checks run

- `npx tsc --noEmit`: 0 errors.
- `npx eslint` on every new or edited file: clean. The three remaining errors are already in `nagada-duel-anatomy.test.ts` and `kabaddi-pitch.ts`.
- `npx vitest run src/components/games/shared/instruction-scene`: 60 of 61 pass. The one failure is the Zanskar count line in §1.7.
