# The Zanskar Ice Crossing — real-device QA checklist

For a human tester on a real phone/laptop with a real camera. Everything
below needs an actual body in front of an actual camera — none of it is
covered by the automated test suite (`src/games/zanskar-ice-crossing/*.test.ts`),
which uses synthetic landmark traces.

Setup: lie on your back, side-on to the camera, about 2 metres away, knees
bent, feet planted, mat or soft flooring recommended.

## Calibration

- [ ] Lying flat (hips down, no bridge) never passes calibration.
- [ ] Sitting or standing in frame never passes calibration.
- [ ] Covering one knee with a hand/chair — calibration correctly refuses,
      and the on-screen joint checklist names the specific missing joint
      (e.g. "Right knee") rather than a generic message.
- [ ] Calibration times out gracefully after ~30s in an empty/wrong pose,
      shows the tip "Place the phone on the floor to your side, about 2
      metres away. Lie on your back, knees bent, and lift your hips," and
      Retry works cleanly (no stuck progress bar, no leaked baseline).

## The core compensation-trick check

- [ ] **Rock your pelvis (or push your whole bridge higher) without ever
      actually marching a knee.** This must NOT score any clean marches —
      confirm the march counter never advances while you do this.
- [ ] **Let your hips sink slowly on purpose** during a march — when does
      scoring stop, and does the amber "Lift your hips" line appear? It
      should catch a genuinely sustained sag quickly, but a single brief
      wobble should not instantly kill an otherwise-clean march.
- [ ] **Hover your hips right at the bridge line** (neither clearly up nor
      clearly down) for several marches — does the on-screen hip-line
      indicator flicker rapidly between blue and amber? It should settle,
      not strobe.
- [ ] Lift BOTH knees together at once a few times — confirm this never
      credits more than one march.
- [ ] Slide a foot along the floor instead of lifting the knee — confirm
      this is never credited as a march.

## Sound and accessibility

- [ ] **Close your eyes for a full 30-second run** — can you follow the
      whole thing by sound alone (left/right cue tones, a clean-march sound,
      a hip-sag sound, a crystal-collected chime, the Frozen Crossing
      wind)? You are lying on your back looking at the ceiling for this
      game, so sound has to carry it.
- [ ] Mute button is visible at all times during play and genuinely
      silences everything (tones, voice, chimes) when tapped.
- [ ] "Left"/"Right" is spoken only for the first two marches, not every
      march (should not become annoying/repetitive).
- [ ] The "Lift your hips" voice line does not repeat more than about once
      every 5 seconds even if you keep sagging.
- [ ] Text is readable at arm's length on a phone (≥18px), nothing flashes
      more than 3 times per second, and colour is never the only signal
      (the hip line and body map also change label/shape, not just colour).
- [ ] With OS-level "reduce motion" turned on, the frost/particle effects
      calm down or disappear rather than fighting the setting.

## Frozen Crossing (the 8-second special moment at 0:20)

- [ ] Wind/snow visuals build up but never obscure the hip line or the
      active knee's spotlight.
- [ ] The transition out of the Frozen Crossing (wind drops, light returns)
      reads as a clear, satisfying "we made it" beat.

## Lifecycle

- [ ] Switch to another app/tab mid-round on a phone — the game pauses (no
      cues lost, no double-scoring) and resumes correctly on return.
- [ ] Walk out of frame for a couple of seconds — a friendly "come back
      into view" message appears; walk back in and the round picks up
      normally.
- [ ] Deny camera permission (or unplug/disable the camera) — a friendly
      error message appears; no score is saved.
- [ ] Double-tap "Start" quickly — only one round starts, not two overlapping
      ones.

## End screen

- [ ] The Chadar Scarf appears only on a run with at least 1 ice crystal.
- [ ] "Your best so far" reflects a real previous run on this device (try
      two runs back-to-back).
- [ ] The friendly fact ("your hips stayed up for X of Y marches") reads
      correctly and matches what you actually did.

## Known, logged limitations (not expected to be fixed by this checklist)

- The Frozen Crossing's 8th (last) scheduled march lands exactly at the
  crossing's own end time and can never actually resolve — see
  `scoring.ts`'s `REACHABLE_FROZEN_MARCHES` doc comment. A perfect run tops
  out at 7/8 Frozen Crossing marches (bonus ceiling 76, not the build
  prompt's nominal 84). This is a scheduling quirk, not a detection defect,
  and the build prompt's cue-timeline freeze rule does not permit changing
  when marks are scheduled to fix it here — flagged for Govind's call.
- Under heavy (worst-case synthetic) jitter specifically, the pelvis-rock
  compensation trick can very rarely (observed ~1-in-20 on one seed) still
  register a false-positive march from pure per-frame sensor noise
  coincidence, not from the trick itself. Two tuning attempts did not
  eliminate this without adding unjustified extra lift-threshold margin;
  logged as an open item rather than force-gated.

## Orb feedback (green march orb + hip line)

- [ ] Does the green orb sit above the called (marching) knee, at about the height the knee has to lift to?
- [ ] Does the label name your own called side (Left knee up / Right knee up), on the correct side of the mirrored screen?
- [ ] Does the orb burst (checkmark + "Good march") only on a march that counts, and never on a missed or faulted one?
- [ ] Does the hip line stay blue and solid while your hips are up, and turn red (dashed, with "Lift your hips back to the line") when you drop your hips on purpose?
- [ ] Does it turn blue again when you lift back up, without flickering when your hips hover at the line?
- [ ] Does the green orb disappear while the line is red, and come back once the line is blue?
- [ ] Is the orb and the line readable at arm's length on a phone (size, contrast, word size)?
- [ ] With `?fun=0`: no orbs, and the original hip line and knee ring are shown as before.

## World (Prompt E)

Contact sheet: `docs/worlds/zanskar-ice-crossing-contact-sheet/`. Real-browser gates: `docs/worlds/zanskar-ice-crossing-verify.json`.

- [ ] Does the world react to every rep? (burst at the knee, warmth halo pulses on the trekker, the frost at the edges is pushed back)
- [ ] Can you tell the three acts apart without reading the banner? (blue before dawn, grey morning, windy pale light)
- [ ] Does the finale feel bigger? (snow sweeps across, the sky warms to first light over the gorge)
- [ ] Can you complete the whole activity with your eyes closed (lying on your back)? Every cue, clean march, ice crystal, act change, the finale and "Lift your hips" must be audible and distinct.
- [ ] Does an ice crystal fly to the top-right tally, and does the tally pop once?
- [ ] "Almost — keep marching!" is the only reaction to a miss (no red, no cross, no buzzer).
- [ ] `?scene=0` removes the backdrop only; `?fun=0` removes everything; reduced motion keeps a visible fade per rep.
- [ ] End screen: crystals count up, Chadar Scarf shown when earned, "Your best so far", one large "Perform again".
