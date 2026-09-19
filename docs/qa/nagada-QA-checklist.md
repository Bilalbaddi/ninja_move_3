# The Nagada Duel — real-device QA checklist

For a human tester on a real phone/laptop with a real camera. Everything below
needs an actual body in front of an actual camera — none of it is covered by
the automated suite (`src/games/nagada-duel/*.test.ts`), which runs on
synthetic landmark traces with a fake clock.

**Setup:** put the phone on the floor about 2 metres to your side, so it sees
your plank from the side. Get into a plank on your hands — wrists under
shoulders, arms straight — with your shoulders, elbows and wrists (and hips)
all visible.

Numbers this run should produce: **30 live cues** (roughly 1 in 4-5 a decoy,
front-loaded slower, back-loaded faster), a **14-cue Chingari Toofan storm**
from 0:15-0:22 with no decoys, **6 embers** available (five clean answers in a
row, six times), ceilings **120 base / 114 bonus / 234 total**.

---

## Calibration

- [ ] In a plank on your hands, side-on, full body visible — calibration
      locks within about a second and the duel starts.
- [ ] Standing, sitting, or lying flat on the floor never passes.
- [ ] Starting on your forearms (rather than hands) never passes — the
      message asks for the HANDS position specifically.
- [ ] Cover one wrist or hip with a sleeve or cushion: calibration refuses,
      and the on-screen joint checklist names the specific joint ("Right
      wrist", "Left hip"), not a generic "get in frame".
- [ ] Step out of frame for ~30s: calibration times out and shows the tip
      "Place the phone on the floor about 2 metres to your side. Get into a
      plank on your hands so we can see your shoulders, elbows and wrists."
      Retry works cleanly — no stuck progress bar, no leaked baseline.

## The compensation check (the core of this pass)

- [ ] **Do a half push-up** — bend your elbows partway (like the bottom of a
      slow push-up) without ever actually lowering onto your forearms, then
      hold it. The DHA (forearms) cue must NOT score. This is the exact trick
      the build spec calls out (§3.1) — the fix combines elbow ANGLE with
      elbow HEIGHT relative to the wrist, so a half-bent elbow that hasn't
      come down to the floor is read as neither position.
- [ ] Now do a real, full transition onto your forearms — it should score
      immediately and cleanly.
- [ ] **Hold perfectly still through several decoys — does the streak survive
      jitter?** A phone on the floor picking up small natural sway or camera
      noise should never register as "moved on the decoy". If your streak
      breaks while you are genuinely holding still, note exactly when.
- [ ] Now deliberately move to the opposite position on a decoy and hold it —
      the streak SHOULD break; the fix only filters single-frame noise, not a
      real, sustained transition.
- [ ] Let your hips sag toward the floor while still transitioning your arms
      correctly — the duel should keep scoring normally (hips are not part of
      the live detection signal, only calibration).

## Marker and Joint Focus

- [ ] On a DHA (low) cue, a spotlight ring lights the elbows; on a TA (high)
      cue, it lights the wrists and shoulders; on a decoy, there is **no**
      spotlight at all.
- [ ] Side-on plank, there is **one** merged ring per joint pair — never four
      jittering rings.
- [ ] The mini body map reads "Chest · Arms · Core" on DHA, "Chest · Triceps ·
      Shoulders" on TA, and "Hold still" on a decoy.
- [ ] The range gauge percentage climbs as you move toward the called
      position and reads ~100% right as the cue scores; it disappears
      entirely during a decoy (no target to gauge toward).
- [ ] The centre-screen cue flash (DHA/TA/decoy colour) is never covered by
      any fun-layer element, at any point in the round.

## Sound and accessibility

- [ ] With your eyes closed, can you follow the duel by sound alone? (low DHA
      drum, bright TA drum, a muted decoy thud, a correct-answer chime, a
      wrong-answer buzz, the ember-collected sparkle, the Chingari Toofan
      ram-horn, the end chime.)
- [ ] The Mute button is visible the whole time and genuinely silences
      everything — tones, voice and chimes.
- [ ] Turn the voice on and off and compare: **a cue sound must never be
      delayed or masked by a voice line** — this matters even more here than
      in a slower game, since storm cues arrive every 0.5s.
- [ ] A miss says something encouraging (e.g. "The fire dims a little —
      answer the next beat!") — never "Wrong", never a red X.
- [ ] Text is readable at arm's length (≥18px), colour is never the only
      signal, and nothing flashes more than three times a second — check this
      specifically during the Chingari Toofan, where cues come twice a
      second.
- [ ] With OS-level "reduce motion" on, particle bursts and cosmetics stop
      rather than fighting the setting.

## Chingari Toofan (the storm, 0:15-0:22)

- [ ] It fires at exactly 0:15 **even if you have done nothing at all** so
      far, and there are never any decoys during it.
- [ ] **Try the Chingari Toofan on a mid-range phone — are answers counted
      fairly at 0.5s cadence?** With a hands↔forearms transition realistically
      taking 0.6-1.0s and a 10-15fps pose rate on a mid-range device, some
      storm cues may be genuinely too fast to answer even for a fast patient —
      note roughly how many of the 14 you can land, and whether it feels
      fair rather than impossible.
- [ ] The sand glows ember-orange and embers swirl at the screen edges —
      never at the centre, never adding extra flashes.
- [ ] A live cue still mid-window when the storm ends at 0:22 is resolved on
      its own merits, not silently discarded.

## Lifecycle

- [ ] Switch to another tab / lock the phone mid-round: the round pauses, and
      resumes from exactly where it froze with no lost or doubled cue.
- [ ] Switch tabs several times quickly: still no lost or doubled cue.
- [ ] Deny camera permission, or unplug/disable the camera mid-round: a
      friendly message appears and **no score is saved**.
- [ ] Move out of frame for more than ~2s: "Come back into view" appears on a
      neutral panel, and play resumes when you return.
- [ ] Have a second person walk through the frame: note whether tracking
      stays on the calibrated person or jumps (single-pose tracking is owned
      by MediaPipe upstream — record what happens, do not expect a fix here).
- [ ] Dim the room right down: note whether the game becomes unusable (no
      low-light hint is implemented yet — open item, shared with every other
      game in this repo).
- [ ] Start, back out, and start again 20 times: no crash, no leak, no
      lingering pause registration.
- [ ] Double-tap Start: exactly one round runs.
- [ ] Does the screen dim or lock during the 30-second round? (No Screen Wake
      Lock is implemented anywhere in this repo — open item, shared.)

## Performance (needs a real device — not measurable in CI)

Open the round with `?debug=1` and record:

- [ ] Render fps during play (target: smooth, no visible stutter, especially
      during the 0.5s-cadence storm).
- [ ] Average ms/frame for the game canvas and for the fun canvas (target
      ≤3ms each).
- [ ] Pose fps with `?fun=0` vs with the fun layer on — the difference should
      be small.

Automated proxies, for reference only (no camera, no GPU, no MediaPipe — these
are lower bounds and a real device will be slower):

| What | Measured |
|---|---|
| Nagada Duel activity engine frame handler, full 30s round | ~0.001-0.005ms per frame (1500 frames, 2-7ms total, no-op canvas) |

## Scoring sanity

- [ ] A flawless run reports 30/30 live cues, 6/6 embers, 14/14 storm cues
      (120 base + 114 bonus = 234 total).
- [ ] Doing nothing for 30s still completes the round and produces a report,
      with copy that points at framing rather than a training cue.
- [ ] Run the same session twice with `?fun=0` and with the fun layer on — the
      reported numbers must be identical.
- [ ] The Ranga Tilak is presented when at least one ember is earned, and
      "Your best so far" survives a page reload.

## Open items carried from the automated matrix (see final report for detail)

- [ ] The docx spec's setup line mentions "seated or floor … feet flat on the
      floor or knees supported" as an alternative to the hands-plank; the
      shipped code only accepts a hands-start plank (knees-down is fine for
      the legs, but the game always opens on HANDS, never a seated posture).
      Confirm whether a seated/knees-only mode is actually wanted, or whether
      the docx line is stale.

## World (Prompt E)

Contact sheet: `docs/worlds/nagada-duel-contact-sheet/`. Real-browser gates: `docs/worlds/nagada-duel-verify.json` (includes the 0.5 s-cadence flash probe).

- [ ] Does the world react to every rep? (burst at the wrists; the fire slides toward the champion on a clean answer and drifts back on a miss; he strikes his drum in reply)
- [ ] On a decoy, does the champion lift his stick and NOT strike, and does "Steady!" appear when you hold still?
- [ ] Can you tell the three acts apart without reading the banner? (dusk orange, deep blue with torches and stars, full night)
- [ ] Does the Chingari Toofan feel bigger? (sand glows ember-orange, embers swirl at the screen edges only, the fire races toward the champion) — and does nothing flash more than 3 times a second at the 0.5 s cadence?
- [ ] Does an ember fly to the top-right tally, and does the tally pop once?
- [ ] The cosmetic surprises (camel caravan, shooting star, sky lantern, fox, ripples, fort peacock) are drawn shapes, only between cues, never in the storm, never at screen centre.
- [ ] `?scene=0` removes the backdrop only; `?fun=0` removes everything; reduced motion keeps a visible fade per rep.
- [ ] End screen: embers count up, Ranga Tilak shown when earned, "Your best so far", one large "Perform again".
