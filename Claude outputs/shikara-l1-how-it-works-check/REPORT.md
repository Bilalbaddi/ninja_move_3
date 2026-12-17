# Shikara on Dal Lake · Level 1 (Quiet Canals) — "How it Works" 3D scene

Source: "Seven Camera-Ready Balance Activities for Kriya", activity 5, Level 1.
Screens: `final/` (390x844 real card flow). Pose check: `__tests__/shikara-dal-lake-l1-physical-rules.test.ts` (9 tests pass).

Cards -> chapters: 1 grip (camera check, hands from lap to paddle grip, ring fills) · 2 stroke (first two calls, left then right, slow) ·
3 tall (next two calls, shoulder/hip lines level) · 4 rest (last stroke, hands to lap, kingfisher) · 5 length (second stretch, three calls) ·
6 reads (third stretch's last two calls, sun over the hills).

Checked through the REAL engine: calibration gate passes seated at the grip (6/6); StrokeReader reads each of 11 shown calls as one stroke on the
called side; ShikaraRound on the whole first stretch: 6/6 made, all steady, no rock, kingfisher earned; trunk tip 0.9 deg; feet never slip, soles flat.

Deviations / things to know:
- Dip is 0.50 SW sideways / 0.73 down (engine needs 0.42 / 0.68): the far arm is ~168 deg straight there, so the dip cannot be deeper without leaning.
- Chest turns 30 deg toward the stroke (head faces the phone); shoulder line stays level with the hip line.
- Paddle is a prop; it lies in her lap at rest, leans 40 deg at the chest, 30 at the dip; blade carried over her lap between sides.
- Chair stands on the boat floor (the doc's "against a wall" is the real-room setup; card text unchanged).
- Only 11 of the 18 calls are shown (stretch 1 whole, stretch 2 first three, stretch 3 last two), in the game's order.
- Thresholds untested on a real camera.
