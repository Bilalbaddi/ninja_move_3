# Bihu Boat Race "How it Works": prone reach-and-pull

## Decisions taken before building (answered by you)
- **Cue order:** the handle glows while the elbows are at the hips, the arms reach out to it, then pull back. This matches the engine's cue → reach → pull order. Card 2 still holds full reach.
- **Tempo:** the brief's teaching paces (2.6 s; 2.6/2.1/2.1/1.7/1.7 s on card 6). The engine mismatch is reported below.
- **Cards:** the brief's 6 cards, each with its own duration. They replace "How long" and "What we read" for Bihu only. Card 6 says "The pace picks up in the Final Stretch" because the engine does not double the beat.
- **Card sync:** added through optional props. Nagada and Kabaddi pass none of them.

## Files
Created
- `src/components/games/shared/instruction-scene/clips/bihu-boat-race.ts`: the clip. It holds the fixed body pose, the 11-sample solved arm path, the strokes, and one chapter per card.
- `src/components/games/shared/instruction-scene/props/bihu-boat-race-props.ts`: the oar handle, the call glow, the "+1 stroke" and "RIVER REED" pops, the reed tally, the card-3 shoulder glow and the card-5 still line.
- `src/components/games/shared/instruction-scene/bihu-riverbank.ts`: the room. It has the evening sky, treeline, river, sandy bank, painted race boat and gamosa-bordered reed mat.
- `src/components/games/shared/instruction-scene/__tests__/bihu-boat-race-physical-rules.test.ts`: the pose checker (bones and skinned mesh) and the engine report.
- `scripts/tmp-shoot-bihu.mjs`: the screenshot script (scratch, like the other `tmp-*`).

Changed (shared, additive: Nagada and Kabaddi output is byte-identical, see below)
- `rig-map.ts`: clavicles mapped, for shoulder-blade retraction. An unposed clavicle behaves exactly as when unmapped.
- `clip-types.ts`: optional `ClipChapter` and `InstructionClip.chapters`.
- `clip-player.ts`: `chapterTime` and `chapterAt`.
- `instruction-world.ts`: the `bihu-riverbank` setting. A tilted stage group (only for a setting with `tiltDeg`), a width cap, and the card-3 push-in. A card clock built from `dtMs` that stops when the deck pauses and restarts when the card changes.
- `stage-props.ts`: optional `PropContext.stage` and `PropFrame.card`.
- `instruction-stage.tsx`, `instruction-backdrop.tsx`, `demonstration-backdrop.tsx`: pass through an optional `deck` prop.
- `settings.ts`, `clips/registry.ts`, `props/registry.ts`: Bihu rows.
- `scene-kit/lighting.ts`: a new `evening` preset.
- `instruction-cards.tsx`: an optional per-card `ms` and an optional `onDeckChange`.
- `isotropy-flow-shell.tsx`: holds the deck state and passes it to the backdrop.
- `src/config/isotropy/instruction-deck.ts`: an optional `ms` on a card, and the 6 Bihu cards.

## Camera orientation and thresholds (from the code)
- Calibration (`calibration.ts`): prone, **side-on**, camera low beside the mat (shoulders < 0.10 apart in x). The ready pose is **elbows bent ≤ 110°**.
- Detection (`activity.ts`): the average 2D shoulder–elbow–wrist angle of both arms.
  - Reach counts at **≥ 150°**; pull counts at **≤ 100°**. Joints below 0.4 visibility are ignored.
  - A stroke counts only as cue, then reach, then pull. Arms already at reach when the cue fires means **"early"**. A pull finishing in the last 25% of the window means "late".
  - Cues come every **1.43 s** (0–10 s), then **1.25 s** (10–20 s), then **1.3 s** (Final Stretch).

## Final pose numbers (real rig, left arm; the right mirrors it)
| | Full reach | End of pull |
|---|---|---|
| Elbow angle | 177.1° | 47.8° |
| Shoulder flexion (upper arm vs the feet-ward body line) | 171.2° | 18.8° |
| Elbow position | 24.1 cm ahead of the shoulder | 23.1 cm behind (0.95 × upper arm) |
| Hand (palm centre) | 51.6 cm ahead (0.99 × arm) | 0.1 cm on the head side of the shoulder, 19.2 cm out to the side |
| Elbow to torso (side to side) | n/a | 8.3 cm |
| Hands apart (palm centres) | 39.2 cm (shoulders 33.2) | 71.7 cm |
| Hand / forearm / elbow off the mat | 3.7 / 4.4 / 5.5 cm | 3.5 / 3.5 / 3.5 cm |

Body: pitch 89°, hips 17°, knees −17°, ankles −52°, neck 22°, head 10°. Clavicles are 0° at reach and 6° retracted at the end of the pull. The handle is 1.6 cm radius, 56.5 cm long, 7.0 cm off the mat, and sits 0.3 cm beyond the fingertips.

## Pose check (50 ms samples across all six chapters, bones + skinned mesh): all PASS
```
[PASS] Body still         drift ≤ 0.0 cm (need < 0.5)
[PASS] Body on mat        contact heights chest 0.0, pelvis 1.5, thigh 0.6, knee 4.6, shin 0.3, feet 1.2 cm; worst change 0.0 cm
[PASS] Legs not lifted    knees/feet rise ≤ 0.0 cm
[PASS] Face               lowest face vertex 2.2 cm above the mat
[PASS] Arms hover         hands 3.4–4.0, forearms 3.5–4.6, elbows 3.5–5.5 cm
[PASS] Nothing below mat  lowest vertex or bone 0.0 cm
[PASS] Full reach         elbow 177.1°; palm 0.99 × arm ahead; fingertip-to-handle 0.3 cm
[PASS] End of pull        elbow 0.95 × upper arm behind; elbow 47.8°; palm 0.1 cm head side of shoulder; elbow-to-torso 8.3 cm
[PASS] Palms              palm normal · down ≥ 0.957
[PASS] Symmetry           left vs mirrored right ≤ 0.000°
[PASS] No collision       hand-to-head ≥ 15.3 cm; forearm/hand-to-torso ≥ 8.0 cm; upper arm to ribs ≥ 2.1 cm
[PASS] Handle             closest hand vertex 0.3 cm from its surface (never inside)
[PASS] Smooth & holds     holds move 0.0 cm; worst 50 ms wrist step 1.43× its neighbours; every chapter starts at full reach
```

## Section 9: the demo through the real stroke engine (report only, engine unchanged)
- Side-on 2D angle: **177.1° at full reach** (needs ≥ 150) and **17.0° at the end of the pull** (needs ≤ 100). The shape crosses both thresholds.
- One demo stroke per cue at the demo's pace: **0/15 base strokes counted** (14 "early", 1 "missed-pull"); Final Stretch 5/6.
- Copying the card-1 loop at 2.6 s per stroke: **0/15** (early, missed-pull, missed-reach).
- The same path squeezed to 0.8 s per cue: **14/15 clean**, Final Stretch 6/6.
- **What blocks it is timing, not position.** A 2.6 s teaching stroke takes about 2.3 s from cue to finished pull. The engine wants the pull done about 1.0 s after the cue, and the next cue arrives 1.25–1.43 s later, while the arms are still out, so it is flagged "early".
- **For the PO:** the demo teaches the right movement at a learnable pace. A player copying that pace in the live activity will not score. The source doc's 2.6/2.1/1.7 s paces do not match the engine (see the header of `activity.ts`).

## Nagada and Kabaddi unchanged
Their physical-rules and anatomy tests were run with and without the new clavicle mapping. The printed output (full float precision) is **identical**. Nagada's "known gap" rows are pre-existing and unchanged.

## Other checks
- `npx tsc --noEmit`: 0 errors.
- eslint on the new files: clean.
- vitest over instruction-scene, isotropy config and Bihu: 187/188 pass. The one failure is `src/games/bihu-boat-race/hardening.test.ts` ("reduced motion gates…"). It string-matches `game-layer.tsx`, which had someone else's uncommitted edits before this session. This work does not touch it.

## Screenshots (390×844 @2x, real card flow, deck paused, scene frozen at the clip time)
Camera: side-on, turned 35° toward the head, raised 32°, head left and feet right. She fills about 75–80% of the width, above the card panel.
- card1-a-full-reach: face down, legs flat and still. Both arms straight past the head just off the mat, palms down, fingertips on the glowing handle.
- card1-b-mid-pull: elbows bending out and back. The near hand is travelling back beside the face; the far hand is clearly beside the head, not on it.
- card1-c-end-of-pull: near elbow at the waist, near hand beside the shoulder, palm down. The far hand is mostly hidden behind the far shoulder. "+1 stroke" is shown, the handle flashes, one streak dot is lit.
- card2-a / b / c (held start pose): identical full-reach frames, handle glowing, nothing moves.
- card3-a-full-reach: the start pose, push-in beginning.
- card3-b-mid-pull: pushed in 1.1×. An orange glow sits over the shoulders and upper back, arms mid-pull, all in frame.
- card3-c-end-of-pull: elbow at the waist, glow on, "+1 stroke". Handle, hands and feet all in frame.
- card4-a / b / c: reach, mid-pull, end of pull (then a clear 0.9 s pause).
- card4-d-mid-return: arms gliding forward again, hands beside the head (never through it), handle calling in cyan.
- card5-a-full-reach: the start pose.
- card5-b-mid-pull: a soft white line on the mat along her near side, chest to feet. Only the arms move.
- card5-c-end-of-pull: the same line, "+1 stroke", legs and body unchanged.
- card6-a / b / c: reach, mid-pull and end of pull on the rising-pace card.
- card6-d-fifth-stroke-reed: the 5th stroke lands, "RIVER REED" pops, and the tally at top right shows 1/3 reeds with the streak reset.

None of the screenshots shows lifted legs or chest, arms dragging, a hand through the head, uneven arms or palms up.

## What does not match the brief exactly, and why
1. **Hand "within 10 cm of the shoulder" at the end of the pull** is met along the body (0.1 cm). The straight-line distance is 20.3 cm, because the hand sits 19 cm out to the side. A straight-line 10 cm is geometrically impossible with a 45–90° elbow on these arm lengths; it would need about 20° or less. **"Hands shoulder-width or slightly wider"** at the end of the pull is not met: 71.7 cm vs 33.2 cm. Any W with a ≥ 45° elbow and the hand level with the shoulder puts the hands this wide.
2. **Knees** rest 4.6 cm above the mat and the pelvis 1.5 cm. Chest, thighs and shins touch (0–0.6 cm), and the feet are at 1.2 cm. That is the rig's shape lying flat; the checks are about staying still, which they do (0.0 cm).
3. **Mid-stroke elbow flare.** Mid-pull, the elbows swing about 24 cm out from the shoulders before tucking to 8 cm from the waist at the end. This is the natural Y-to-W path in the mat plane; the "no wings" rule is met at the end of the pull.
4. **Card 6** is 11.4 s and card 1 is 5.8 s, so the whole deck is about 33 s instead of about 17 s.
5. The Bihu deck no longer shows "How long" or "What we read" (your choice).
