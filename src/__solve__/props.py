p = 'src/components/games/shared/instruction-scene/props/stapu-court-props.ts'
s = open(p, encoding='utf8', newline='').read()
assert '\r\n' not in s
pairs = [
    ("import { DEMO_L2_BOX_HALF_LL } from '../clips/stapu-champion-l2';",
     "import {\n  DEMO_L2_BOX_HALF_LL, DEMO_STAIR_START_LL, STAPU_L2_ATTEMPTS, STAPU_L2_CHAPTERS, STAPU_L2_SEGMENTS, type StapuL2Attempt,\n} from '../clips/stapu-champion-l2';\nimport { GOLDEN_PIVOTS } from '../stapu-lane';"),
    (""" * stapu-court-props — the Stapu court drawn on the lane, shared by all three
 * levels (a factory per level; Level 1 only for now).""",
     """ * stapu-court-props — the Stapu court drawn on the lane, shared by all three
 * levels (a factory per level: Level 1's, then Level 2's growing court at the
 * end of this file)."""),
]
for a, b in pairs:
    assert s.count(a) == 1, a[:60]
    s = s.replace(a, b)
s = s + open('src/__solve__/props-l2.ts.txt', encoding='utf8').read()
open(p, 'w', encoding='utf8', newline='\n').write(s)
print('ok')
