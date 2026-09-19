# The Bihu Boat Race — real-device QA checklist

For a human tester on a real phone/laptop with a real camera. Everything below
needs an actual body in front of an actual camera — none of it is covered by
the automated suite (`src/games/bihu-boat-race/*.test.ts`), which runs on
synthetic landmark traces with a fake clock.

**Setup:** put the phone on the floor to your side, about 2 metres away, so it
sees you from the side. Lie face down on a mat with your arms stretched
forward, elbows bent in close to your body at rest. Nothing in this game asks
you to stand or balance.

Numbers this run should produce: **15 base strokes**, a **6-stroke Final
Stretch** at 0:20, **3 river reeds** available (five clean strokes in a row,
three times), ceilings **120 base / 75 bonus / 195 total**.

---

## Calibration

- [ ] Lying face down, side-on, elbows bent in close — calibration locks
      within about a second and the round starts.
- [ ] Lying on your **back** never passes (the camera never reads it as
      face-down arm geometry the round expects — record what message you see).
- [ ] Sitting up, or standing in frame with your arms hanging naturally
      (straight, not bent), never passes — the message asks you to rest with
      elbows bent in.
- [ ] A **front-facing** camera framing (shoulders spread wide) never passes,
      and the message asks you to reposition to the side.
- [ ] Cover one wrist with a sleeve or cushion: calibration refuses, and the
      on-screen joint checklist names the specific joint ("Right wrist"), not
      a generic "get in frame".
- [ ] Step out of frame for ~30s: calibration times out and shows the tip
      "Put the phone on the floor to your side, about 2 metres away. Lie face
      down with your arms stretched forward." Retry works cleanly — no stuck
      progress bar, no leaked baseline from the previous attempt.

## The compensation check (the core of this pass)

- [ ] **Arch your back and lift your chest, keeping your arms completely
      still.** The stroke counter must NOT advance. (This is the trick the
      build spec calls out — see "Detection findings" below for why the code
      already resists it.)
- [ ] Do a real stroke but let a **small, natural** chest lift happen with it
      (most people do this a little). Every rep should still score — a small
      lift shouldn't cost you anything.
- [ ] **Only reach, never pull** for a full run — no score? Confirm the
      counter stays at 0 and the round still completes normally.
- [ ] **Reach a bit short each time — can you still score late in the game?**
      The oar-handle target visually drifts further out as the round goes,
      but the REAL reach requirement never gets harder — a consistent partial
      reach should either always score or never score, not degrade over time.
- [ ] Use only one arm the whole round: the counter should not advance (both
      arms are required together), and this should be visible in the
      diagnostics (`?debug=1`) rather than silently swallowed.
- [ ] Flare your elbows out to the side instead of pulling straight back to
      your hips. **Known finding:** this currently reads the same as a clean
      pull (see Open Items) — note whether it feels like it should count.

## Marker and Joint Focus

- [ ] The glowing oar-handle target sits ahead of your hands and drifts
      further out stroke by stroke — purely visual, never a harder target.
- [ ] Side-on prone, there is **one** ring on the wrists (or elbows) and
      **one** on the shoulders — never four rings fighting each other.
- [ ] At full reach your hands may leave the frame: the ring fades rather than
      jumping to a stale spot, and the mini body map stays on screen.
- [ ] During the reach half the body map reads "Shoulders · Reach"; during the
      pull half it reads "Upper back · Shoulder blades".
- [ ] The range gauge percentage climbs as your arm travels and reads ~100%
      right as the stroke scores.

## Sound and accessibility

- [ ] **Keep your face down the whole run — can you follow it by sound
      alone?** (target-appear ripple, a stroke-scored splash, a rhythm-break
      buzz, the reed-collected chime, the Final Stretch horn, the end chime).
      You are face down and can barely see the screen, so sound has to carry
      this game.
- [ ] The Mute button is visible the whole time and genuinely silences
      everything — tones, voice and chimes.
- [ ] Turn the voice on and off and compare: a cue sound must never be delayed
      or masked by a voice line.
- [ ] The intro line ("Keep your chin down and lift gently — don't arch your
      lower back hard") plays on the first run of a session and NOT on a
      replay in the same session.
- [ ] A miss says something encouraging (e.g. "The rival edges ahead — catch
      the next stroke!") — never "OUT", never a red cross.
- [ ] Text is readable at arm's length (≥18px), nothing flashes more than
      three times a second, and colour is never the only signal.
- [ ] With OS-level "reduce motion" on, the particle burst stops rather than
      fighting the setting.

## Final Stretch (the 8-second special at 0:20)

- [ ] It fires at exactly 0:20 **even if you have done nothing at all** so
      far.
- [ ] Six rapid strokes are offered, each worth more than a base stroke, and a
      good performer can land all six.
- [ ] The rival-boat gap readout is display-only and never changes the score.
- [ ] A base stroke still mid-pull when 0:20 hits is credited on its merits,
      not silently discarded.

## Lifecycle

- [ ] Switch to another tab / lock the phone mid-round: the round pauses, and
      resumes from exactly where it froze with no lost or doubled cue.
- [ ] Switch tabs several times quickly: still no lost or doubled cue.
- [ ] Deny camera permission, or unplug/disable the camera mid-round: a
      friendly message appears and **no score is saved**.
- [ ] Move out of frame for more than ~2s: "Come back into view" appears on a
      neutral panel (not a red failure), and play resumes when you return.
- [ ] Have a second person walk through the frame: note whether tracking stays
      on the calibrated person or jumps. (Single-pose tracking is owned by
      MediaPipe upstream — record what happens, do not expect a fix here.)
- [ ] Dim the room right down: note whether the game becomes unusable and
      whether any low-light hint appears. (No low-light hint is implemented
      yet — this is an open item, shared with every other game in this repo.)
- [ ] Start, back out, and start again 20 times: no crash, no leak, no
      lingering pause registration.
- [ ] Double-tap Start: exactly one round runs.
- [ ] Does the screen dim or lock during a 30-second round? (No Screen Wake
      Lock is implemented anywhere in this repo — open item, shared.)

## Performance (needs a real device — not measurable in CI)

Open the round with `?debug=1` and record:

- [ ] Render fps during play (target: smooth, no visible stutter).
- [ ] Average ms/frame for the game canvas and for the fun canvas (target
      ≤3ms each).
- [ ] Pose fps with `?fun=0` vs with the fun layer on — the difference should
      be small.

Automated proxies, for reference only (no camera, no GPU, no MediaPipe — these
are lower bounds and a real device will be slower):

| What | Measured |
|---|---|
| Bihu Boat Race activity engine frame handler, full 30s round | ~0.001–0.003ms per frame (1500 frames, 1–5ms total, no-op canvas) |

## Scoring sanity

- [ ] A flawless run reports 15/15 strokes, 3/3 river reeds, 6/6 Final
      Stretch strokes (120 base + 75 bonus = 195 total).
- [ ] Doing nothing for 30s still completes the round and produces a report,
      with copy that points at framing rather than a training cue.
- [ ] Run the same session twice with `?fun=0` and with the fun layer on — the
      reported numbers must be identical.
- [ ] The Bihu Oar is presented when at least one river reed is earned, and
      "Your best so far" survives a page reload.

## Open items carried from the automated matrix (see final report for detail)

- [ ] A stroke that stops ~20 degrees short of full straight arms can
      occasionally register a false clean stroke under WORST-CASE ("heavy")
      camera jitter only — not under a realistic home setup ("medium" jitter,
      the column matched to real-world MediaPipe noise). Try a deliberately
      short, "almost straight" reach repeatedly and see if you can trigger an
      unexpected score.
- [ ] Elbows flared out to the side score identically to a real pull-to-hip —
      the detector only reads the elbow's bend angle, not whether the elbow
      travelled backward toward the hip. Confirm whether this is acceptable
      for launch or needs a follow-up with hip tracking added.

## Orb feedback (green reach / pull orbs, red chest zone)

Play with the fun layer on (default). Orbs are a picture of what the game
already decided — they never change your score.

- [ ] The green **reach** orb sits just ahead of your hands, in the direction
      you reach, and does not drift while you move.
- [ ] Once you reach, the reach orb fades and **two pull orbs** appear at your
      hips; they stay put until the stroke ends.
- [ ] The orbs **burst only on a good stroke** (the score goes up at the same
      moment). A missed, early or late stroke gets no burst, and the next stroke
      starts again at the reach orb with no pull orbs left over.
- [ ] Try reaching, then stopping before you pull: the next cue starts clean at
      the reach orb.
- [ ] The **red zone** above your chest: arch your chest off the mat on purpose.
      Expected today: it stays dark, because the game does not yet detect a
      chest lift (see the open items). When that detection exists it should
      light with the words "Keep your chest down" (a nudge, not a failure).
- [ ] **By ear, face down:** you can follow it with your eyes closed — a rising
      note for the reach orb, two quick notes for the pull orbs, the game's own
      chime when the stroke scores, and a low double-pulse for the red warning.
- [ ] **Mute** silences the orb tones as well as the game sounds.
- [ ] Readable at arm's length on a phone: orbs are large enough to see, and the
      words "Reach forward" / "Pull to your hips" are legible.
- [ ] With reduced motion on, orbs do not pulse and no particles fly.
- [ ] Open the game with `?fun=0`: no orbs, and the game's original round
      target still shows; scoring is identical.

## World (Prompt E)

Contact sheet: `docs/worlds/bihu-boat-race-contact-sheet/`. Real-browser gates: `docs/worlds/bihu-boat-race-verify.json`.

- [ ] Does the world react to every rep? (burst at the wrists; your boat surges ahead of the rival on a clean stroke, the rival edges back on a miss and always catches up gently)
- [ ] Can you tell the three acts apart without reading the banner? (grey morning mist, bright open water, warm race-finale light)
- [ ] Does the Final Stretch feel bigger? (gold sky, finish-line bunting over the water, riverbank crowd)
- [ ] Can you complete the whole activity with your eyes closed (lying face down)? Every cue, clean stroke, river reed, act change and Final Stretch start/end must be audible and distinct.
- [ ] Does a river reed fly to the top-right tally, and does the tally pop once?
- [ ] "Almost — keep rowing!" is the only reaction to a miss (no red, no cross, no buzzer).
- [ ] The cosmetic surprises (dolphin, egrets, ferry, hills, fisherman, rhino) are drawn shapes, only between cues, never in the Final Stretch.
- [ ] `?scene=0` removes the backdrop only; `?fun=0` removes everything; reduced motion keeps a visible fade per rep.
- [ ] End screen: reeds count up, Bihu Oar shown when earned, "Your best so far", one large "Perform again".
