p = 'src/components/games/shared/instruction-scene/__tests__/stapu-champion-l2-physical-rules.test.ts'
s = open(p, encoding='utf8', newline='').read()
pairs = [
    ("""interface FootState {""", """/**
 * Free-leg vertices INSIDE the standing leg, by ray parity against the
 * standing leg's own triangles (straight down, and down-and-forward; inside
 * only when both rays cross an odd number of times). A vertex-to-vertex gap
 * cannot see a vertex that has sunk into the other limb, so this is checked
 * on its own.
 */
class Overlap {
  private tris: [THREE.SkinnedMesh, number, number, number][] = [];
  private freeV: Record<StapuSide, [THREE.SkinnedMesh, number][]> = { L: [], R: [] };
  private standT: Record<StapuSide, [THREE.SkinnedMesh, number, number, number][]> = { L: [], R: [] };
  constructor(root: THREE.Object3D) {
    root.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh; if (!mesh.isSkinnedMesh) return;
      const si = mesh.geometry.getAttribute('skinIndex'); const sw = mesh.geometry.getAttribute('skinWeight');
      const dom = (i: number): string => { let best = 0; let bw = -1; for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } } return mesh.skeleton.bones[best].name; };
      const idx = mesh.geometry.getIndex();
      const count = idx ? idx.count : si.count;
      for (let t = 0; t < count; t += 3) {
        const i0 = idx ? idx.getX(t) : t; const i1 = idx ? idx.getX(t + 1) : t + 1; const i2 = idx ? idx.getX(t + 2) : t + 2;
        for (const s of ['L', 'R'] as const) {
          const re = new RegExp(`${s}_(Thigh|Calf|Foot|Toe)`);
          if (re.test(dom(i0)) || re.test(dom(i1)) || re.test(dom(i2))) this.standT[s].push([mesh, i0, i1, i2]);
        }
      }
      for (let i = 0; i < si.count; i += 2) for (const s of ['L', 'R'] as const) if (new RegExp(`${s}_(Thigh|Calf|Foot|Toe)`).test(dom(i))) this.freeV[s].push([mesh, i]);
    });
    void this.tris;
  }
  /** Count and median depth (m) of free vertices inside the standing leg, at the current pose. */
  measure(standing: StapuSide, freeHip: THREE.Vector3): { n: number; median: number } {
    const free: StapuSide = standing === 'L' ? 'R' : 'L';
    const T = this.standT[standing].map(([m, a, b, c]) => [
      m.getVertexPosition(a, new THREE.Vector3()).applyMatrix4(m.matrixWorld),
      m.getVertexPosition(b, new THREE.Vector3()).applyMatrix4(m.matrixWorld),
      m.getVertexPosition(c, new THREE.Vector3()).applyMatrix4(m.matrixWorld),
    ] as const);
    const box = new THREE.Box3(); for (const [a, b, c] of T) box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
    const ray = new THREE.Ray(); const hit = new THREE.Vector3(); const tri = new THREE.Triangle(); const q = new THREE.Vector3();
    const dirs = [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, -0.6, 0.8).normalize()];
    const depths: number[] = [];
    for (const [m, i] of this.freeV[free]) {
      const p = m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      if (!box.containsPoint(p) || p.distanceTo(freeHip) < 0.1) continue;
      let odd = 0;
      for (const d of dirs) {
        ray.set(p, d);
        let c = 0;
        for (const [a, b, cc] of T) if (ray.intersectTriangle(a as THREE.Vector3, b as THREE.Vector3, cc as THREE.Vector3, false, hit)) c += 1;
        if (c % 2 === 1) odd += 1;
      }
      if (odd < 2) continue;
      let best = Infinity;
      for (const [a, b, c] of T) { tri.set(a, b, c); tri.closestPointToPoint(p, q); best = Math.min(best, p.distanceTo(q)); }
      depths.push(best);
    }
    depths.sort((x, y) => x - y);
    return { n: depths.length, median: depths.length ? depths[depths.length >> 1] : 0 };
  }
}

interface FootState {"""),
    ("""    const worstGap = samples.reduce((a, s) => (s.palmGap[1] > a.palmGap[1] ? s : a));""",
     """    const worstGap = samples.reduce((a, s) => (s.palmGap[1] > a.palmGap[1] ? s : a));
    // The upper inner thighs where the free leg crosses: Level 2's own cross reaches against Level 1's cross
    // at half a leg (the product owner's Level 1 pose), in the same clip, every 50 ms of each crossing.
    const overlap = new Overlap(b.root);
    const overlapOf = (list: StapuL2Attempt[]): { n: number; median: number } => {
      let worst = { n: 0, median: 0 };
      for (const a of list) for (let t = a.reach; t <= a.home; t += STEP_MS) {
        pose(t);
        const o = overlap.measure(a.standing, b.at(`hip${freeOf(a.standing)}` as JointId));
        if (o.n > worst.n) worst = o;
      }
      return worst;
    };
    const crossL1 = overlapOf(STAPU_L2_ATTEMPTS.filter((a) => a.box === 'cross' && a.path === 'cross'));
    const crossL2 = overlapOf(STAPU_L2_ATTEMPTS.filter((a) => a.box === 'cross' && a.path !== 'cross'));
    const sideAll = overlapOf(STAPU_L2_ATTEMPTS.filter((a) => a.box === 'side'));"""),
    ("""      ['Hands', max(samples.map((s) => s.wristDrift)) <= 0.01""",
     """      ['Upper thighs', sideAll.n === 0 && crossL2.n <= crossL1.n && crossL2.median <= crossL1.median + 0.005,
        `free-leg vertices inside the standing leg (ray parity): side reaches ${sideAll.n}; Level 2's own cross reaches at most ${crossL2.n} (median depth ${cm(crossL2.median)} cm); Level 1's cross at half a leg, reused here, ${crossL1.n} (median ${cm(crossL1.median)} cm). Where one leg crosses in front of the other, the rig's thick upper inner thighs press into each other; Level 2's own crossing is never worse than Level 1's`],
      ['Hands', max(samples.map((s) => s.wristDrift)) <= 0.01"""),
]
for a, b in pairs:
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b)
open(p, 'w', encoding='utf8', newline='\n').write(s)
print('ok')
