# The Bhangra Kickback — real-device QA checklist

For a human tester on a real phone/laptop with a real camera. Everything below
needs an actual body in front of an actual camera — none of it is covered by
the automated suite (`src/games/bhangra-kickback/*.test.ts`), which runs on
synthetic landmark traces with a fake clock.

**Setup:** stand side-on to the camera, about 2 metres away, facing the LEFT
edge of the screen, with a wall or a sturdy chair within reach for support.
Hips, knees and ankles must all be visible.

Numbers this run should produce: **10 kickbacks** in the first ~19 seconds
(a cue every 2.4 s, then every 2.0 s, then every 1.7 s; the kicking
leg **alternates on every cue** — right, left, right, ...), a **Baisakhi Beat**
at exactly 0:20 with **6 rapid kicks** by 0:28, **3 dhol beats** available
(three clean kicks in a row, three times), 12 points per base kick, ceilings
**120 base / 63 bonus / 183 total**. The on-screen tally counts BOTH parts
together (a flawless run reads 16/16); the Baisakhi Beat also shows its own
"Baisakhi Beat · n/6". A kick has 1.6 s to come back down from the top (1.1 s
in the Baisakhi Beat).

- [ ] Park one leg a little behind the hip between kicks (a natural stance) and
      do the whole round: kicks on that leg still score. If a leg never comes
      all the way down a kind line says "Lower your leg all the way down, then
      kick back again" — never a red mark.
- [ ] Momentarily flip the phone's left/right reading (or stand so the knees
      overlap): a knee label swap for a few frames must not change which leg is
      credited, nor drop the kick.

---

## Calibration

- [ ] Side-on, standing straight, hips/knees/ankles visible — calibration
      locks within about a second and the round starts.
- [ ] Standing front-on to the camera never passes — the message asks you to
      turn side-on.
- [ ] Cover one knee or hip with a sleeve or cushion: calibration refuses and
      the on-screen joint checklist names the specific joint, not a generic
      "get in frame".
- [ ] Step out of frame for ~30s: calibration times out with an encouraging
      message and a Retry button. Retry works cleanly — no stuck progress
      bar, no leaked baseline.
- [ ] In a dim room or with a shaky handheld phone, calibration keeps saying
      "Hold still" rather than locking on a bad baseline (very heavy jitter
      simply waits; it never completes on garbage).

## Alternating legs and the wrong leg

- [ ] The LEFT / RIGHT label and the glowing marker are on the leg being
      called, and the leg alternates on every cue.
- [ ] Kick the **wrong** leg on a cue: it must NOT score (the rep resolves as
      a gentle miss, not a crash).
- [ ] Only ever kick one leg for the whole round: roughly half the cues score
      (the ones for that leg), never all of them.
- [ ] Kick the called leg back to the marker, then lower it under control:
      the kick scores as the leg comes back down. A kick held up and never
      lowered must not score.

## The lean cheat (the core of this pass)

- [ ] **Push your hips forward** (lean into the camera direction) over a
      planted foot instead of driving the knee back. It must NOT score any
      kickback — before this pass it scored every one.
- [ ] Now do a real kickback — knee driven back behind the hip — it scores
      immediately and cleanly, including with a small, natural forward tilt
      of the torso (a slight lean that is under about 0.15 thigh-lengths).
- [ ] Slowly step the whole body forward or back between cues: the round keeps
      scoring genuine kicks and the "Hold your chair for balance" reminder
      appears at most once every 8 seconds.
- [ ] A very slow kick that only just makes the window still scores.

## Baisakhi Beat (0:20 – 0:28)

- [ ] It fires at exactly 0:20 **even if you have done nothing at all** so
      far, with a spoken cue and a brief flash.
- [ ] **On a mid-range phone, are the 6 rapid kicks fair?** A realistic
      kick-and-lower takes 0.8-1.0 s; note how many of the 6 you can land.
- [ ] A kick still lowering when the Beat starts is resolved on its own merits,
      not silently discarded.

## Marker and Joint Focus

- [ ] The spotlight ring lights the hip and knee of the called leg only.
- [ ] The mini body map reads "Glutes · Back thigh" on a kick cue and "Core
      steady" between cues.
- [ ] The range gauge climbs as the knee travels back and reads about 100%
      as the kick scores; it disappears between cues.
- [ ] The dhol-beat tally in the top corner is readable and shows 0/2 ... 2/2.

## Sound and accessibility

- [ ] With your eyes closed, can you follow the round by sound alone (mark
      chime, scored thump, miss thud, dhol-beat chime, Baisakhi horn, end
      chime)?
- [ ] **Mute** is visible the whole time and silences EVERYTHING — tones,
      voice lines and chimes, including a line already being spoken.
      Unmute restores sound.
- [ ] A miss reads as encouraging, never "Wrong" or a red X.
- [ ] All patient-visible text is readable at arm's length (18px or larger),
      colour is never the only signal, and nothing flashes more than three
      times a second.
- [ ] With OS-level **reduce motion** on: the Baisakhi flash, spotlight glow
      and particle bursts stop; the round still plays and scores identically.

## Lifecycle

- [ ] **Tab hidden:** switch to another tab or lock the phone mid-round — the
      round pauses (the HUD shows paused) and resumes from exactly where it
      froze, with no lost or doubled cue. Repeat several times quickly.
- [ ] **Camera lost:** unplug or disable the camera mid-round — a clear
      message "The camera stopped — check it and tap Retry." appears in amber
      with a Retry button, the round is paused, and **no score is saved**.
- [ ] Deny camera permission at the start: a friendly message and Retry, no
      score saved.
- [ ] Move out of frame for more than ~2 s: "Step back into view" appears on
      an amber panel, and the round carries on when you return.
- [ ] Start, back out and start again 20 times: no crash, no leak, no
      lingering pause registration.
- [ ] Double-tap Start: exactly one round runs.
- [ ] The screen does not dim or lock during the 30-second round (Screen Wake
      Lock) and is released when the round ends or you leave.

## `?fun=0` and `?debug=1`

- [ ] `?fun=0`: no spotlight, body map, streak dots, act banner, particles or
      Mute button; the numbers reported are identical to a run with the fun
      layer on (compare the same performance twice).
- [ ] `?debug=1`: an overlay shows phase, kicks, streak, beats, called leg,
      range %, ceilings 120/63/183 and the number of reps logged. In the
      console, `window.__KRIYA_DIAG()` returns the per-rep log, calibration
      log, seed, ceilings and (after the round) the raw data.
- [ ] Record render fps during the round and pose fps with `?fun=0` vs on —
      the difference should be small.

## Scoring sanity

- [ ] A flawless run reports 16/16 kicks (10 base + 6 Baisakhi Beat), 3/3 dhol
      beats, 6/6 Baisakhi Beat kicks (120 base + 63 bonus = 183 total).
- [ ] A comfortable, controlled pace lands most of the 10 base kicks: note how
      many you complete at your own pace (the rebalance aims for most of them).
- [ ] Doing nothing for 30 s still completes the round and produces a report
      with copy that points at framing, not blame.
- [ ] The report's buttons read "Perform again ..." and "More activities".
- [ ] The Bhangra Turban Pin is presented when at least one dhol beat is
      earned, and "Your best so far" survives a page reload.

## Orb feedback (green kick orb, red hip band)

The orb is a picture of what the game already decided. It never scores.

- [ ] The green orb sits **behind the hip of the leg that was called**, at about
      the height of the resting knee, and its label names the patient's own
      side ("Right leg back" for the patient's right). Left and right are not
      swapped on the mirrored preview.
- [ ] The orb stays exactly where it appeared for the whole rep (it does not
      slide or follow the leg or hip). A new orb appears for the next kick.
- [ ] Kick the called leg back to the orb and lower it: the orb **bursts with a
      tick and "Good kick"** at the same moment the kick count goes up. Do a
      half kick or miss: **no burst**, count does not move.
- [ ] Push the hips forward on purpose (lean instead of kicking): the **hatched
      red band in front of the hips lights** with "Hips steady", and the green
      orb dims while it is lit. Stand tall again: it clears.
- [ ] Kick with the leg that was **not** called: the red band lights briefly
      with "Use the leg shown".
- [ ] Red never lights on a clean kick, and never flashes faster than about
      three times a second.
- [ ] Readable at arm's length on a phone: orb, tick, band and words are legible
      without leaning in. Green and red are also told apart by **shape and word**
      (round orb + tick vs. hatched band + "!"), not colour alone.
- [ ] Turn on "reduce motion": the orb does not pulse and the burst is a simple
      fade. Tap Mute: the red nudge tone is silent too.
- [ ] `?fun=0`: no orb and no red band; the original kick marker is shown and
      the round scores exactly the same.

## World (Prompt E)

Contact sheet: `docs/worlds/bhangra-kickback-contact-sheet/`. Real-browser gates: `docs/worlds/bhangra-kickback-verify.json`.

- [ ] Does the world react to every rep? (burst at the knee, the rows' dancers clap, you step forward a row every few clean kicks)
- [ ] Can you tell the three acts apart without reading the banner? (gold morning, blue afternoon, purple lantern dusk)
- [ ] Does the Baisakhi Beat feel bigger? (wheat-gold light, marigold petals drifting)
- [ ] Does a collected dhol beat fly to the top-right tally, and does the tally pop once?
- [ ] Is "Almost!" the only reaction to a missed kick (no red, no cross, no buzzer)?
- [ ] With `?scene=0` is the backdrop gone but the bursts, ring and arc still there? With `?fun=0` is everything gone?
- [ ] With prefers-reduced-motion on, does every clean kick still show an acknowledgement (a fade), with no drifting, no shake?
- [ ] Is the range arc beside the working knee, filling as the leg extends, with a tick at full range?
- [ ] End screen: haul counts up, Turban Pin shown when earned, "Your best so far", one large "Perform again".
