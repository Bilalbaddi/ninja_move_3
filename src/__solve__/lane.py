p = 'src/components/games/shared/instruction-scene/stapu-lane.ts'
s = open(p, encoding='utf8', newline='').read()
assert '\r\n' not in s
pairs = [
    ("/** The lane's variants, one per level. */\nexport type StapuLaneVariant = 'afternoon';",
     "/** The lane's variants, one per level. */\nexport type StapuLaneVariant = 'afternoon' | 'golden';"),
    ("""    dapple: 0.11,
  }),
});""", """    dapple: 0.11,
  }),
  // `stapu-lane-golden.tsx`'s golden hour (Level 2): the same lane in a deep amber grade.
  golden: Object.freeze({
    skyTop: '#ef9d52',
    skyLow: '#ffe3a8',
    sun: 'rgba(255,240,196,0.98)',
    paving: '#c79b66',
    pavingJoint: 'rgba(104,62,30,0.35)',
    wall: '#8DB49B',
    wallShade: '#6E957F',
    plinth: '#BCA27E',
    limewash: '#f4dcb2',
    stepTop: '#EBCF9E',
    stepFront: '#CBA574',
    pole: '#C1A887',
    leaf: Object.freeze(['#3E6B2E', '#4F8536', '#6A9F45', '#8DB85A']),
    bark: '#6B4630',
    dapple: 0.16,
  }),
});"""),
    ("""  variant: StapuLaneVariant,
): StapuLaneRoom {
  const { scene } = ctx;""", """  variant: StapuLaneVariant,
): StapuLaneRoom {
  if (variant === 'golden') return buildGoldenLaneRoom(ctx, stage, floorFraction, bodyFraction);
  const { scene } = ctx;"""),
    (" * levels, one `variant` each: Level 1's `'afternoon'` here; Level 2's\n * `'golden'` and Level 3's `'dusk'` are added as rows of `LANE_LOOKS` and\n * leave the afternoon untouched.",
     " * levels, one `variant` each: Level 1's `'afternoon'` and Level 2's\n * `'golden'` (its own layout, at the end of this file); Level 3's `'dusk'`\n * is added the same way. Adding one leaves the afternoon untouched."),
]
for a, b in pairs:
    assert s.count(a) == 1, a[:60]
    s = s.replace(a, b)
s = s + open('src/__solve__/golden.ts.txt', encoding='utf8').read()
open(p, 'w', encoding='utf8', newline='\n').write(s)
print('ok')
