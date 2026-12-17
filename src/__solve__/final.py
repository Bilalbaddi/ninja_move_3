import json
import re

rows = json.load(open('src/__solve__/out-l2-final.json'))


def block(name, rs):
    out = [f"  {name}: Object.freeze(["]
    for r in rs[1:]:
        out.append("    [" + ", ".join((f"{v:.6f}" if i < 2 else f"{v:.3f}") for i, v in enumerate(r)) + "],")
    out.append("  ] as readonly (readonly number[])[]),")
    return "\n".join(out)


p = 'src/components/games/shared/instruction-scene/clips/stapu-shared.ts'
s = open(p, encoding='utf8', newline='').read()
for name in ['side60', 'side70', 'side72', 'sideMiss72', 'cross52', 'crossMiss52']:
    pat = re.compile(r"  " + name + r": Object\.freeze\(\[\n(?:    \[[^\n]*\],\n)+  \] as readonly \(readonly number\[\]\)\[\]\),")
    assert len(pat.findall(s)) == 1, name
    s = pat.sub(lambda _m, n=name: block(n, rows[n]), s)

pairs = [
    (""" *   cross52      her farthest cross tap, g -0.52 (`STAPU_REACH.cross`): knee
 *                122, pelvis down 11 cm and eased 1 cm back toward the free
 *                side (the leg across the front carries the weight past the
 *                standing foot otherwise); the crossing is carried 3.5 cm
 *                further forward than Level 1's, clear of the deeper knee.
 *   crossMiss52  the reach to that limit with the toes 3 cm up.
 *
 * Every tap lands toes first with the heel 45 degrees up, the ankle 6 cm
 * (side) or 19 cm (cross) in front of the standing ankle.""",
     """ *   cross52      her farthest cross tap, g -0.52 (`STAPU_REACH.cross`): knee
 *                113, pelvis down 14 cm and eased 1 cm back toward the free
 *                side (the leg across the front carries the weight past the
 *                standing foot otherwise). The toes land 38 cm in front of
 *                the standing ankle, 10 cm further forward than Level 1's
 *                cross, and the crossing is carried 6 cm forward on the way:
 *                with the standing knee this deep, that is what keeps the
 *                free thigh in front of the standing thigh where they cross.
 *   crossMiss52  the reach to that limit with the toes 3 cm up.
 *
 * Every tap lands toes first with the heel 45 degrees up, the ankle 6 cm
 * (side) or 31 cm (cross) in front of the standing ankle."""),
    (""" * Each row is [drop, shift, standing hip flex, abduct, twist, knee flex,
 * abduct, twist, free hip flex, abduct, twist, knee flex, abduct, twist,
 * free ankle flex], evenly spaced from home to the end, read with
 * `stapuCurve`.""",
     """ * Each row is [drop, shift, standing hip flex, abduct, twist, knee flex,
 * abduct, twist, free hip flex, abduct, twist, knee flex, abduct, twist,
 * free ankle flex, free-side shoulder abduction change], evenly spaced from
 * home to the end, read with `stapuCurve`. The last column keeps the
 * free-side palm on the skin: as that hip swings far out to the side, the
 * skin over it draws in under the hand, so the shoulder closes by up to 1.4
 * degrees and the palm follows it (the wrist moves under 0.5 cm against the
 * pelvis; the other arm, the elbows and the wrists are never changed)."""),
    ("""  const home = [drop, STAPU_SHIFT, ...stapuCurve(d.rows, (drop - d.lo) / (d.hi - d.lo)), ...settle.rows[settle.rows.length - 1]];""",
     """  const home = [drop, STAPU_SHIFT, ...stapuCurve(d.rows, (drop - d.lo) / (d.hi - d.lo)), ...settle.rows[settle.rows.length - 1], 0];"""),
    ("""export function stapuReach(standing: StapuSide, path: StapuReachPath, p: number): StapuBody {
  const r = stapuCurve(reachRows(path), p);
  return {
    joints: { ...leg(standing, r.slice(2, 8)), ...leg(other(standing), r.slice(8, 14), r[14]), ...stapuHandsOnHips() },""",
     """export function stapuReach(standing: StapuSide, path: StapuReachPath, p: number): StapuBody {
  const r = stapuCurve(reachRows(path), p);
  const a = STAPU_HANDS_ON_HIPS.shoulder;
  const freeShoulder = { [`shoulder${other(standing)}`]: { flex: a[0], abduct: a[1] + r[15], twist: a[2] } } as Pose;
  return {
    joints: { ...leg(standing, r.slice(2, 8)), ...leg(other(standing), r.slice(8, 14), r[14]), ...stapuHandsOnHips(), ...freeShoulder },"""),
]
for a, b in pairs:
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b)
open(p, 'w', encoding='utf8', newline='\n').write(s)

q = 'src/components/games/shared/instruction-scene/props/stapu-court-props.ts'
t = open(q, encoding='utf8', newline='').read()
pairs = [
    ("""/**
 * A Level 2 box at `distance` LL from the standing ankle, placed the way the
 * engine places it (`stapuCourt`'s rule): centred `distance` leg lengths out in
 * the phone's view, `2 x DEMO_L2_BOX_HALF_LL` wide, `DEMO_L2_BOX_DEPTH_LL` deep,
 * on the same floor line as Level 1's box of that kind.
 */""",
     """/**
 * How far in front of the standing ankle Level 2's boxes are centred, metres.
 * The side line is Level 1's. The cross line is 5 cm further forward: her
 * farthest cross tap lands further out in front (`STAPU_REACH_PATHS.cross52`),
 * and the line keeps both it and Level 1's cross tap at half a leg inside the
 * box's depth. Depth is drawn only; the engine never tests it.
 */
export const STAPU_L2_BOX_AHEAD: Readonly<Record<StapuBox, number>> = Object.freeze({ side: 0.087, cross: 0.31 });

/**
 * A Level 2 box at `distance` LL from the standing ankle, placed the way the
 * engine places it (`stapuCourt`'s rule): centred `distance` leg lengths out in
 * the phone's view, `2 x DEMO_L2_BOX_HALF_LL` wide, `DEMO_L2_BOX_DEPTH_LL` deep,
 * on Level 2's floor line for that kind of box (`STAPU_L2_BOX_AHEAD`).
 */"""),
    ("""  const z = court.anchor.z + STAPU_BOX_AHEAD[box];
  const g = box === 'side' ? distance : -distance;""", """  const z = court.anchor.z + STAPU_L2_BOX_AHEAD[box];
  const g = box === 'side' ? distance : -distance;"""),
]
for a, b in pairs:
    assert t.count(a) == 1, a[:70]
    t = t.replace(a, b)
open(q, 'w', encoding='utf8', newline='\n').write(t)

c = 'src/components/games/shared/instruction-scene/clips/stapu-champion-l2.ts'
u = open(c, encoding='utf8', newline='').read()
a = "'grows, the pelvis lowers level, the trunk stays upright, the hip mid-point never moves toward the '"
assert u.count("The standing knee bends from 157 to 122 degrees as the reach '") == 1
u = u.replace("The standing knee bends from 157 to 122 degrees as the reach '", "The standing knee bends from 157 to 113 degrees as the reach '")
open(c, 'w', encoding='utf8', newline='\n').write(u)

v = 'src/components/games/shared/instruction-scene/__tests__/stapu-champion-l2-anatomy.test.ts'
w = open(v, encoding='utf8', newline='').read()
pairs = [
    ("""  it('the hands stay on the hips: every key carries the same solved arms', () => {
    const A = STAPU_HANDS_ON_HIPS;
    for (const key of CLIP.keys) {
      for (const s of ['L', 'R'] as const) {
        for (const [j, row] of [['shoulder', A.shoulder], ['elbow', A.elbow], ['wrist', A.wrist]] as const) {
          expect(key.joints[`${j}${s}` as JointId], `key t=${key.t} ${j}${s}`).toEqual({ flex: row[0], abduct: row[1], twist: row[2] });
        }
      }
    }
  });""",
     """  it('the hands stay on the hips: the solved arms at every key; only the free-side shoulder closes a little on the long reaches', () => {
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
  });"""),
    ("""        expect(row, path).toHaveLength(15);
        // Deeper than Level 1's dip table, but never past the deepest solved row (13 cm).
        expect(row[0]).toBeGreaterThanOrEqual(STAPU_STANDING_DIP.lo);
        expect(row[0]).toBeLessThanOrEqual(0.0765);""",
     """        expect(row, path).toHaveLength(16);
        // Deeper than Level 1's dip table, but never past the deepest solved row (14 cm).
        expect(row[0]).toBeGreaterThanOrEqual(STAPU_STANDING_DIP.lo);
        expect(row[0]).toBeLessThanOrEqual(0.0826);
        expect(row[15]).toBeLessThanOrEqual(0);
        expect(row[15]).toBeGreaterThanOrEqual(-1.5);"""),
]
for a, b in pairs:
    assert w.count(a) == 1, a[:70]
    w = w.replace(a, b)
open(v, 'w', encoding='utf8', newline='\n').write(w)
print('ok')
