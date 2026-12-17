import json
import re

rows = json.load(open('src/__solve__/out-l2-final2.json'))


def block(name, rs):
    out = [f"  {name}: Object.freeze(["]
    for r in rs[1:]:
        out.append("    [" + ", ".join((f"{v:.6f}" if i < 2 else f"{v:.3f}") for i, v in enumerate(r)) + "],")
    out.append("  ] as readonly (readonly number[])[]),")
    return "\n".join(out)


p = 'src/components/games/shared/instruction-scene/clips/stapu-shared.ts'
s = open(p, encoding='utf8', newline='').read()
for name in ['side60', 'side70', 'side72', 'sideMiss72', 'cross52', 'crossMiss52']:
    assert all(len(r) == 18 for r in rows[name]), name
    pat = re.compile(r"  " + name + r": Object\.freeze\(\[\n(?:    \[[^\n]*\],\n)+  \] as readonly \(readonly number\[\]\)\[\]\),")
    assert len(pat.findall(s)) == 1, name
    s = pat.sub(lambda _m, n=name: block(n, rows[n]), s)

pairs = [
    (""" *   cross52      her farthest cross tap, g -0.52 (`STAPU_REACH.cross`): knee
 *                113, pelvis down 14 cm and eased 1 cm back toward the free
 *                side (the leg across the front carries the weight past the
 *                standing foot otherwise). The toes land 38 cm in front of
 *                the standing ankle, 10 cm further forward than Level 1's
 *                cross, and the crossing is carried 6 cm forward on the way:
 *                with the standing knee this deep, that is what keeps the
 *                free thigh in front of the standing thigh where they cross.""",
     """ *   cross52      her farthest cross tap, g -0.52 (`STAPU_REACH.cross`): knee
 *                113, pelvis down 14 cm and eased 1 cm back toward the free
 *                side (the leg across the front carries the weight past the
 *                standing foot otherwise). The leg crosses as Level 1's does,
 *                carried 5 cm further forward, and the pelvis sinks its last
 *                6 cm only once the foot is across (sinking earlier lifts the
 *                free thigh into the hand on the hip). The toes land 38 cm in
 *                front of the standing ankle, 10 cm further forward than
 *                Level 1's cross: with the standing knee this deep, that is
 *                what keeps the free thigh in front of the standing thigh
 *                where they cross."""),
    (""" * free ankle flex, free-side shoulder abduction change], evenly spaced from
 * home to the end, read with `stapuCurve`. The last column keeps the
 * free-side palm on the skin: as that hip swings far out to the side, the
 * skin over it draws in under the hand, so the shoulder closes by up to 1.4
 * degrees and the palm follows it (the wrist moves under 0.5 cm against the
 * pelvis; the other arm, the elbows and the wrists are never changed).""",
     """ * free ankle flex, free-side wrist flex, abduct and twist change], evenly
 * spaced from home to the end, read with `stapuCurve`. The last three keep
 * the free-side hand on the skin: as that hip swings far out to the side,
 * the skin under the palm draws in while the skin under the fingers bulges
 * out, so the hand tilts at the wrist to stay on it. The wrist joint itself
 * never moves (the tilt turns the hand about it); the shoulders, the elbows
 * and the other hand are never changed."""),
    ("""  const home = [drop, STAPU_SHIFT, ...stapuCurve(d.rows, (drop - d.lo) / (d.hi - d.lo)), ...settle.rows[settle.rows.length - 1], 0];""",
     """  const home = [drop, STAPU_SHIFT, ...stapuCurve(d.rows, (drop - d.lo) / (d.hi - d.lo)), ...settle.rows[settle.rows.length - 1], 0, 0, 0];"""),
    ("""  const a = STAPU_HANDS_ON_HIPS.shoulder;
  // The curve may overshoot a hair past 0 where the column starts; the shoulder only ever closes.
  const freeShoulder = { [`shoulder${other(standing)}`]: { flex: a[0], abduct: a[1] + Math.min(0, r[15]), twist: a[2] } } as Pose;
  return {
    joints: { ...leg(standing, r.slice(2, 8)), ...leg(other(standing), r.slice(8, 14), r[14]), ...stapuHandsOnHips(), ...freeShoulder },""",
     """  const w = STAPU_HANDS_ON_HIPS.wrist;
  const freeHand = { [`wrist${other(standing)}`]: { flex: w[0] + r[15], abduct: w[1] + r[16], twist: w[2] + r[17] } } as Pose;
  return {
    joints: { ...leg(standing, r.slice(2, 8)), ...leg(other(standing), r.slice(8, 14), r[14]), ...stapuHandsOnHips(), ...freeHand },"""),
]
for a, b in pairs:
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b)
open(p, 'w', encoding='utf8', newline='\n').write(s)

v = 'src/components/games/shared/instruction-scene/__tests__/stapu-champion-l2-anatomy.test.ts'
w = open(v, encoding='utf8', newline='').read()
pairs = [
    ("""  it('the hands stay on the hips: the solved arms at every key; only the free-side shoulder closes a little on the long reaches', () => {
    const A = STAPU_HANDS_ON_HIPS;
    for (const key of CLIP.keys) {
      const att = STAPU_L2_ATTEMPTS.find((a) => key.t >= a.reach && key.t <= a.home);
      const freeSide = att ? (att.standing === 'R' ? 'L' : 'R') : null;
      for (const s of ['L', 'R'] as const) {
        for (const [j, row] of [['shoulder', A.shoulder], ['elbow', A.elbow], ['wrist', A.wrist]] as const) {
          const got = key.joints[`${j}${s}` as JointId]!;
          if (j === 'shoulder' && s === freeSide) {
            expect(got.flex, `key t=${key.t}`).toBe(row[0]);
            expect(got.twist, `key t=${key.t}`).toBe(row[2]);
            // Closes toward the body by at most 1.5 degrees, never opens.
            expect((got.abduct ?? 0) - row[1], `key t=${key.t} shoulder${s}`).toBeLessThanOrEqual(1e-9);
            expect((got.abduct ?? 0) - row[1], `key t=${key.t} shoulder${s}`).toBeGreaterThanOrEqual(-1.5);
          } else {
            expect(got, `key t=${key.t} ${j}${s}`).toEqual({ flex: row[0], abduct: row[1], twist: row[2] });
          }
        }
      }
    }
  });""",
     """  it('the hands stay on the hips: the solved arms at every key; only the free-side hand tilts at the wrist on the long reaches', () => {
    const A = STAPU_HANDS_ON_HIPS;
    for (const key of CLIP.keys) {
      const att = STAPU_L2_ATTEMPTS.find((a) => key.t >= a.reach && key.t <= a.home);
      const freeSide = att ? (att.standing === 'R' ? 'L' : 'R') : null;
      for (const s of ['L', 'R'] as const) {
        for (const [j, row] of [['shoulder', A.shoulder], ['elbow', A.elbow], ['wrist', A.wrist]] as const) {
          const got = key.joints[`${j}${s}` as JointId]!;
          if (j === 'wrist' && s === freeSide) {
            // A tilt of the hand about the wrist joint, never more than 16 degrees on any axis.
            expect(Math.abs((got.flex ?? 0) - row[0]), `key t=${key.t} wrist${s} flex`).toBeLessThanOrEqual(16);
            expect(Math.abs((got.abduct ?? 0) - row[1]), `key t=${key.t} wrist${s} abduct`).toBeLessThanOrEqual(16);
            expect(Math.abs((got.twist ?? 0) - row[2]), `key t=${key.t} wrist${s} twist`).toBeLessThanOrEqual(16);
          } else {
            expect(got, `key t=${key.t} ${j}${s}`).toEqual({ flex: row[0], abduct: row[1], twist: row[2] });
          }
        }
      }
    }
  });"""),
    ("""        expect(row, path).toHaveLength(16);
        // Deeper than Level 1's dip table, but never past the deepest solved row (14 cm).
        expect(row[0]).toBeGreaterThanOrEqual(STAPU_STANDING_DIP.lo);
        expect(row[0]).toBeLessThanOrEqual(0.0826);
        expect(row[15]).toBeLessThanOrEqual(0);
        expect(row[15]).toBeGreaterThanOrEqual(-1.5);""",
     """        expect(row, path).toHaveLength(18);
        // Deeper than Level 1's dip table, but never past the deepest solved row (14 cm).
        expect(row[0]).toBeGreaterThanOrEqual(STAPU_STANDING_DIP.lo);
        expect(row[0]).toBeLessThanOrEqual(0.0826);
        for (const c of [15, 16, 17]) expect(Math.abs(row[c]), `${path} hand tilt`).toBeLessThanOrEqual(16);"""),
]
for a, b in pairs:
    assert w.count(a) == 1, a[:70]
    w = w.replace(a, b)
open(v, 'w', encoding='utf8', newline='\n').write(w)
print('ok')
