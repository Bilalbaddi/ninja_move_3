import json
import re

side = json.load(open('src/__solve__/out-sidemiss.json'))['side 0.94 0.07']
cross = json.load(open('src/__solve__/out-crossmiss.json'))['u0 0.96 H 0.1 back 0.06 reach 800']


def block(name, rows):
    out = [f"  {name}: Object.freeze(["]
    for r in rows[1:]:
        out.append("    [" + ", ".join((f"{v:.6f}" if i < 2 else f"{v:.3f}") for i, v in enumerate(r)) + "],")
    out.append("  ] as readonly (readonly number[])[]),")
    return "\n".join(out)


p = 'src/components/games/shared/instruction-scene/clips/stapu-shared.ts'
s = open(p, encoding='utf8', newline='').read()
for name, rows in (('sideMiss72', side), ('crossMiss52', cross)):
    pat = re.compile(r"  " + name + r": Object\.freeze\(\[\n(?:    \[[^\n]*\],\n)+  \] as readonly \(readonly number\[\]\)\[\]\),")
    assert len(pat.findall(s)) == 1, name
    s = pat.sub(block(name, rows).replace('\\', '\\\\'), s)
old = """ * On a miss the toes stay well up (7 cm or more) until the last few
 * hundredths of the path, then dip to 3 cm at her limit, and the foot turns
 * straight back: the engine reads a foot held still near the floor outside
 * the box as put down (`stapu-slips.ts`, `FOOT_STILL_MS`), so a miss never
 * hovers."""
new = """ * On a miss the toes stay well up until the last few hundredths of the path
 * (10 cm to the side until 94% of the way; 13 cm across the front until 96%,
 * coming in a little further back), then dip quickly to 3 cm at her limit,
 * and the foot turns straight back. The engine reads a foot held still near
 * the floor outside the box as put down (`stapu-slips.ts`, `FOOT_STILL_MS`),
 * and from the phone's height a foot far in front of the standing toes looks
 * lower than it is, so a miss never hovers and is never slow near the floor."""
assert s.count(old) == 1
s = s.replace(old, new)
open(p, 'w', encoding='utf8', newline='\n').write(s)
print('ok', len(side), len(cross))
