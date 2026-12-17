// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The growing-court "How it Works" pose check for Stapu Champion Level 2 —
 * DEV-ONLY verification (a test file: never bundled, never shipped), built on
 * `__tests__/body-harness.ts` and the Level 1 check's measures.
 *
 * Samples the whole clip (every card's chapter) every 50 ms and checks the
 * REAL rig's bones AND its skinned mesh against the product owner's steps:
 * standing tall on one leg, hands on hips, the free foot tapping a chalk box
 * that moves further out after every clean tap; the standing knee bending
 * deeper for the longer reaches with the pelvis level and the trunk upright;
 * honest misses (the toes stay in the air, short of the box) once a box is
 * beyond her reach; right leg first, then the left. Prints a pass/fail table
 * and asserts every row.
 *
 * It then projects the demo's landmarks into the PHONE's view (upright, 3 m
 * in front of her, at hip height: `phoneView`), builds each frame exactly the
 * way `src/games/stapu-champion-l2/activity.ts` builds it, and feeds the
 * frames through the REAL, unmodified `StapuStaircase`, `StapuTapMachine`,
 * `StapuSlipDetector` and `ControlTracker`. Every outcome must match the
 * clip's ladder, with no slip.
 *
 * Frame: harness world, which is her own frame. She faces +Z, her left is +X,
 * the floor is y = 0.
 */

import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('@/games/stapu-champion-l2/audio', () => ({
  cancelAllSpeech: vi.fn(), playCompleteChime: vi.fn(), sfxCheer: vi.fn(), sfxClean: vi.fn(), sfxScuff: vi.fn(),
  sfxSlide: vi.fn(), sfxSwitch: vi.fn(), sfxTok: vi.fn(), speak: vi.fn(),
}));

import {
  STAPU_CHAMPION_L2_CLIP as CLIP, STAPU_L2_ATTEMPTS, STAPU_L2_CHAPTERS, STAPU_L2_LADDER, STAPU_L2_SEGMENTS, outcomeFor,
  type StapuL2Attempt, type StapuL2SegmentKind,
} from '../clips/stapu-champion-l2';
import { STAPU_CHAMPION_L1_CLIP } from '../clips/stapu-champion-l1';
import { STAPU_PHONE, STAPU_REACH, STAPU_RIG, phoneView, type StapuSide } from '../clips/stapu-shared';
import { stapuBoxAt, stapuCourt, type CourtBox, type StapuCourt } from '../props/stapu-court-props';
import { STAPU_CHAIR, LANE_LOOKS } from '../stapu-lane';
import { framingOf } from '../instruction-world';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { GAME, L2_BOX_HALF_LL } from '@/games/stapu-champion-l2/activity';
import { StapuTapMachine, type BoxId, type TapEvent } from '@/lib/stapu/stapu-taps';
import { StapuStaircase, frameTopFor } from '@/lib/stapu/stapu-staircase';
import { HOP_LIFT_LL, StapuSlipDetector, type SlipEvent } from '@/lib/stapu/stapu-slips';
import { ControlTracker, type ControlPeaks } from '@/lib/stapu/stapu-control';
import {
  COURT_X_MARGIN, FULL_FRAME, IDX, LandmarkSmoother, SIDE_IDX, TAP_FLOOR_TOL, bodySizes, courtRoom, dist, footAtFloor,
  heightAboveLL, hipMidX, leftDirOf, otherSide, ownSideOf, shoulderMidX, signedGap, type LegSide, type Lm,
} from '@/lib/stapu/stapu-geometry';
import { loadBody, type BodyHarness } from './body-harness';
import type { JointId } from '../rig-map';

const STEP_MS = 50;
const DEG = 180 / Math.PI;
const cm = (m: number): string => (m * 100).toFixed(1);
const min = (xs: number[]): number => xs.reduce((a, b) => Math.min(a, b), Infinity);
const max = (xs: number[]): number => xs.reduce((a, b) => Math.max(a, b), -Infinity);
const range = (xs: number[], d = 1): string => `${min(xs).toFixed(d)}–${max(xs).toFixed(d)}`;
const freeOf = (s: StapuSide): StapuSide => (s === 'L' ? 'R' : 'L');

type Phase = StapuL2SegmentKind | 'lit' | 'reach' | 'touch' | 'return' | 'home';

/** Where clip time `t` is: the attempt under way (or just filed), the phase, the standing leg. */
function phaseAt(t: number): { tap: StapuL2Attempt | null; phase: Phase; standing: StapuSide } {
  for (const a of STAPU_L2_ATTEMPTS) {
    if (t < a.lit || t >= a.end) continue;
    if (t < a.reach) return { tap: a, phase: 'lit', standing: a.standing };
    if (t < a.touch) return { tap: a, phase: 'reach', standing: a.standing };
    if (t <= a.leave) return { tap: a, phase: 'touch', standing: a.standing };
    if (t < a.home) return { tap: a, phase: 'return', standing: a.standing };
    return { tap: a, phase: 'home', standing: a.standing };
  }
  for (const s of STAPU_L2_SEGMENTS) if (t >= s.t0 && t < s.t1) return { tap: null, phase: s.kind, standing: s.standing };
  return { tap: null, phase: 'start', standing: 'R' };
}

/** Phases on one leg: the free foot is off the floor or only resting its toes. */
const ONE_LEG: readonly Phase[] = ['lift', 'stance', 'settle', 'lit', 'reach', 'touch', 'return', 'home', 'down'];
/** Phases with the trunk at rest at home: the tighter Section 4 limits apply. */
const HOME: readonly Phase[] = ['lit', 'home', 'stance'];

/** A tiny uniform grid for nearest-point queries. */
class Grid {
  private readonly cells = new Map<string, THREE.Vector3[]>();
  constructor(private readonly size: number, pts: THREE.Vector3[]) {
    for (const p of pts) {
      const k = this.key(p);
      const list = this.cells.get(k);
      if (list) list.push(p); else this.cells.set(k, [p]);
    }
  }
  private key(p: THREE.Vector3, dx = 0, dy = 0, dz = 0): string {
    return `${Math.floor(p.x / this.size) + dx},${Math.floor(p.y / this.size) + dy},${Math.floor(p.z / this.size) + dz}`;
  }
  nearest(p: THREE.Vector3): number {
    let best = this.size * this.size;
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
      const list = this.cells.get(this.key(p, dx, dy, dz));
      if (!list) continue;
      for (const q of list) { const d = p.distanceToSquared(q); if (d < best) best = d; }
    }
    return Math.sqrt(best);
  }
}

/** Trunk skin as triangles, for the palm's contact gap and penetration (as the Level 1 check). */
class Skin {
  private a: THREE.Vector3[] = []; private b: THREE.Vector3[] = []; private c: THREE.Vector3[] = []; private n: THREE.Vector3[] = [];
  private tris: [THREE.SkinnedMesh, number, number, number][] = [];
  private grid = new Map<string, number[]>();
  private readonly cell = 0.05;
  constructor(root: THREE.Object3D) {
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
      const si = m.geometry.getAttribute('skinIndex'); const sw = m.geometry.getAttribute('skinWeight');
      const dom = (i: number): string => { let best = 0; let bw = -1; for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } } return m.skeleton.bones[best].name; };
      const idx = m.geometry.getIndex();
      const count = idx ? idx.count : si.count;
      const trunk = /Bip01_(Pelvis|Spine|Spine1|Spine2)$/;
      for (let t = 0; t < count; t += 3) {
        const i0 = idx ? idx.getX(t) : t; const i1 = idx ? idx.getX(t + 1) : t + 1; const i2 = idx ? idx.getX(t + 2) : t + 2;
        if (trunk.test(dom(i0)) && trunk.test(dom(i1)) && trunk.test(dom(i2))) this.tris.push([m, i0, i1, i2]);
      }
    });
  }
  refresh(): void {
    this.grid.clear();
    this.tris.forEach(([m, i0, i1, i2], k) => {
      const A = m.getVertexPosition(i0, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      const B = m.getVertexPosition(i1, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      const C = m.getVertexPosition(i2, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      this.a[k] = A; this.b[k] = B; this.c[k] = C;
      this.n[k] = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
      const mn = A.clone().min(B).min(C); const mx = A.clone().max(B).max(C);
      for (let x = Math.floor(mn.x / this.cell); x <= Math.floor(mx.x / this.cell); x += 1)
        for (let y = Math.floor(mn.y / this.cell); y <= Math.floor(mx.y / this.cell); y += 1)
          for (let z = Math.floor(mn.z / this.cell); z <= Math.floor(mx.z / this.cell); z += 1) {
            const key = `${x},${y},${z}`; const l = this.grid.get(key); if (l) l.push(k); else this.grid.set(key, [k]);
          }
    });
  }
  /** Signed distance to the outer skin (+ outside); triangles facing in toward the body's axis are skipped. */
  signed(p: THREE.Vector3, axis: THREE.Vector3): number | null {
    const kx = Math.floor(p.x / this.cell); const ky = Math.floor(p.y / this.cell); const kz = Math.floor(p.z / this.cell);
    let best: { d: number; s: number } | null = null;
    const tri = new THREE.Triangle(); const q = new THREE.Vector3(); const seen = new Set<number>();
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
      const l = this.grid.get(`${kx + dx},${ky + dy},${kz + dz}`); if (!l) continue;
      for (const k of l) {
        if (seen.has(k)) continue; seen.add(k);
        const cx = (this.a[k].x + this.b[k].x + this.c[k].x) / 3 - axis.x; const cz = (this.a[k].z + this.b[k].z + this.c[k].z) / 3 - axis.z;
        const rl = Math.hypot(cx, cz) || 1;
        if ((this.n[k].x * cx + this.n[k].z * cz) / rl < 0.1 && Math.abs(this.n[k].y) < 0.8) continue;
        tri.set(this.a[k], this.b[k], this.c[k]); tri.closestPointToPoint(p, q);
        const d = p.distanceTo(q);
        if (!best || d < best.d) best = { d, s: Math.sign(p.clone().sub(q).dot(this.n[k]) || 1) * d };
      }
    }
    return best ? best.s : null;
  }
}

/**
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
  /** Count, median and greatest depth (m) of free vertices inside the standing leg, at the current pose. */
  measure(standing: StapuSide, freeHip: THREE.Vector3): { n: number; median: number; max: number } {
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
    return { n: depths.length, median: depths.length ? depths[depths.length >> 1] : 0, max: depths.length ? depths[depths.length - 1] : 0 };
  }
}

interface FootState {
  ankle: THREE.Vector3;
  tip: THREE.Vector3;
  sole: number;   // lowest foot vertex
  toeLow: number; // lowest toe vertex
  heel: number;   // lowest heel-region vertex
}

interface Sample {
  t: number;
  phase: Phase;
  standing: StapuSide;
  tap: StapuL2Attempt | null;
  foot: Record<StapuSide, FootState>;
  knee: Record<StapuSide, number>;      // interior, degrees
  kneeSide: number;                     // standing knee's sideways offset from its hip-ankle line, m
  trunkFwd: number;
  trunkSide: number;
  headDeg: number;
  pelvisLevel: number;
  hipTowLL: number;                     // hip mid-point toward the free side from the standing ankle, LL (phone)
  com: { side: number; along: number } | null;
  wristDrift: number;
  palmGap: [number, number];
  handPen: number;
  legLow: number;                       // free vs standing leg, both > 25 cm from the hips
  legUp: number;                        // the same, > 15 cm from the hips
  legWhere: string;
  front: boolean;
  bodyGap: number;
  chairGap: number;
  lowest: number;
}

describe('stapu-champion-l2 · growing-court pose check (real rig, real solver, skinned mesh)', () => {
  let b: BodyHarness;
  const samples: Sample[] = [];
  const groups: Record<string, [THREE.SkinnedMesh, number][]> = {};
  const start = {} as {
    ankle: Record<StapuSide, THREE.Vector3>; tip: Record<StapuSide, THREE.Vector3>; head: THREE.Quaternion;
    wristRel: Record<StapuSide, THREE.Vector3>; heel: Record<StapuSide, THREE.Vector3>;
  };
  const heelIdx: Record<StapuSide, [THREE.SkinnedMesh, number][]> = { L: [], R: [] };
  const tipLocal: Record<StapuSide, THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  const palmLocal: Record<StapuSide, THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  let skin: Skin;
  let courts: Record<StapuSide, StapuCourt>;

  const v = new THREE.Vector3();
  const vert = (m: THREE.SkinnedMesh, i: number, into = new THREE.Vector3()): THREE.Vector3 =>
    m.getVertexPosition(i, into).applyMatrix4(m.matrixWorld);
  const obj = (n: string): THREE.Object3D => b.root.getObjectByName(n)!;
  const bone = (n: string): THREE.Vector3 => obj(n).getWorldPosition(new THREE.Vector3());
  const pose = (t: number): void => {
    b.poseTo(CLIP, t);
    b.root.updateMatrixWorld(true);
  };
  const pts = (g: string, every = 1): THREE.Vector3[] =>
    (groups[g] ?? []).filter((_, i) => i % every === 0).map(([m, i]) => vert(m, i));
  const lowOf = (list: [THREE.SkinnedMesh, number][]): number => {
    let y = Infinity;
    for (const [m, i] of list) { vert(m, i, v); if (v.y < y) y = v.y; }
    return y;
  };
  const tipOf = (s: StapuSide): THREE.Vector3 => obj(`Bip01_${s}_Toe0`).localToWorld(tipLocal[s].clone());
  const pelvisAt = (): THREE.Vector3 => b.at('pelvis');

  /** Whole-body centre of mass, Winter's segment fractions at segment mid-points. */
  const comNow = (): THREE.Vector3 => {
    const m = (a: string, c: string): THREE.Vector3 => bone(a).add(bone(c)).multiplyScalar(0.5);
    const parts: [number, THREE.Vector3][] = [[0.081, bone('Bip01_Head').add(new THREE.Vector3(0, 0.09, 0))], [0.497, m('Bip01_Pelvis', 'Bip01_Neck')]];
    for (const s of ['L', 'R'] as const) {
      parts.push([0.028, m(`Bip01_${s}_UpperArm`, `Bip01_${s}_Forearm`)], [0.016, m(`Bip01_${s}_Forearm`, `Bip01_${s}_Hand`)],
        [0.006, m(`Bip01_${s}_Hand`, `Bip01_${s}_Finger2`)], [0.1, m(`Bip01_${s}_Thigh`, `Bip01_${s}_Calf`)],
        [0.0465, m(`Bip01_${s}_Calf`, `Bip01_${s}_Foot`)], [0.0145, bone(`Bip01_${s}_Foot`).add(tipOf(s)).multiplyScalar(0.5)]);
    }
    const c = new THREE.Vector3(); let w = 0;
    for (const [k, p] of parts) { c.addScaledVector(p, k); w += k; }
    return c.divideScalar(w);
  };
  /** The COM's floor projection against the standing foot's long axis (heel to toe tip). */
  const comOff = (c: THREE.Vector3, s: StapuSide): { side: number; along: number } => {
    const heel = start.heel[s]; const toe = start.tip[s].clone().setY(0);
    const ax = toe.clone().sub(heel); const L = ax.length(); ax.normalize();
    const rel = c.clone().setY(0).sub(heel); const along = rel.dot(ax);
    return { side: rel.clone().sub(ax.clone().multiplyScalar(along)).length(), along: along / L };
  };

  /** The free leg passes in front of the standing leg wherever their x cross (bone polylines). */
  const inFront = (free: StapuSide): boolean => {
    const st = freeOf(free);
    const F = [b.at(`hip${free}` as JointId), b.at(`knee${free}` as JointId), b.at(`ankle${free}` as JointId)];
    const S = [b.at(`hip${st}` as JointId), b.at(`knee${st}` as JointId), b.at(`ankle${st}` as JointId)];
    const atY = (P: THREE.Vector3[], y: number): THREE.Vector3 | null => {
      for (let i = 0; i < 2; i += 1) { const p = P[i]; const q = P[i + 1]; if ((p.y - y) * (q.y - y) <= 0 && p.y !== q.y) return p.clone().lerp(q, (p.y - y) / (p.y - q.y)); }
      return null;
    };
    let prev: number | null = null;
    for (let i = 0; i <= 60; i += 1) {
      const y = F[2].y + (Math.min(F[0].y, S[0].y) - F[2].y) * (i / 60);
      const f = atY(F, y); const s = atY(S, y); if (!f || !s) continue;
      const dx = f.x - s.x;
      if (prev !== null && Math.sign(dx) !== Math.sign(prev) && f.z <= s.z) return false;
      prev = dx;
    }
    return true;
  };

  const C = STAPU_CHAIR;
  const chairBox = new THREE.Box3(
    new THREE.Vector3(C.x - C.halfWidth - 0.02, 0, C.z - C.depth - 0.02),
    new THREE.Vector3(C.x + C.halfWidth + 0.02, C.top, C.z + 0.02),
  );

  /** The drawn box an attempt was offered. */
  const boxOf = (a: StapuL2Attempt): CourtBox => stapuBoxAt(courts[a.standing], a.box, a.distance);

  beforeAll(async () => {
    b = await loadBody();
    const meshes: THREE.SkinnedMesh[] = [];
    b.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
    const put = (g: string, e: [THREE.SkinnedMesh, number]): void => { (groups[g] ??= []).push(e); };
    for (const m of meshes) {
      const si = m.geometry.getAttribute('skinIndex');
      const sw = m.geometry.getAttribute('skinWeight');
      for (let i = 0; i < si.count; i += 1) {
        let best = 0; let bw = -1;
        for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
        const n = m.skeleton.bones[best].name;
        put('all', [m, i]);
        for (const s of ['L', 'R'] as const) {
          if (new RegExp(`${s}_(Thigh|Calf|Foot|Toe)`).test(n)) put(`leg${s}`, [m, i]);
          if (new RegExp(`${s}_(Calf|Foot|Toe)`).test(n)) put(`shin${s}`, [m, i]);
          if (new RegExp(`${s}_(Foot|Toe)`).test(n)) put(`foot${s}`, [m, i]);
          if (new RegExp(`${s}_Toe`).test(n)) put(`toe${s}`, [m, i]);
          if (new RegExp(`${s}_(Hand|Finger)`).test(n)) put(`hand${s}`, [m, i]);
          if (new RegExp(`${s}_(Forearm|Hand|Finger)`).test(n)) put(`lowerArm${s}`, [m, i]);
        }
        if (!/_(Thigh|Calf|Foot|Toe)/.test(n)) put('upper', [m, i]);
      }
    }
    skin = new Skin(b.root);

    b.root.updateMatrixWorld(true);
    for (const s of ['L', 'R'] as const) {
      let bz = -9; let tip = new THREE.Vector3();
      for (const p of pts(`toe${s}`)) if (p.z > bz) { bz = p.z; tip = p; }
      tipLocal[s] = obj(`Bip01_${s}_Toe0`).worldToLocal(tip.clone());
      const W0 = bone(`Bip01_${s}_Hand`);
      const f = bone(`Bip01_${s}_Finger2`).sub(W0).normalize();
      const r = bone(`Bip01_${s}_Finger1`).sub(bone(`Bip01_${s}_Finger4`)); r.sub(f.clone().multiplyScalar(r.dot(f))).normalize();
      const palm = s === 'L' ? f.clone().cross(r) : r.clone().cross(f);
      let bp = -9; let pc = W0.clone();
      for (const p of pts(`hand${s}`)) {
        const d = p.clone().sub(W0); const a = d.dot(f);
        if (a < 0.035 || a > 0.06 || Math.abs(d.dot(r)) > 0.012) continue;
        if (d.dot(palm) > bp) { bp = d.dot(palm); pc = p.clone(); }
      }
      palmLocal[s] = obj(`Bip01_${s}_Hand`).worldToLocal(pc.clone());
    }

    // The start pose: the reference for every drift, and the calibration.
    pose(0);
    start.ankle = { L: b.at('ankleL'), R: b.at('ankleR') };
    start.tip = { L: tipOf('L'), R: tipOf('R') };
    start.head = obj('Bip01_Head').getWorldQuaternion(new THREE.Quaternion());
    start.wristRel = { L: b.at('wristL').sub(pelvisAt()), R: b.at('wristR').sub(pelvisAt()) };
    start.heel = { L: new THREE.Vector3(), R: new THREE.Vector3() };
    for (const s of ['L', 'R'] as const) {
      const foot = pts(`foot${s}`);
      start.heel[s] = foot.reduce((a, p) => (p.z < a.z ? p : a)).clone().setY(0);
      const ank = start.ankle[s];
      const fwd = start.tip[s].clone().sub(ank).setY(0).normalize();
      const list = groups[`foot${s}`];
      const along = list.map(([m, i]) => vert(m, i).sub(ank).dot(fwd));
      const lo = min(along);
      list.forEach((e, k) => { if (vert(e[0], e[1]).y <= 0.03 && along[k] < lo + 0.05) heelIdx[s].push(e); });
    }
    const LM0 = {
      hipL: b.at('hipL'), kneeL: b.at('kneeL'), ankleL: b.at('ankleL'), hipR: b.at('hipR'), kneeR: b.at('kneeR'), ankleR: b.at('ankleR'),
    };
    courts = { R: stapuCourt(LM0, 'R'), L: stapuCourt(LM0, 'L') };
    const LL2 = courts.R.LL2;
    const view = (p: THREE.Vector3): number => phoneView(p).x;
    const axis = new THREE.Vector3(0, 0, STAPU_RIG.hipZ - 0.02);

    for (let t = 0; t <= CLIP.durationMs; t += STEP_MS) {
      pose(t);
      const { tap, phase, standing: st0 } = phaseAt(t);
      const foot = {} as Record<StapuSide, FootState>;
      const knee = {} as Record<StapuSide, number>;
      for (const s of ['L', 'R'] as const) {
        const hip = b.at(`hip${s}` as JointId); const kn = b.at(`knee${s}` as JointId); const an = b.at(`ankle${s}` as JointId);
        foot[s] = { ankle: an, tip: tipOf(s), sole: lowOf(groups[`foot${s}`]), toeLow: lowOf(groups[`toe${s}`]), heel: lowOf(heelIdx[s]) };
        knee[s] = Math.acos(THREE.MathUtils.clamp(hip.clone().sub(kn).normalize().dot(an.clone().sub(kn).normalize()), -1, 1)) * DEG;
      }
      const pelvis = pelvisAt(); const neck = b.at('neck');
      const trunk = neck.clone().sub(pelvis);
      const headQ = obj('Bip01_Head').getWorldQuaternion(new THREE.Quaternion());
      const oneLeg = ONE_LEG.includes(phase);
      const standing = oneLeg ? st0 : null;
      const free = standing ? freeOf(standing) : null;
      // The standing knee's sideways offset from its hip-ankle line (the doctor's "knee wobble").
      const ks = st0;
      const ha = b.at(`ankle${ks}` as JointId).sub(b.at(`hip${ks}` as JointId));
      const hk = b.at(`knee${ks}` as JointId).sub(b.at(`hip${ks}` as JointId));
      const perp = hk.clone().sub(ha.clone().multiplyScalar(hk.dot(ha) / ha.lengthSq()));

      skin.refresh();
      let gapMin = Infinity; let gapMax = -Infinity; let pen = Infinity;
      for (const s of ['L', 'R'] as const) {
        const pc = obj(`Bip01_${s}_Hand`).localToWorld(palmLocal[s].clone());
        const g = skin.signed(pc, axis.clone().add(new THREE.Vector3(pelvis.x, 0, 0)));
        if (g !== null) { gapMin = Math.min(gapMin, g); gapMax = Math.max(gapMax, g); }
        for (const p of pts(`lowerArm${s}`, 2)) { const q = skin.signed(p, axis.clone().add(new THREE.Vector3(pelvis.x, 0, 0))); if (q !== null) pen = Math.min(pen, q); }
      }

      const mover = free ?? 'L';
      const still = freeOf(mover);
      const hM = b.at(`hip${mover}` as JointId); const hS = b.at(`hip${still}` as JointId);
      const legM = pts(`leg${mover}`, 2); const legS = pts(`leg${still}`, 2);
      const lowGrid = new Grid(0.06, legS.filter((p) => p.distanceTo(hS) > 0.25));
      const upGrid = new Grid(0.06, legS.filter((p) => p.distanceTo(hS) > 0.15));
      let legLow = 0.06; let legUp = 0.06; let legWhere = '';
      for (const p of legM) {
        const dh = p.distanceTo(hM);
        if (dh > 0.25) { const d = lowGrid.nearest(p); if (d < legLow) { legLow = d; legWhere = `${Math.round(t)} ms ${phase}, ${cm(p.y)} cm up`; } }
        if (dh > 0.15) legUp = Math.min(legUp, upGrid.nearest(p));
      }
      let bodyGap = 0.06;
      if (free) {
        const upperGrid = new Grid(0.06, pts('upper', 2));
        for (const p of pts(`shin${free}`, 2)) bodyGap = Math.min(bodyGap, upperGrid.nearest(p));
        for (const p of pts(`leg${free}`, 2).filter((q) => q.distanceTo(b.at(`hip${free}` as JointId)) > 0.25)) bodyGap = Math.min(bodyGap, upperGrid.nearest(p));
      }
      let chairGap = Infinity;
      for (const p of [...legM, ...legS, ...pts('upper', 3)]) chairGap = Math.min(chairGap, chairBox.distanceToPoint(p));
      let lowest = Infinity;
      for (const p of pts('all', 3)) lowest = Math.min(lowest, p.y);
      for (const j of ['pelvis', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'] as JointId[]) lowest = Math.min(lowest, b.at(j).y);

      const own = standing === 'L' ? -1 : 1;
      const hipMid = b.at('hipL').add(b.at('hipR')).multiplyScalar(0.5);
      samples.push({
        t, phase, standing: st0, tap, foot, knee, kneeSide: perp.x,
        trunkFwd: Math.atan2(trunk.z, trunk.y) * DEG,
        trunkSide: Math.atan2(trunk.x, trunk.y) * DEG,
        headDeg: 2 * Math.acos(Math.min(1, Math.abs(headQ.dot(start.head)))) * DEG,
        pelvisLevel: Math.abs(b.at('hipL').y - b.at('hipR').y),
        hipTowLL: standing ? ((view(hipMid) - view(foot[standing].ankle)) * own) / LL2 : NaN,
        com: standing ? comOff(comNow(), standing) : null,
        wristDrift: Math.max(b.at('wristL').sub(pelvis).distanceTo(start.wristRel.L), b.at('wristR').sub(pelvis).distanceTo(start.wristRel.R)),
        palmGap: [gapMin, gapMax],
        handPen: pen,
        legLow, legUp, legWhere,
        front: free && tap?.box === 'cross' && (phase === 'reach' || phase === 'touch' || phase === 'return') ? inFront(free) : true,
        bodyGap,
        chairGap,
        lowest,
      });
    }
  }, 1800000);

  /** Is a floor point inside a court box (her frame)? */
  const inBox = (p: THREE.Vector3, bx: CourtBox, pad = 0): boolean => Math.abs(p.x - bx.x) <= bx.halfW + pad && Math.abs(p.z - bx.z) <= bx.halfD + pad;
  /** The phone-view g of the free ankle, as `signedGap` takes it. */
  const gOf = (s: Sample, standing: StapuSide): number => {
    const own = standing === 'R' ? 1 : -1;
    return ((phoneView(s.foot[freeOf(standing)].ankle).x - phoneView(start.ankle[standing]).x) * own) / courts.R.LL2;
  };
  const nearest = (t: number): Sample => samples.reduce((a, s) => (Math.abs(s.t - t) < Math.abs(a.t - t) ? s : a));

  it('prints the pass/fail table and every row passes', () => {
    const drift = (fs: FootState, s: StapuSide): number => Math.max(fs.ankle.distanceTo(start.ankle[s]), fs.tip.distanceTo(start.tip[s]));
    const planted = samples.flatMap((s) => (ONE_LEG.includes(s.phase)
      ? [{ s, side: s.standing }]
      : [{ s, side: 'L' as StapuSide }, { s, side: 'R' as StapuSide }]));
    const plantDrift = max(planted.map(({ s, side }) => drift(s.foot[side], side)));
    const plantSole = planted.map(({ s, side }) => s.foot[side].sole);
    const plantHeel = planted.map(({ s, side }) => s.foot[side].heel);

    const clean = STAPU_L2_ATTEMPTS.filter((a) => a.outcome === 'clean');
    const missed = STAPU_L2_ATTEMPTS.filter((a) => a.outcome === 'missed');
    // Clean touches: toes on the floor inside the drawn box (the offered distance) through the hold.
    const touchRows = clean.map((a) => {
      const mid = samples.filter((s) => s.t >= a.touch && s.t <= a.leave);
      const fr = freeOf(a.standing);
      return {
        a,
        toe: max(mid.map((s) => s.foot[fr].toeLow)),
        toeMin: min(mid.map((s) => s.foot[fr].toeLow)),
        inside: mid.every((s) => inBox(s.foot[fr].tip, boxOf(a))),
        g: Math.abs(gOf(nearest((a.touch + a.leave) / 2), a.standing)),
      };
    });
    // Misses: at her limit the toes are 2-4 cm up and the ankle short of the near edge by 0.03 or more.
    const missRows = missed.map((a) => {
      pose(a.touch);
      const fr = freeOf(a.standing);
      const toe = lowOf(groups[`toe${fr}`]);
      const sole = lowOf(groups[`foot${fr}`]);
      const own = a.standing === 'R' ? 1 : -1;
      const g = ((phoneView(b.at(`ankle${fr}` as JointId)).x - phoneView(start.ankle[a.standing]).x) * own) / courts.R.LL2;
      // The farthest |g| on the attempt (dense), and the lowest sole before the foot is home again.
      let far = 0; let low = Infinity;
      for (let t = a.reach; t <= a.home; t += 10) {
        pose(t);
        const gg = ((phoneView(b.at(`ankle${fr}` as JointId)).x - phoneView(start.ankle[a.standing]).x) * own) / courts.R.LL2;
        far = Math.max(far, a.box === 'side' ? gg : -gg);
        const tipNow = tipOf(fr);
        const homeTip = start.tip[fr];
        if (Math.hypot(tipNow.x - homeTip.x, tipNow.z - homeTip.z) >= 0.06) low = Math.min(low, lowOf(groups[`foot${fr}`]));
      }
      return { a, toe, sole, g: Math.abs(g), far, short: a.distance - 0.14 - far, low };
    });
    // Toes in the box (clean): within 1 cm of the floor inside the box, every 10 ms.
    const touchMs = clean.map((a) => {
      const fr = freeOf(a.standing);
      let n = 0;
      for (let t = a.reach; t <= a.home; t += 10) {
        pose(t);
        if (lowOf(groups[`toe${fr}`]) <= 0.01 && inBox(tipOf(fr), boxOf(a))) n += 10;
      }
      return n;
    });
    // Free foot clear: off the floor except in the box (+2 cm) or resting at home.
    const clearRows = samples.filter((s) => s.tap && (s.phase === 'reach' || s.phase === 'return' || s.phase === 'touch')).map((s) => {
      const fr = freeOf(s.standing);
      const tip = s.foot[fr].tip;
      const atBox = s.tap!.outcome === 'clean' && inBox(tip, boxOf(s.tap!), 0.02);
      const homeTip = start.tip[fr];
      const atHome = Math.hypot(tip.x - homeTip.x, tip.z - homeTip.z) < 0.06;
      return { s, sole: s.foot[fr].sole, exempt: atBox || atHome };
    });
    const clearSole = clearRows.filter((c) => !c.exempt).map((c) => c.sole);
    const stance = samples.filter((s) => s.phase === 'stance').map((s) => s.foot[freeOf(s.standing)].sole);

    // The ladder: the real staircase, run on her reaches with Section 2's rule.
    const derive = (leg: LegSide, cap = 20): { box: BoxId; distance: number; outcome: string }[] => {
      const sc = new StapuStaircase();
      sc.startLeg(leg);
      const out: { box: BoxId; distance: number; outcome: string }[] = [];
      while (sc.box !== null && out.length < cap) {
        const box = sc.box; const d = sc.nextDistance(box, leg);
        const o = outcomeFor(box, d);
        out.push({ box, distance: d, outcome: o ?? 'AMBIGUOUS' });
        sc.onOutcome(box, leg, o === 'clean' ? 'clean' : 'missed');
      }
      return out;
    };
    const rightClip = STAPU_L2_ATTEMPTS.filter((a) => a.standing === 'R').map((a) => ({ box: a.box, distance: a.distance, outcome: a.outcome }));
    const leftClip = STAPU_L2_ATTEMPTS.filter((a) => a.standing === 'L').map((a) => ({ box: a.box, distance: a.distance, outcome: a.outcome }));
    const rightReal = derive('right');
    const leftReal = derive('left').slice(0, leftClip.length);
    const fmtLadder = (l: { box: string; distance: number; outcome: string }[]): string => l.map((x) => `${x.box[0]}${x.distance.toFixed(1)}${x.outcome[0]}`).join(' ');

    const oneLeg = samples.filter((s) => ONE_LEG.includes(s.phase));
    const com = oneLeg.map((s) => s.com!);
    const homeRest = samples.filter((s) => s.phase === 'home' || s.phase === 'lit');
    const homeG = homeRest.map((s) => gOf(s, s.standing));
    // Next box lights at least 650 ms after the foot is home.
    const relight = STAPU_L2_ATTEMPTS.slice(1).map((a, i) => (a.standing === STAPU_L2_ATTEMPTS[i].standing ? a.lit - STAPU_L2_ATTEMPTS[i].home : Infinity));
    const returns = STAPU_L2_ATTEMPTS.map((a) => a.home - a.touch);
    const crossing = samples.filter((s) => s.tap?.box === 'cross' && (s.phase === 'reach' || s.phase === 'touch' || s.phase === 'return'));
    const standGap = min(samples.filter((s) => s.phase === 'start').map((s) => s.legUp));

    // Section 4, by column: the standing knee at each kind of moment.
    const kneeAt = (a: StapuL2Attempt): number => nearest((a.touch + a.leave) / 2).knee[a.standing];
    const at50 = clean.filter((a) => a.distance === 0.5);
    const at50side = at50.filter((a) => a.box === 'side');
    const at50cross = at50.filter((a) => a.box === 'cross');
    const at70 = clean.filter((a) => a.box === 'side' && a.distance === 0.7);
    const farthest = clean.filter((a) => a.g >= STAPU_REACH[a.box] - 1e-9);
    const homeKnee = samples.filter((s) => s.phase === 'home' || s.phase === 'lit').map((s) => s.knee[s.standing]);
    const trunkOf = (s: Sample): number => Math.hypot(s.trunkSide, s.trunkFwd);
    const reachPhase = samples.filter((s) => ONE_LEG.includes(s.phase) && !HOME.includes(s.phase));
    const homePhase = samples.filter((s) => HOME.includes(s.phase));
    const deepLevel = samples.filter((s) => s.tap && s.tap.g > 0.7 && (s.phase === 'reach' || s.phase === 'touch' || s.phase === 'return'));
    const otherLevel = samples.filter((s) => !(s.tap && s.tap.g > 0.7 && (s.phase === 'reach' || s.phase === 'touch' || s.phase === 'return')));
    const knee4 = {
      side50: at50side.map(kneeAt), cross50: at50cross.map(kneeAt), at70: at70.map(kneeAt),
      far: farthest.map(kneeAt), miss: missed.map((a) => nearest(a.touch).knee[a.standing]), home: homeKnee,
    };
    const inR = (xs: number[], lo: number, hi: number): boolean => xs.length > 0 && min(xs) >= lo && max(xs) <= hi;

    const legsOrder = STAPU_L2_ATTEMPTS.map((a) => `${a.standing}${a.box[0]}`).join(' ');
    const copies: [string, unknown, unknown][] = [
      ['L2_BOX_HALF_LL', 0.14, L2_BOX_HALF_LL], ['STANDING', 'right,left', GAME.STANDING.join(',')],
    ];

    // Level 1 is untouched: its clip is the same key for key (FNV-1a of its JSON, taken before Level 2 existed),
    // and its framing and lane look are the same.
    const fnv = (s: string): string => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };
    const l1Hash = fnv(JSON.stringify(STAPU_CHAMPION_L1_CLIP));
    const l1Framing = JSON.stringify(framingOf('stapu-lane-afternoon'));
    const l1Look = JSON.stringify(LANE_LOOKS.afternoon);

    const worstGap = samples.reduce((a, s) => (s.palmGap[1] > a.palmGap[1] ? s : a));
    // The upper inner thighs where the free leg crosses: Level 2's own cross reaches against Level 1's cross
    // at half a leg (the product owner's Level 1 pose), in the same clip, every 50 ms of each crossing.
    const overlap = new Overlap(b.root);
    const overlapOf = (list: StapuL2Attempt[]): { n: number; max: number } => {
      const worst = { n: 0, max: 0 };
      for (const a of list) for (let t = a.reach; t <= a.home; t += STEP_MS) {
        pose(t);
        const o = overlap.measure(a.standing, b.at(`hip${freeOf(a.standing)}` as JointId));
        worst.n = Math.max(worst.n, o.n);
        worst.max = Math.max(worst.max, o.max);
      }
      return worst;
    };
    const crossL1 = overlapOf(STAPU_L2_ATTEMPTS.filter((a) => a.box === 'cross' && a.path === 'cross'));
    const crossL2 = overlapOf(STAPU_L2_ATTEMPTS.filter((a) => a.box === 'cross' && a.path !== 'cross'));
    const sideAll = overlapOf(STAPU_L2_ATTEMPTS.filter((a) => a.box === 'side'));
    const notFront = samples.filter((s) => !s.front);
    const rows: [string, boolean, string][] = [
      ['Standing foot', plantDrift <= 0.005 && min(plantSole) >= -0.005 && max(plantSole) <= 0.005 && max(plantHeel) <= 0.005,
        `ankle/toe drift ≤ ${cm(plantDrift)} cm (≤ 0.5); sole ${range(plantSole.map((y) => y * 100), 2)} cm (floor ± 0.5); heel ≤ ${cm(max(plantHeel))} cm`],
      ['Clean taps are real', touchRows.every((r) => r.toe <= 0.01 && r.toeMin >= -0.0005 && r.inside),
        `toes ${range(touchRows.map((r) => r.toeMin * 100), 2)} to ${range(touchRows.map((r) => r.toe * 100), 2)} cm off the floor through each touch (≤ 1); inside the drawn box at its offered distance: ${touchRows.filter((r) => r.inside).length}/${touchRows.length}; g at the touch ${touchRows.map((r) => `${r.a.box[0]}${r.a.distance.toFixed(1)}→${r.g.toFixed(3)}`).join(' ')}`],
      ['Misses are honest', missRows.every((r) => r.toe >= 0.02 && r.toe <= 0.04 && r.short >= 0.03 && r.low >= 0.02),
        `toes ${range(missRows.map((r) => r.toe * 100), 2)} cm up at her limit (2–4); farthest |g| ${range(missRows.map((r) => r.far), 3)}, short of the near edge by ${range(missRows.map((r) => r.short), 3)} LL (≥ 0.03); sole ≥ ${cm(min(missRows.map((r) => r.low)))} cm away from home (never put down)`],
      ['Ladder', JSON.stringify(rightClip) === JSON.stringify(rightReal) && JSON.stringify(leftClip) === JSON.stringify(leftReal) && JSON.stringify(rightClip) === JSON.stringify(STAPU_L2_LADDER),
        `right: clip ${fmtLadder(rightClip)} | real staircase ${fmtLadder(rightReal)}; left: ${fmtLadder(leftClip)} | ${fmtLadder(leftReal)} (reaches side ${STAPU_REACH.side}, cross ${STAPU_REACH.cross})`],
      ['Free foot clear', min(clearSole) >= 0.02 && min(stance) >= 0.05,
        `sole ≥ ${cm(min(clearSole))} cm except in the box or resting home (≥ 2); one-leg stance sole ≥ ${cm(min(stance))} cm`],
      ['Home rest', min(homeG) >= 0.15 && max(homeG) <= 0.3 && max(homeRest.map((s) => s.foot[freeOf(s.standing)].toeLow)) <= 0.01 && min(relight) >= 650 && max(returns) < 3000,
        `toes resting at g ${range(homeG, 3)} (0.15–0.30); next box lights ≥ ${min(relight)} ms after the foot is home (≥ 650); touch to home ≤ ${max(returns)} ms (< 3000)`],
      ['Nothing below floor', min(samples.map((s) => s.lowest)) >= -0.0005, `lowest vertex or bone ${cm(min(samples.map((s) => s.lowest)))} cm (floor = 0)`],
      ['No collision', min(samples.map((s) => s.legLow)) >= 0.03 && min(samples.map((s) => s.legUp)) >= 0.008
        && min(samples.map((s) => s.bodyGap)) >= 0.03 && min(samples.map((s) => s.chairGap)) >= 0.03 && samples.every((s) => s.front),
        `legs ≥ ${cm(min(samples.map((s) => s.legLow)))} cm apart below the upper thighs (≥ 3; closest at ${samples.reduce((a, s) => (s.legLow < a.legLow ? s : a)).legWhere}); upper inner thighs ≥ ${cm(min(samples.map((s) => s.legUp)))} cm, never touching (${cm(standGap)} standing still, the rig's own); `
        + `free leg ≥ ${cm(min(samples.map((s) => s.bodyGap)))} cm from trunk and arms; body ≥ ${cm(min(samples.map((s) => s.chairGap)))} cm from the chair; cross path in front of the standing leg: ${crossing.every((s) => s.front)}${notFront.length ? ` (not at ${notFront.slice(0, 6).map((s) => `${s.t} ms #${s.tap?.n} ${s.tap?.box} ${s.phase}`).join(', ')})` : ''}`],
      ['Upper thighs', sideAll.n === 0 && crossL2.n <= crossL1.n,
        `free-leg vertices inside the standing leg (ray parity, every second vertex): side reaches ${sideAll.n}; Level 2's own cross reaches at most ${crossL2.n} at once (deepest ${cm(crossL2.max)} cm); Level 1's cross at half a leg, the product owner's Level 1 pose reused here, ${crossL1.n} (deepest ${cm(crossL1.max)} cm). Where one leg crosses in front of the other, the rig's thick upper inner thighs press into each other: Level 2 never overlaps more of the thigh than Level 1 does, but this is reported, not solved`],
      ['Hands', max(samples.map((s) => s.wristDrift)) <= 0.01 && min(samples.map((s) => s.palmGap[0])) >= -0.002 && max(samples.map((s) => s.palmGap[1])) <= 0.01
        && min(samples.map((s) => s.handPen)) >= -0.002,
        `wrists ≤ ${cm(max(samples.map((s) => s.wristDrift)))} cm from their spots on the hips (≤ 1); palm-to-skin gap ${range(samples.flatMap((s) => s.palmGap.map((g) => g * 100)), 2)} cm (≤ 1); deepest hand/forearm point ${cm(min(samples.map((s) => s.handPen)))} cm (no penetration, 0.2 tolerance); widest gap at ${worstGap.t} ms (${worstGap.phase}${worstGap.tap ? ` #${worstGap.tap.n} ${worstGap.tap.box} ${worstGap.tap.distance}` : ''})`],
      ['Trunk', max(reachPhase.map(trunkOf)) <= 5 && max(homePhase.map(trunkOf)) <= 3 && max(samples.map((s) => s.headDeg)) <= 2,
        `tilt from vertical ≤ ${max(reachPhase.map(trunkOf)).toFixed(2)}° reaching (≤ 5), ≤ ${max(homePhase.map(trunkOf)).toFixed(2)}° at home (≤ 3); head turned ≤ ${max(samples.map((s) => s.headDeg)).toFixed(2)}°`],
      ['Pelvis level', max(deepLevel.map((s) => s.pelvisLevel)) <= 0.025 && max(otherLevel.map((s) => s.pelvisLevel)) <= 0.02,
        `hip-height difference ≤ ${cm(max(otherLevel.map((s) => s.pelvisLevel)))} cm (≤ 2), ≤ ${cm(max(deepLevel.map((s) => s.pelvisLevel)))} cm on the reaches past 0.70 (≤ 2.5)`],
      ['Standing knee', inR(knee4.side50, 150, 175) && inR(knee4.at70, 130, 160) && inR(knee4.far, 110, 145) && inR(knee4.miss, 110, 145) && inR(knee4.home, 170, 178)
        && max(oneLeg.map((s) => Math.abs(s.kneeSide))) <= 0.02 && max(knee4.cross50) < 135,
        `interior at the touch: side 0.50 ${range(knee4.side50)}° (150–175); side 0.70 ${range(knee4.at70)}° (130–160); farthest clean ${range(knee4.far)}° (110–145); at the limit of a miss ${range(knee4.miss)}° (110–145); home ${range(knee4.home)}° (170–178); `
        + `over the foot: sideways offset ≤ ${cm(max(oneLeg.map((s) => Math.abs(s.kneeSide))))} cm (≤ 2). Cross at 0.50 is Level 1's own pose, ${range(knee4.cross50)}° (the product owner's Level 1 decision, not 150–175)`],
      ['No weight on the tap', max(oneLeg.map((s) => s.hipTowLL)) <= 0.08, `hip mid-point toward the free side ≤ ${max(oneLeg.map((s) => s.hipTowLL)).toFixed(3)} LL (≤ 0.08)`],
      ['Balance', max(com.map((c) => c.side)) <= 0.04 && min(com.map((c) => c.along)) >= 0 && max(com.map((c) => c.along)) <= 1,
        `centre of mass ≤ ${cm(max(com.map((c) => c.side)))} cm from the standing foot's long axis (≤ 4, worst margin ${cm(0.04 - max(com.map((c) => c.side)))} cm), ${range(com.map((c) => c.along), 2)} of the way from heel to toe`],
      ['Touch time', touchMs.every((ms) => ms >= 200 && ms <= 350), `toes in the box ${range(touchMs, 0)} ms (200–350)`],
      ['Order', STAPU_L2_ATTEMPTS[0].standing === 'R' && legsOrder === 'Rs Rc Rs Rc Rs Rc Rs Rc Rs Rs Ls Lc',
        `attempts: ${legsOrder}`],
      ['Engine copies', copies.every(([, a, e]) => a === e), copies.map(([n, a]) => `${n} ${String(a)}`).join('; ') + ' (the rest: the anatomy test)'],
      ['Level 1 untouched', l1Hash === 'b92eef09' && l1Framing === '{"bodyHeight":0.5,"floor":0.08,"viewYawDeg":10,"tiltDeg":18,"shiftX":0}'
        && l1Look === '{"skyTop":"#9cc9e6","skyLow":"#fbe9c2","sun":"rgba(255,246,214,0.95)","paving":"#b99c72","pavingJoint":"rgba(95,72,42,0.35)","wall":"#78B9B2","wallShade":"#5E9F99","plinth":"#B3AA98","limewash":"#efe6d2","stepTop":"#E6D7B8","stepFront":"#C9B48F","pole":"#B9B3A6","leaf":["#2E6B3A","#3D8546","#56A04E","#78B85A"],"bark":"#6B4630","dapple":0.11}',
        `Level 1 clip hash ${l1Hash} (before: b92eef09); afternoon framing ${l1Framing}; afternoon look unchanged`],
    ];

    console.log('\n=== Stapu Champion L2 · growing-court pose check (50 ms, every chapter, bones + skinned mesh) ===');
    for (const [name, ok, detail] of rows) console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name.padEnd(22)} ${detail}`);
    console.log('--- Section 4, measured (standing right, free left) ---');
    const table: [string, number][] = [
      ['two-foot start', 0],
      ['one-leg stance', (STAPU_L2_SEGMENTS.find((s) => s.kind === 'stance')!.t0 + STAPU_L2_SEGMENTS.find((s) => s.kind === 'stance')!.t1) / 2],
      ...STAPU_L2_ATTEMPTS.filter((a) => a.standing === 'R').map((a): [string, number] => [`#${a.n} ${a.box} ${a.distance.toFixed(1)} ${a.outcome}`, a.outcome === 'clean' ? (a.touch + a.leave) / 2 : a.touch]),
      ['home rest', (STAPU_L2_ATTEMPTS[0].home + STAPU_L2_ATTEMPTS[0].end) / 2],
    ];
    for (const [label, t] of table) {
      const s = nearest(t);
      const st: StapuSide = 'R'; const fr = freeOf(st);
      console.log(`${label.padEnd(22)} standing knee ${s.knee[st].toFixed(1)}°; free knee ${s.knee[fr].toFixed(1)}°; toes ${cm(s.foot[fr].toeLow)} cm, g ${gOf(s, st).toFixed(3)}; `
        + `pelvis level ${cm(s.pelvisLevel)} cm; hip mid toward free ${Number.isNaN(s.hipTowLL) ? '—' : s.hipTowLL.toFixed(3)} LL; trunk ${trunkOf(s).toFixed(2)}°; `
        + `COM ${s.com ? `${cm(s.com.side)} cm off axis (margin ${cm(0.04 - s.com.side)}), ${s.com.along.toFixed(2)} heel→toe` : '—'}; knee sideways ${cm(s.kneeSide)} cm`);
    }
    console.log(`LL ${cm(courts.R.LL)} cm (phone ${courts.R.LL2.toFixed(4)}); boxes (right leg): ${Array.from(new Set(STAPU_L2_ATTEMPTS.filter((a) => a.standing === 'R').map((a) => `${a.box} ${a.distance}`))).map((k) => { const [bx, d] = k.split(' '); const c = stapuBoxAt(courts.R, bx as BoxId, Number(d)); return `${k}: (${cm(c.x)}, ${cm(c.z)}) ±${cm(c.halfW)}×${cm(c.halfD)}`; }).join('; ')}`);
    console.log('======================================================================================================\n');

    for (const [name, ok, detail] of rows) expect(ok, `${name}: ${detail}`).toBe(true);
  });

  it('each card lasts long enough to play its chapter', () => {
    const deck = buildActivityDeck('stapu-champion-l2')!;
    expect(deck).toHaveLength(STAPU_L2_CHAPTERS.length);
    STAPU_L2_CHAPTERS.forEach((c, i) => {
      const real = (c.toMs - c.fromMs) / (c.rate ?? 1);
      expect(deck[i].ms ?? 0, `card ${i + 1}`).toBeGreaterThanOrEqual(real);
    });
  });

  // ── Section 10: detection, report only (the engine is not changed) ───────
  it('feeds every attempt through the real staircase, tap machine and slip detector', () => {
    const ASPECT = 9 / 16;
    const FY = 0.5 / Math.tan((30 * Math.PI) / 180);
    const lmOf = (p: THREE.Vector3): Lm => {
      const q = phoneView(p);
      return { x: (0.5 * ASPECT + FY * q.x) / ASPECT, y: 0.5 + FY * q.y, z: 0, visibility: 1 };
    };
    const frameAt = (t: number): Lm[] => {
      pose(t);
      const f: Lm[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
      f[IDX.NOSE] = lmOf(bone('Bip01_MNose'));
      for (const s of ['L', 'R'] as const) {
        const side = SIDE_IDX[s === 'L' ? 'left' : 'right'];
        f[side.shoulder] = lmOf(bone(`Bip01_${s}_UpperArm`));
        f[side.wrist] = lmOf(bone(`Bip01_${s}_Hand`));
        f[side.hip] = lmOf(bone(`Bip01_${s}_Thigh`));
        f[side.knee] = lmOf(bone(`Bip01_${s}_Calf`));
        f[side.ankle] = lmOf(bone(`Bip01_${s}_Foot`));
        f[side.toe] = lmOf(tipOf(s));
      }
      return f;
    };
    // Calibration from the two-foot start, as `stapu-calibration.ts` takes it.
    const c0 = frameAt(0);
    const sz = bodySizes(c0, ASPECT);
    const cal = {
      LL: sz.LL, SW: sz.SW, HW: sz.HW, TR: sz.TR,
      ankleFloorY: (c0[IDX.L_ANKLE].y + c0[IDX.R_ANKLE].y) / 2,
      toeFloorY: (c0[IDX.L_TOE].y + c0[IDX.R_TOE].y) / 2,
      leftDir: leftDirOf(c0),
      wristBaseL: dist(c0[IDX.L_WRIST], c0[IDX.L_HIP], ASPECT) / sz.SW,
      wristBaseR: dist(c0[IDX.R_WRIST], c0[IDX.R_HIP], ASPECT) / sz.SW,
      hipDiffBase: c0[IDX.L_HIP].y - c0[IDX.R_HIP].y,
    };
    console.log('\n=== Stapu Champion L2 · demo attempts through the real engine pieces (phone view, report only) ===');
    console.log(`phone: upright, ${STAPU_PHONE.distance} m in front, ${STAPU_PHONE.height} m up, 9:16, 60° vertical field; calibrated LL ${sz.LL.toFixed(4)} frame heights, SW ${sz.SW.toFixed(4)}; demo camera view yaw ${framingOf('stapu-lane-golden').viewYawDeg}°, tilt ${framingOf('stapu-lane-golden').tiltDeg}°`);

    // Card 2 (the set-up pause: foot down, both feet, back on one leg) is not a
    // part of the leg in the activity; it is fed as a held clock, as the engine
    // holds its play clock (`heldMs`).
    const pausedCh = STAPU_L2_CHAPTERS[1];
    const playOf = (t: number): number => (t >= pausedCh.toMs ? t - (pausedCh.toMs - pausedCh.fromMs) : t);

    const staircase = new StapuStaircase();
    const machine = new StapuTapMachine(staircase, { boxHalf: L2_BOX_HALF_LL });
    const slips = new StapuSlipDetector();
    const smoother = new LandmarkSmoother();
    const control = new ControlTracker({ LL: cal.LL, HW: cal.HW, TR: cal.TR, hipDiffBase: cal.hipDiffBase });
    type Out = { a: StapuL2Attempt; outcome: string; peak: number | null; gTouch: number; gFar: number; slips: string[]; hip: number; wrist: number; ctrl: ControlPeaks | null; filedAt: number };
    const outcomes: Out[] = [];
    const closings: string[] = [];
    /** Per attempt: ms the engine read the free foot at floor level (strict test) outside home and box. */
    const lowMs = new Map<StapuL2Attempt | undefined, number>();
    let slipCount = 0;
    let heldFrames = 0;
    let legIdx = -1;
    let plantX = 0;
    let needPlant = true;
    let queue: StapuL2Attempt[] = [];
    let lastT = 0;
    let hipMax = -Infinity; let wristMax = -Infinity; let touchG = NaN; let gFar = 0; let attemptSlips: string[] = [];
    const legStarts: { leg: LegSide; t: number }[] = [
      { leg: 'right', t: STAPU_L2_SEGMENTS.find((s) => s.kind === 'shift' && s.standing === 'R')!.t0 },
      { leg: 'left', t: STAPU_L2_SEGMENTS.find((s) => s.kind === 'shift' && s.standing === 'L')!.t0 },
    ];
    for (let t = 0; t <= CLIP.durationMs; t += STEP_MS) {
      if (t > pausedCh.fromMs && t < pausedCh.toMs) continue;
      const tp = playOf(t);
      const nextLeg = legStarts[legIdx + 1];
      if (nextLeg && t >= nextLeg.t) {
        legIdx += 1;
        needPlant = true;
        slips.reset();
        control.cancel();
        queue = STAPU_L2_ATTEMPTS.filter((a) => a.standing === (nextLeg.leg === 'right' ? 'R' : 'L'));
      }
      const raw = frameAt(t);
      const lm = smoother.smooth(raw, tp - lastT);
      lastT = tp;
      if (legIdx < 0) continue;
      const leg = legStarts[legIdx].leg;
      if (legIdx === 0 && machine.done && queue.length === 0) continue;
      const freeLeg = otherSide(leg);
      const st = SIDE_IDX[leg];
      const fr = SIDE_IDX[freeLeg];
      const standA = lm[st.ankle];
      const freeA = lm[fr.ankle];
      const own = ownSideOf(freeLeg, cal.leftDir);
      // The activity's room for each box, toward the frame margin (full frame here).
      const roomLL = (box: BoxId, standX: number): number => {
        const toward = box === 'side' ? own : -own;
        const edge = toward > 0 ? FULL_FRAME.x1 - COURT_X_MARGIN : FULL_FRAME.x0 + COURT_X_MARGIN;
        return ((edge - standX) * toward * ASPECT) / cal.LL;
      };
      if (!courtRoom(lm, ASPECT, cal.LL, FULL_FRAME).ok) { heldFrames += 1; continue; }
      if (needPlant) {
        plantX = standA.x;
        needPlant = false;
        const tops = { side: frameTopFor(roomLL('side', plantX), L2_BOX_HALF_LL), cross: frameTopFor(roomLL('cross', plantX), L2_BOX_HALF_LL) };
        staircase.startLeg(leg, tops);
        machine.startLeg(leg, staircase, tp);
        console.log(`${leg} leg: frame tops side ${tops.side.toFixed(1)}, cross ${tops.cross.toFixed(1)} (staircase tops ${staircase.top(leg, 'side')}, ${staircase.top(leg, 'cross')})`);
      }
      const g = signedGap(freeA.x, plantX, own, ASPECT, cal.LL);
      const floor = { ankleFloorY: cal.ankleFloorY, toeFloorY: cal.toeFloorY };
      const freeAtFloor = footAtFloor(lm[fr.toe], freeA, floor, cal.LL, TAP_FLOOR_TOL);
      const freeDown = footAtFloor(lm[fr.toe], freeA, floor, cal.LL);
      const standLiftLL = heightAboveLL(cal.ankleFloorY, standA.y, cal.LL);
      const box = machine.box;
      const freeHome = StapuTapMachine.isHome(g, freeAtFloor);
      const freeInBox = box !== null && (machine.lit || machine.inAttempt) && StapuTapMachine.inTouchZone(box, machine.distance, g, freeDown, L2_BOX_HALF_LL);
      const hipTow = ((hipMidX(lm) - standA.x) * ASPECT * own) / cal.LL;
      const wl = dist(lm[SIDE_IDX.left.wrist], lm[SIDE_IDX.left.hip], ASPECT) / cal.SW - cal.wristBaseL;
      const wr = dist(lm[SIDE_IDX.right.wrist], lm[SIDE_IDX.right.hip], ASPECT) / cal.SW - cal.wristBaseR;
      if (machine.inAttempt) { hipMax = Math.max(hipMax, hipTow); wristMax = Math.max(wristMax, wl, wr); gFar = Math.max(gFar, Math.abs(g)); }
      if (machine.inAttempt && freeDown && !freeHome && !freeInBox) lowMs.set(queue[0], (lowMs.get(queue[0]) ?? 0) + STEP_MS);
      const sEv: readonly SlipEvent[] = slips.step({
        t: tp, inAttempt: machine.inAttempt, freeAtFloor: freeDown, freeHome, freeInBox,
        freeXLL: (freeA.x * ASPECT) / cal.LL, freeYLL: freeA.y / cal.LL, g,
        hipTowardFreeLL: hipTow, standLiftLL, standShiftLL: (Math.abs(standA.x - plantX) * ASPECT) / cal.LL,
        wristExcessL: wl, wristExcessR: wr, msSinceTouch: machine.msSinceTouch(tp),
      });
      for (const e of sEv) { if (e.kind === 'slip') { attemptSlips.push(`${e.slip}@${t}`); slipCount += 1; } else if (e.kind !== 'replant') attemptSlips.push(e.kind); }
      const boxBefore = machine.box;
      const tEv: readonly TapEvent[] = machine.step({ t: tp, g, freeAtFloor, standLifted: standLiftLL > HOP_LIFT_LL, attemptSlipped: slips.slipped });
      if (machine.inAttempt && !freeHome) {
        control.sample({
          hipX: lm[st.hip].x * ASPECT, hipY: lm[st.hip].y, kneeX: lm[st.knee].x * ASPECT, kneeY: lm[st.knee].y,
          ankleX: standA.x * ASPECT, ankleY: standA.y, hipDiffY: lm[SIDE_IDX.left.hip].y - lm[SIDE_IDX.right.hip].y,
          trunkOffsetX: (shoulderMidX(lm) - hipMidX(lm)) * ASPECT,
        });
      }
      for (const e of tEv) {
        if (e.kind === 'reach') { slips.beginAttempt(); control.begin(); hipMax = -Infinity; wristMax = -Infinity; gFar = 0; attemptSlips = []; }
        if (e.kind === 'touch') touchG = e.g;
        if (e.kind === 'outcome') {
          const a = queue.shift();
          const ctrl = control.end();
          if (a) outcomes.push({ a, outcome: e.outcome, peak: e.peakG, gTouch: touchG, gFar, slips: attemptSlips, hip: hipMax, wrist: wristMax, ctrl, filedAt: t });
          if (boxBefore && staircase.isClosed(leg, boxBefore) && !closings.includes(`${leg} ${boxBefore}`)) {
            closings.push(`${leg} ${boxBefore}`);
            console.log(`  ${leg} ${boxBefore} box closed at clip ${t} ms, its last clean distance ${staircase.steps(leg, boxBefore) > 0 ? (0.5 + 0.1 * (staircase.steps(leg, boxBefore) - 1)).toFixed(1) : '—'} LL`);
          }
          slips.beginAttempt();
          touchG = NaN;
        }
      }
      if (legIdx === 1 && queue.length === 0) break;
    }
    for (const a of queue) outcomes.push({ a, outcome: 'NOT FILED', peak: null, gTouch: NaN, gFar: NaN, slips: [], hip: NaN, wrist: NaN, ctrl: null, filedAt: NaN });
    // The deepest standing knee on each attempt (3D).
    const deepest = (a: StapuL2Attempt): number => min(samples.filter((s) => s.t >= a.reach && s.t <= a.home).map((s) => s.knee[a.standing]));
    for (const o of outcomes) {
      console.log(`#${o.a.n} ${o.a.standing === 'R' ? 'right' : 'left'} leg ${o.a.box.padEnd(5)} offered ${o.a.distance.toFixed(1)} @${o.a.reach} ms: ${o.peak === null ? `farthest g ${o.gFar.toFixed(3)}` : `g at touch ${o.gTouch.toFixed(3)} (peak ${o.peak.toFixed(3)})`} → ${o.outcome.toUpperCase()} (clip: ${o.a.outcome}); `
        + `slips ${o.slips.length ? o.slips.join(',') : 'none'}; hip toward the free side ≤ ${o.hip.toFixed(3)} LL; wrist excess ≤ ${o.wrist.toFixed(3)} SW; deepest standing knee ${deepest(o.a).toFixed(1)}°`
        + `${o.ctrl ? `; control: knee wobble ${o.ctrl.kneeWobblePct}%, hip drop ${o.ctrl.hipDropPct}%, trunk lean ${o.ctrl.trunkLeanPct}%` : ''}`
        + `; foot read at floor level outside home and box ${lowMs.get(o.a) ?? 0} ms (a slip at ${300} ms still)`);
    }
    console.log(`held frames (court room): ${heldFrames}; boxes closed: ${closings.join(', ')}`);
    console.log('====================================================================================================\n');
    expect(outcomes).toHaveLength(STAPU_L2_ATTEMPTS.length);
    expect(outcomes.map((o) => o.outcome), 'outcomes match the ladder').toEqual(STAPU_L2_ATTEMPTS.map((a) => a.outcome));
    expect(slipCount, 'no slip events').toBe(0);
    expect(heldFrames, 'never held for court room').toBe(0);
    expect(closings).toEqual(['right cross', 'right side']);
    expect(max(outcomes.map((o) => o.wrist))).toBeLessThanOrEqual(0.1);
  });
});
