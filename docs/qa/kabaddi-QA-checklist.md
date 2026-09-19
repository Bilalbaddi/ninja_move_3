# The Kabaddi Raiders of Haryana — real-device QA checklist

For a human tester on a real phone/laptop with a real camera. Everything below
needs an actual body in front of an actual camera — none of it is covered by
the automated suite (`src/games/kabaddi-raiders-haryana/*.test.ts`), which runs
on synthetic landmark traces with a fake clock.

**Setup:** put the phone on the floor to your side, about 2 metres away, so it
sees you from the side. Lie on your back with your knees bent and your feet
planted. A mat or carpet is recommended. Nothing in this game asks you to
stand or balance.

Numbers this run should produce: **10 base tucks** (a cue every 2.4 s,
then every 2.0 s, then every 1.7 s), a **6-tuck Final Raid** at 0:20,
**3 raid points** available (three clean tucks in a row, three times), 12
points per base tuck, ceilings **120 base / 63 bonus / 183 total**. The
on-screen tally counts BOTH parts together (a flawless run reads 16/16); the
Final Raid also shows its own "Final Raid · n/6". A tuck has 1.6 s to come back
down from the top (1.1 s in the Final Raid). The marker sits 0.35 thigh-lengths
above the resting knee (it was 0.45).

- [ ] Lie with your knees resting well up (a natural reverse-crunch rest) and
      do the whole round without ever fully flattening your legs: tucks still
      score, and if the knees never come all the way down a kind line says
      "Lower your knees all the way down, then curl up again" — never a red mark.

---

## Calibration

- [ ] Lying on your back, side-on, knees bent — calibration locks within about
      a second and the round starts.
- [ ] Lying **face down** never passes (the thighs are flat on the mat, so the
      knees-bent check refuses), and the message says to lie on your BACK with
      knees bent.
- [ ] Sitting up, or standing in frame, never passes.
- [ ] Lying on your back with your **legs straight out flat** never passes,
      and the message asks for bent knees.
- [ ] Deeply bent knees (heels pulled close to your seat) **do** pass — this
      must not lock anyone out.
- [ ] Cover one knee with a hand or a cushion: calibration refuses, and the
      on-screen joint checklist names the specific joint ("Right knee"), not a
      generic "get in frame".
- [ ] Step out of frame for ~30s: calibration times out and shows the tip
      "Put the phone on the floor to your side, about 2 metres away. Lie on
      your back with knees bent." Retry works cleanly — no stuck progress bar,
      no leaked baseline from the previous attempt.
- [ ] Phone resting at a slight tilt (propped against a book) still calibrates
      and still scores normally — the floor line is taken from your own
      shoulder-to-hip line, not from the image horizontal.

## The compensation checks (the core of this pass)

- [ ] **Lift your head and shoulders off the mat — an ab crunch — without
      moving your knees at all.** The tuck counter must NOT advance.
- [ ] **Push your hips up off the mat (a bridge) without bringing your knees
      toward your chest.** This must NOT advance the tuck counter. It used to
      score a perfect round.
- [ ] **Shuffle your whole body up the mat**, or nudge the phone, mid-round.
      Nothing should score from that alone, and a real tuck afterwards should
      still score normally.
- [ ] **Hug your knees with your arms — still tracked?** The spotlight ring
      should fade out rather than jump around, the mini body map stays on
      screen, nothing crashes, and no tuck is credited while the knees are
      hidden.
- [ ] **Hold your knees up over your chest and bounce — no extra reps?** At
      most one rep should ever be credited; you must lower with control to
      score again.
- [ ] Do the tuck properly but let your head lift a little (very normal).
      Every rep should still score — a small head lift is inside the tolerance
      and a single jittery frame must not condemn a rep.
- [ ] Now **rock your upper body hard** to throw your knees up. Reps should
      fault, and you should hear/see the momentum feedback.
- [ ] Half-tucks that never reach the glowing marker: nothing scores.
- [ ] Swing your legs continuously with momentum, out of time with the cue.
      Reps WILL be credited — the gate asks for range and control, not rhythm.
      Note down whether that feels wrong in practice; it is a deliberate,
      reported behaviour, not a bug.

## Marker and Joint Focus

- [ ] The glowing marker sits at a natural knee height above your hips and
      follows you if you shift — it should never drift off to a stale spot.
- [ ] Side-on, there is **one** ring on the knees and **one** on the hips —
      never four rings fighting each other.
- [ ] During the lowering half, the ring softens and the body map reads
      "Lower slowly"; during the rise it reads "Core · Front hip".
- [ ] The range gauge percentage climbs as your knees travel and reads ~100%
      right as the rep scores — it must match what the game is actually
      testing, not lag behind it.

## Sound and accessibility

- [ ] **Close your eyes for a full 30-second run — can you follow it by sound
      alone?** (marker-appear cue, a clean-tuck thump, a dull fault, the raid
      point chime, the Final Raid horn, the end chime). You are on your back
      looking at the ceiling, so sound has to carry this game.
- [ ] The Mute button is visible the whole time and genuinely silences
      everything — tones, voice and chimes.
- [ ] Turn the voice on and off and compare: a cue sound must never be delayed
      or masked by a voice line.
- [ ] The intro line ("Keep your lower back gentle on the mat") plays on the
      first run of a session and NOT on a replay in the same session.
- [ ] "Lower slowly" only ever fires after you genuinely drop a rep on the way
      down, and not more than about once every 6 seconds.
- [ ] A miss says "Close one — go again!" — never "OUT", never a red cross.
- [ ] Text is readable at arm's length (≥18px), nothing flashes more than
      three times a second, and colour is never the only signal.
- [ ] With OS-level "reduce motion" on, the particle burst stops rather than
      fighting the setting.

## Final Raid (the 8-second special at 0:20)

- [ ] It fires at exactly 0:20 **even if you have done nothing at all** so far.
- [ ] Six rapid tucks are offered, and a good performer can land all six.
- [ ] The "Defenders slipped" counter is display-only and never changes the
      score.
- [ ] A base rep still lowering when 0:20 hits is credited, not thrown away.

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
      yet — this is an open item.)
- [ ] Start, back out, and start again 20 times: no crash, no leak, no
      lingering pause registration.
- [ ] Double-tap Start: exactly one round runs.
- [ ] Does the screen dim or lock during a 30-second round? (No Screen Wake
      Lock is implemented anywhere in this repo — open item.)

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
| Fun + Joint Focus render step (shared bench) | avg 0.005ms, p95 0.006ms per frame |
| Kabaddi activity engine frame handler, full 30s round | ~0.001ms per frame (1500 frames, ~1ms total) |

## Scoring sanity

- [ ] A flawless run reports 16/16 tucks (10 base + 6 Final Raid), 3 raid points, 6/6 Final Raid tucks, 183 points (120 base + 63 bonus).
- [ ] A comfortable, controlled pace lands most of the 10 base tucks: note how
      many you complete at your own pace (the rebalance aims for most of them).
- [ ] Doing nothing for 30s still completes the round and produces a report,
      with copy that points at framing rather than a training cue.
- [ ] Run the same session twice with `?fun=0` and with the fun layer on — the
      reported numbers must be identical.
- [ ] The Raider's Kambal is presented when at least one raid point is earned,
      and "Your best so far" survives a page reload.

## Orb feedback (green tuck orb, return orb, red shoulder zone)

Needs a real device and camera. Play a round with the fun layer on (default).

- [ ] Does the green orb sit where the knees should go (above the resting
      knees, at the tuck marker)?
- [ ] Does it burst (checkmark and "Good tuck") only on a good rep, and never
      on a rep that scored nothing?
- [ ] Does the red zone light over the head and shoulders when you cheat the
      movement on purpose (lift the shoulders off the mat while tucking)?
      Does it stay dark on a clean tuck with only a natural small head lift?
- [ ] Is the orb, its word and the red zone readable at arm's length on a phone?
- [ ] Once your knees reach the marker, does a dimmer "Lower back down" orb
      appear at your resting knee position, so you know the rep is not done?
- [ ] Does the orb stay put (no sliding) for the whole rep, even if you shuffle
      slightly?
- [ ] Does the orb fade if your hips leave the frame, rather than drifting?
- [ ] With `?fun=0`, are there no orbs and does the old knee marker and
      shoulder indicator show exactly as before?
- [ ] With reduced motion on, do the orbs stop pulsing and the burst just fades?
- [ ] Do the reported numbers match between `?fun=0` and the default?

## World (Prompt E)

Contact sheet: `docs/worlds/kabaddi-raiders-haryana-contact-sheet/`. Real-browser gates: `docs/worlds/kabaddi-raiders-haryana-verify.json`.

- [ ] Does the world react to every rep? (burst at the knees; the next defender lunges and grabs air, your raider ducks past; the crowd roars a little)
- [ ] Can you tell the three acts apart without reading the banner? (orange dusk, floodlights on in blue night, deeper match-point dusk)
- [ ] Does the Final Raid feel bigger? (floodlights at full, defenders close in toward the middle, sparks from the stands, the on-screen clock)
- [ ] Can you complete the whole activity with your eyes closed (lying on your back)? Every cue, clean tuck, raid point, act change, Final Raid start/end must be audible and distinct.
- [ ] Does a raid point fly to the top-right tally, and does the tally pop once?
- [ ] "Almost — again!" is the only reaction to a miss (no red, no cross, no buzzer).
- [ ] `?scene=0` removes the backdrop only; `?fun=0` removes everything; reduced motion keeps a visible fade per rep.
- [ ] Body map shows front + back; range arc beside the knees; end screen shows the haul, the Kambal when earned, best so far, one large "Perform again".
