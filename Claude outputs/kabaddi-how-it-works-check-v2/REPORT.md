# Kabaddi Raiders "How it Works": lifted-leg reverse crunch (v2)

## Files changed
- `src/components/games/shared/instruction-scene/clips/kabaddi-raiders-haryana.ts`: rewritten. Setup lift plays once (feet flat → tabletop over 0.8 s), then a tabletop ↔ tuck loop with a pelvis roll. The feet never go back to the mat.
- `src/components/games/shared/instruction-scene/props/kabaddi-raiders-haryana-props.ts`: rewritten. The marker sits at the top-pose knees, over the lower chest. There is a "+1 tuck" pop. The two stacked balls are gone; the tally is now a top-right "n tucks · r/3 raid pts" counter.
- `src/components/games/shared/instruction-scene/pose-solver.ts`: new opt-in `pelvisRollDeg`. The pelvis and lumbar block roll about `Bip01_Spine1`, and everything above it stays pinned. A clip that doesn't set it takes the old code path; Nagada output is byte-identical.
- `src/components/games/shared/instruction-scene/rig-map.ts`: `BodyRig.lumbarPivot` (`Bip01_Spine1` on the adult-female body).
- `src/components/games/shared/instruction-scene/clip-types.ts`: `Keyframe.pelvisRoll`, `InstructionClip.loopFromMs`.
- `src/components/games/shared/instruction-scene/clip-player.ts`: samples `pelvisRoll`; new `loopTime()` (whole clip once, then loop from `loopFromMs`).
- `src/components/games/shared/instruction-scene/instruction-world.ts`: uses `loopTime` and passes the pelvis roll. Kabaddi framing goes from `bodyHeight` 0.36 to 0.42. `framingOf` now also returns `viewYawDeg`.
- `src/components/games/shared/instruction-scene/instruction-stage.tsx`: dev-only `window.__instructionSceneT` freeze, used for these screenshots. It returns null in production.
- `src/components/games/shared/instruction-scene/__tests__/body-harness.ts`: passes the pelvis roll.
- `src/components/games/shared/instruction-scene/__tests__/kabaddi-raiders-haryana-physical-rules.test.ts`: the new pose checker (table below).
- `src/components/games/shared/instruction-scene/__tests__/kabaddi-raiders-haryana-anatomy.test.ts`: updated for the new timeline.
- `src/config/isotropy/instruction-deck.ts`: card 1 and card 2 copy.
- `scripts/tmp-shoot-kabaddi-v2.mjs`: screenshot script (uncommitted scratch, like the other `tmp-*`).

## Final pose numbers (measured on the real rig)
| | Tabletop (start) | Top of tuck |
|---|---|---|
| Hip flexion (thigh vs pelvis) | 90.0° | 117.0° |
| Pelvis roll | 0° | 18.0° |
| Thigh direction | vertical (90.0°) | 135° from the feet-side horizontal = 45° above horizontal, toward the head |
| Knee angle | 90.2° | 94.2° |
| Shin direction | level (0.0°) | 49.0° above horizontal, toward the feet |
| Knee position | over the hip, 45.2 cm up | 28.5 cm headward of the hip (0.69 × thigh), 40.7 cm up |
| Feet (ankle) height | 45.2 cm | 69.9 cm (29.2 cm above the knees) |
| Pelvis | on the mat (0.0 cm) | lifted 7.4 cm |

Thigh length is 41.1 cm. Timing: rise 700 ms, hold 400 ms, lower 1100 ms, tabletop pause 300 ms. The setup lift is 400–1200 ms and plays once.

Where this differs from the brief's table, and why:
- **Pelvis roll 18° instead of about 20–25°.** The roll pivots at the thoracolumbar joint, about 23 cm above the hips, so 18° already gives 7.4 cm of lift. The 5–8 cm lift was the target I matched.
- **Top thigh 135° instead of about 150°, so shin 49° instead of about 60°.** At 140° and 145° the body's skin tears at the back of the glute (visible spikes). At 135° it is clean. All check bands still pass.

## Pose check (50 ms samples, whole clip incl. setup)
| Check | Result | Detail |
|---|---|---|
| Feet off the mat | PASS | lowest ankle/toe from 1200 ms on: 45.2 cm |
| Tabletop | PASS | hip 90.0°, knee 90.2°, pelvis 0.0 cm |
| Top | PASS | hip 117.0°, knee 94.2°, pelvis lift 7.4 cm |
| Knees toward chest | PASS | 28.5 cm headward (need ≥ 24.7) |
| Shins up at top | PASS | 49.0°; feet 29.2 cm above knees |
| Upper body still | PASS | worst drift 0.0 cm |
| Legs together | PASS | knee gap 1.2 cm, ankle gap 0.1 cm, L/R 0.00° |
| No self-collision | PASS | knee to sternum surface ≥ 22.2 cm; nothing below the mat |
| Marker | PASS | knees 0.0 cm from ring centre in side view; ring tube 10.9 cm from nearest bone line (> 8 cm limb radius); ring 27.0 cm headward of hips |
| Pacing | PASS | lower 1100 ms > rise 700 ms |

## Rep detection (report only, engine unchanged)
The engine reads `_thighAngle`: the hip→knee vector's angle above the shoulder→hip floor line, frozen at calibration. A rep counts when the thigh sweeps at least asin(0.35) = 20.5° beyond the calibrated rest, holds there 60 ms with the shoulders down, and then returns to within asin(0.115) = 6.6° of rest. The RestGate then re-arms for the next cue.

I fed the demo's joints, projected side-on to 2D, through the real engine at the demo's own tempo, one rep per cue. In 2D the thigh reads 32.9° with feet flat, 90.1° in tabletop and 125.6° at the top.

- **Calibrated with feet on the floor** (what `calibration.ts` currently tells the patient on screen and by voice): **0/10 counted.** Tabletop alone already sits 2.8× past the marker. Rep 1 fails as `lower-timeout` and every later rep as `not-returned-to-rest`. The blocking threshold is the return-to-rest gate (`LOWER_TOL_K` = 0.115): tabletop is 57° from the calibrated rest, and the rest baseline only re-learns while the thigh is already within that tolerance, so it never adapts.
- **Calibrated in tabletop**: **10/10 base reps clean**, peak about 2× the target, shoulder gate never tripped. The calibration gate would accept tabletop (it checks "lying flat" and "knees bent" ≥ 8.6°).
- Decision for the product owner: calibration's text and voice still say "Knees bent, feet on the floor" and "legs relaxed". While they do, a patient who follows the new demo won't have reps counted.
- Tempo note: the demo rep takes 2.2 s. The live cadence drops to 2.0 s and then 1.7 s, so in later cues the next cue arrives before a demo-paced rep finishes lowering.

## Not done: needs a product decision
The 3D scene is one clip that loops behind all six cards. The cards don't drive it and nothing tells the scene which card is showing. Because of that:
- The setup lift plays once when the scene first appears, which is normally during card 1, not card 2.
- The "Shoulders stay flat" card has no special glow on the head, shoulders and arms. Every card shows the same loop.
Both need the card deck to tell the scene which card is up. That means optional props through `instruction-cards.tsx` and `isotropy-flow-shell.tsx`, which are shared by all five activities. It is outside this task's scope, so I stopped there.

## Screenshots (real card flow, 390×844 @2x, deck paused, scene frozen at the clip time)
- card1-a-tabletop: thighs vertical, shins level, feet about 45 cm in the air, pelvis flat, head/arms flat, ring waiting over the chest; "Knees to the marker" with the new copy.
- card1-b-top: knees inside the ring over the lower chest, feet above the knees, hips curled up off the mat, head/arms flat, "+1 tuck" pop, tally "1 tuck".
- card1-c-mid-lowering: legs halfway back, feet well off the mat, pelvis lowering, upper body unchanged.
- card2-0-setup-lift-start: knees bent, feet flat on the mat, legs together (the only frame with feet down); "On your back, legs lifted".
- card2-1-setup-lift-end: tabletop reached, feet off the mat.
- card2-a-tabletop: tabletop, ring glowing as the rep is called.
- card2-b-top: same top as card 1: knees in the ring, feet up, hips curled.
- card2-c-mid-lowering: legs lowering, feet off the mat.
- card3-a/b/c ("Shoulders stay flat"): same tabletop / top / mid-lowering; head, shoulders and arms flat in all three. No extra glow (see above).
- card4-a/b/c ("The final raid"): same three poses; feet off the mat in all.
- card5-a/b/c ("30 seconds"): same three poses; feet off the mat in all.
- card6-a/b/c ("Flexibility", Start button): same three poses; feet off the mat in all.

No screenshot shows a foot on the mat during a rep. Feet touch the mat only in card2-0, which is the one-time setup before the lift.
