# Bhangra Kickback "How it Works": standing bent-leg kickback

Status: built and verified. `npx tsc --noEmit` is clean. `npx vitest run src/components/games/shared/instruction-scene` passes 7 files and 35 tests, and the Nagada, Kabaddi and Bihu tests are unchanged. The wider run over `src/games/bhangra-kickback`, `src/components/games/shared` and `src/config` passes 36 files and 491 tests. ESLint is clean on every file added or changed.

## Files

Added:
- `src/components/games/shared/instruction-scene/clips/bhangra-kickback.ts`: the clip. It holds the solved standing, shift and arm tables, the seven-phase kick, `BHANGRA_KICKS`, the six chapters and `scoredMovement`.
- `src/components/games/shared/instruction-scene/props/bhangra-kickback-props.ts`: the marker ring, the "+1 kick" and "DHOL BEAT" pops, the dhol-beat tally, the card-3 hip glow and the card-5 back line.
- `src/components/games/shared/instruction-scene/bhangra-akhara.ts`: the drawn room. It has the sky, wheat, mud-brick wall with door and marigolds, swept earth, a charpai with a dhol, and the village chair placed from `BHANGRA_RAIL`.
- `src/components/games/shared/instruction-scene/__tests__/bhangra-kickback-physical-rules.test.ts`: uses the real rig, samples every 50 ms over every chapter, prints the pass/fail table, and reports detection through the real engine.
- `src/components/games/shared/instruction-scene/__tests__/bhangra-kickback-anatomy.test.ts`: checks the clip's authored data.
- `scripts/tmp-shoot-bhangra.mjs`: the screenshot script, modelled on `tmp-shoot-bihu.mjs`.

Changed (one row or branch each):
- `clips/registry.ts`, `props/registry.ts`: one Bhangra row each.
- `settings.ts`: adds `BHANGRA_AKHARA_ROOM` and `BHANGRA_KICKBACK_SCENE`, and registers `'bhangra-kickback'`.
- `instruction-world.ts`: adds the `'bhangra-akhara'` setting, its FRAMING row, `'evening'` lighting, the room branch, and chair placement in `measureFocus`. For this setting only, the card-3 push-in centres on the hips. `framingOf` now also returns `shiftX`, an additive field. Every other setting's code path is unchanged; a diff against a pre-edit snapshot shows only additions.
- `src/config/isotropy/instruction-deck.ts`: the Bhangra deck is now the six chaptered cards, each with an `ms`.

Nothing in `src/games/bhangra-kickback/` was changed.

## Pose numbers (measured on the real rig)

| | Start | End of BEND | TOP |
|---|---|---|---|
| Working thigh, behind vertical | −1.5° (1.5° forward, soft knee) | 0.0° (−3.2 to 0.0° throughout the bend) | 26.5° |
| Working knee interior | 176.0° | 90.4° | 90.4° |
| Working heel vs knee | 38.6 cm below | level (0.0 cm) | 17.2 cm above |
| Working hip abduction / rotation | 0.0° / 0° | 4.7° / ≤ 1.3° | 5.3° / ≤ 1.3° |
| Working foot | flat on the floor | 33.2 cm off the floor | 61.4 cm off the floor |
| Standing knee | 176.0° | 172.6° | 172.6° |
| Standing foot drift | 0.0 cm | ≤ 0.1 cm | ≤ 0.1 cm |
| Trunk tilt (sagittal / sideways) | 0.00° / 0.00° | 0.00° / 0.00° | 0.00° / 0.00° |
| Pelvis level | 0.0 cm | 0.0 cm | 0.0 cm |
| Hands (wrist drift) | on the rail | ≤ 0.1 cm | ≤ 0.1 cm |

Why the numbers look the way they do:
- With the trunk vertical, this rig's rest thigh and shin lean back 12.01° and 12.07°, putting the feet 16 cm behind the hips. The legs are therefore posed explicitly: `hip.flex = 12.01 − thigh`, `knee.flex = shin − 12.07`.
- The rest foot has its heel 2.2 cm up. `ANKLE_FLAT` 7.771 was solved on the sole mesh, and puts heel and ball within 0.01 cm.
- `ANKLE_TWIST` −8 turns the toes from about 12° out to about 6° out.
- `HIP_ABDUCT_0` −2.13 stands each foot directly under its hip.

The weight shift uses the one-leg-stance technique: `SHIFT` 0.045 moves the pelvis 7.7 cm. The planted-leg tilts are solved at five shift values, not approximated, and both ankles stay put to within 0.1 cm. The hands stay on the rail through the shift because the arms are re-solved at nine shift values. Elbows run 159–175°.

The standing knee is 172.6° on one leg. That matches kriya-v3's `SOFT` 4, which is 4° on each segment.

## FRAMING row

```ts
'bhangra-akhara': { bodyHeight: 0.56, floor: 0.14, viewYawDeg: -80, shadow: 0, tiltDeg: 5, shiftX: 0 },
```

- `viewYawDeg` −80: negative, because this kit's positive yaw turns her left side toward the reader and she must face the LEFT edge. It stops 10° short of a true profile, chosen on screen: the leg's backward travel still lands across the screen, and the far (right) leg's kick stays visible behind the standing leg.
- `tiltDeg` 5: shows the floor under her feet, and gives the card-3 push-in its stage.
- `floor` 0.14: keeps her feet above the card panel even during the push-in.
- `shiftX` 0: keeps the kicking foot inside the frame, at the cost of cutting the chair at its seat on a phone.
- She fills about 58% of the container height. Lighting is the existing `'evening'` preset.

## Pass/fail table (bhangra-kickback-physical-rules.test.ts)

```
[PASS] Standing foot        ankle/toe drift ≤ 0.1 cm (need ≤ 0.5); sole -0.00–0.00 cm (floor ± 0.5); heel ≤ 0.0 cm (never lifts)
[PASS] Feet return          set-down foot 0.1 cm from its start spot (need ≤ 1); heel vs ball ≤ 0.0 cm (flat)
[PASS] Nothing below floor  lowest vertex or bone -0.0 cm (floor = 0)
[PASS] BEND                 thigh -3.2–0.0° from vertical while bending; knee at bend end 90.4–91.9°
[PASS] TOP                  thigh 26.5–26.5° behind vertical; knee 90.4–90.4°; heel 17.2–17.2 cm above knee; foot ≥ 61.4 cm off the floor
[PASS] In-plane             working hip abduction 4.7–5.5° (≤ 5 at bend end: 4.7–4.7°); rotation ≤ 1.26°
[PASS] Trunk                tilt ≤ 0.00° sagittal, ≤ 0.00° sideways; head turned ≤ 0.00°
[PASS] No forward push      hip centre forward drift ≤ 0.0 cm = 0.000 thigh-lengths (need ≤ 0.05)
[PASS] Pelvis level         hip-height difference ≤ 0.0 cm
[PASS] Hands                wrists ≤ 0.1 cm from their start spots on the rail (need ≤ 1); palm-to-rail gap -0.01–0.02 cm (touching, 0.2 cm tolerance, ≤ 1)
[PASS] No collision         legs never touch: upper inner thighs ≥ 1.0 cm apart (1.0 standing still, the rig's own); ≥ 4.1 cm below the upper thigh (need ≥ 3); kicking shin/foot ≥ 6.0 cm from trunk and arms; legs and body ≥ 6.9 cm from the chair
[PASS] Alternation          legs by card: RL | – | R | L | R | RLRLRL
[PASS] Pacing               bend+kick 496–700 ms vs lower+set 673–1550 ms
[PASS] Marker               knee 0.00–0.00 cm from the ring centre (view plane, need ≤ 3); ring tube ≥ 0.8 cm from the skin
[PASS] Streak               DEMO_STREAK_WINDOW 3 = GAME.STREAK_WINDOW 3; tally cap 3 = REACHABLE_DHOL_BEATS 3
```

## Detection report (demo camera view, report only)

The demo's hips and knees are projected through the demo camera itself: yaw −80°, tilt 5°, field of view 40°.

| Kick | Peak extension | Past 0.35 | Back under 0.12 after descent | End | Lean (max) | Counts |
|---|---|---|---|---|---|---|
| card 1 R, 2.4 s | 0.421 | 500 ms | 230 ms | −0.023 | 0.000 | yes |
| card 1 L, 2.4 s | 0.453 | 550 ms | 260 ms | −0.024 | −0.051 | yes |
| card 3 R, 2.4 s | 0.421 | 500 ms | 230 ms | −0.023 | 0.000 | yes |
| card 4 L, long hold | 0.453 | 1350 ms | 470 ms | −0.024 | −0.051 | yes |
| card 5 R, 2.4 s | 0.421 | 500 ms | 230 ms | −0.023 | 0.000 | yes |
| card 6 R, 2.4 s | 0.421 | 500 ms | 230 ms | −0.023 | 0.000 | yes |
| card 6 L, 2.4 s | 0.453 | 550 ms | 260 ms | −0.024 | −0.051 | yes |
| card 6 R, 2.0 s | 0.421 | 410 ms | 200 ms | −0.023 | 0.000 | yes |
| card 6 L, 2.0 s | 0.453 | 460 ms | 220 ms | −0.024 | −0.051 | yes |
| card 6 R, 1.7 s | 0.421 | 350 ms | 170 ms | −0.023 | 0.000 | yes |
| card 6 L, 1.7 s | 0.453 | 400 ms | 190 ms | −0.024 | −0.051 | yes |

The hip-forward measure peaks at 0.027 thigh-lengths, against a limit of 0.05.

The same landmarks were also fed through the real, unmodified engine, with one demo kick per cue at the cue's own pace. The engine credited:
- 10/10 clean base kicks;
- 6/6 Baisakhi Beat kicks;
- 3/3 dhol beats;
- no faults.

## Screenshots (390×844 phone, real activity flow, deck paused, scene frozen)

- `card1-a-start`: Standing tall, side-on, facing left. Both hands on the chair's top rail, feet flat and apart, knees soft, trunk upright. The dim ring waits behind the right knee. Tally reads 0/3 · 0 kicks.
- `card1-b-bend-end-R`: Weight over the left foot, which is flat. Right thigh vertical, knee bent to about 90°, shin horizontal behind with the heel level with the knee, right foot in the air. Ring lit around the right knee, hands on the rail.
- `card1-c-top-R`: Right thigh well behind the hip, knee still about 90°, shin pointing back and up with the heel above the knee, knee inside the ring. Left foot flat, trunk upright, hands on the rail. The dhol's end shows at the right edge, clear of the foot.
- `card1-d-mid-lowering-R`: Right thigh partway back to vertical with the knee still bent and the foot high behind. Standing foot flat, trunk upright.
- `card1-e-top-L`: The left (near) leg at the top: thigh behind the hip, heel above the knee, knee in the ring, right foot flat. Tally shows 1 kick.
- `card2-a-start`, `card2-b-held`, `card2-c-held-late`: The same still start pose in all three: side-on, hands on the rail, feet flat, upright.
- `card3-a-start`: Start pose with the orange glow over the working hip and seat. The push-in is beginning.
- `card3-b-bend-end-R`: Slightly pushed in, glow on the hip and seat. Right thigh vertical, knee 90°, foot up behind. This is the BEND stage on its own.
- `card3-c-top-R`: Pushed in, glow on the hip and seat. Bent right leg driven back and up, knee in the ring. Feet stay above the card panel.
- `card3-d-mid-lowering-R`: Pushed in. Thigh coming back down, knee still bent.
- `card4-a-start`: Start pose.
- `card4-b-bend-end-L`: Left thigh vertical, knee 90°, foot up behind, right foot flat.
- `card4-c-top-L`: Middle of the long (900 ms) hold at the top. Left thigh behind the hip, heel above the knee, knee in the ring.
- `card4-d-mid-lowering-L`: Halfway through the slow (1 s) lowering. Thigh halfway to vertical, knee bent.
- `card5-a-start` to `card5-d-mid-lowering-R`: A straight, glowing plumb line just behind her back, from hips to shoulders. Her back stays on it at start, bend end, top and mid-lowering.
- `card6-a-start` to `card6-d-mid-lowering-R`: The first right kick at 2.4 s. Same shapes as card 1.
- `card6-e-dhol-beat-1`: The third kick is back down and "DHOL BEAT" pops over the wall to the right of her head. Tally 1/3 · 3 kicks. The right foot is being set down on its spot.
- `card6-f-top-fastest-R`: The 1.7 s right kick at the top, the same shape as the slow ones, knee in the ring. Tally 1/3 · 4 kicks.
- `card6-g-dhol-beat-2`: Sixth kick counted, "DHOL BEAT", tally 2/3 · 6 kicks, back in the start pose.
- `harness-a-start` to `harness-e-top-L`: The `/dev/instruction-scene?clip=bhangra-kickback` route at the card-1 instants. Same poses in a smaller frame, with the whole charpai and dhol visible.
- `tablet/card1-c-top-R`, `tablet/card1-e-top-L`, `tablet/card6-e-dhol-beat-1` (820×1180): The full room, with the charpai and dhol fully visible and clear of the kicking foot.

## What could not be matched exactly, and why

1. **The chair's distance.** The brief asks for "35–40 cm in front of her body" with the rail at hip height and arms almost straight. On this body, a rail at hip height with straight arms reaches only about 27 cm in front of her hip joints. Anything further means leaning, which the brief forbids. The rail top is at 89.4 cm, level with her hip joints, 26.7 cm in front of them and 14.6 cm in front of her belly. Elbows run 159–175°.
2. **The marker's exact spot.** At the engine's own `_markPos` (0.35 thigh-lengths behind the hip, at rest-knee height), a 25–28° top with extension ≥ 0.40 leaves the knee 4–5.5 cm from the marker. That breaks "knee within 3 cm". The ring is therefore centred where the knee arrives: 0.42–0.45 thigh-lengths behind the hip and 3.6 cm above rest-knee height. By the geometry (estimated, not measured by the test), the engine's spot sits about 5 cm from the centre, inside the ring's 7.7 cm radius.
3. **"≥ 3 cm between the legs at every point."** This rig's upper inner thighs are 1.0 cm apart when she simply stands still. The kick never brings them closer than that. Below the upper thigh (more than 25 cm from the hip joint) the legs stay ≥ 4.1 cm apart, and the free leg is 4.8° out from the midline to allow this. The groin, within 15 cm of the hip joint, is skin both legs share with the pelvis and is excluded.
4. **The dhol on a phone.** On a 390 px phone, only the drum's near end shows at the right edge. Placed any further in, it sits behind the kicking foot's path on screen. At tablet width it is fully visible.
5. **Marker colour.** The marker uses the Bhangra accent gold, as the brief asks. The live game draws its marker teal during the kick phase and gold during the lowering.
6. **Console error.** One console "404 (Not Found)" appears during the real activity flow. It is not an HTTP response from the page, the page's response listener recorded none, and the harness route has no error. Its source was not identified.
