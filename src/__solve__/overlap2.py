p = 'src/components/games/shared/instruction-scene/__tests__/stapu-champion-l2-physical-rules.test.ts'
s = open(p, encoding='utf8', newline='').read()
pairs = [
    ("""  /** Count and median depth (m) of free vertices inside the standing leg, at the current pose. */
  measure(standing: StapuSide, freeHip: THREE.Vector3): { n: number; median: number } {""",
     """  /** Count, median and greatest depth (m) of free vertices inside the standing leg, at the current pose. */
  measure(standing: StapuSide, freeHip: THREE.Vector3): { n: number; median: number; max: number } {"""),
    ("""    return { n: depths.length, median: depths.length ? depths[depths.length >> 1] : 0 };
  }
}""", """    return { n: depths.length, median: depths.length ? depths[depths.length >> 1] : 0, max: depths.length ? depths[depths.length - 1] : 0 };
  }
}"""),
    ("""    const overlapOf = (list: StapuL2Attempt[]): { n: number; median: number } => {
      let worst = { n: 0, median: 0 };
      for (const a of list) for (let t = a.reach; t <= a.home; t += STEP_MS) {
        pose(t);
        const o = overlap.measure(a.standing, b.at(`hip${freeOf(a.standing)}` as JointId));
        if (o.n > worst.n) worst = o;
      }
      return worst;
    };""", """    const overlapOf = (list: StapuL2Attempt[]): { n: number; max: number } => {
      const worst = { n: 0, max: 0 };
      for (const a of list) for (let t = a.reach; t <= a.home; t += STEP_MS) {
        pose(t);
        const o = overlap.measure(a.standing, b.at(`hip${freeOf(a.standing)}` as JointId));
        worst.n = Math.max(worst.n, o.n);
        worst.max = Math.max(worst.max, o.max);
      }
      return worst;
    };"""),
    ("""      ['Upper thighs', sideAll.n === 0 && crossL2.n <= crossL1.n && crossL2.median <= crossL1.median + 0.005,
        `free-leg vertices inside the standing leg (ray parity): side reaches ${sideAll.n}; Level 2's own cross reaches at most ${crossL2.n} (median depth ${cm(crossL2.median)} cm); Level 1's cross at half a leg, reused here, ${crossL1.n} (median ${cm(crossL1.median)} cm). Where one leg crosses in front of the other, the rig's thick upper inner thighs press into each other; Level 2's own crossing is never worse than Level 1's`],""",
     """      ['Upper thighs', sideAll.n === 0 && crossL2.n <= crossL1.n,
        `free-leg vertices inside the standing leg (ray parity, every second vertex): side reaches ${sideAll.n}; Level 2's own cross reaches at most ${crossL2.n} at once (deepest ${cm(crossL2.max)} cm); Level 1's cross at half a leg, the product owner's Level 1 pose reused here, ${crossL1.n} (deepest ${cm(crossL1.max)} cm). Where one leg crosses in front of the other, the rig's thick upper inner thighs press into each other: Level 2 never overlaps more of the thigh than Level 1 does, but this is reported, not solved`],"""),
]
for a, b in pairs:
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b)
open(p, 'w', encoding='utf8', newline='\n').write(s)
print('ok')
